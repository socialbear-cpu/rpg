BEGIN;

CREATE FUNCTION private.valid_sheet_rule_events(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    events JSONB := COALESCE(p_definition->'rule_events', '[]'::jsonb);
    event JSONB;
    effect JSONB;
    rule JSONB;
    keys TEXT[] := '{}';
BEGIN
    IF jsonb_typeof(events) IS DISTINCT FROM 'array' OR jsonb_array_length(events) > 20 THEN
        RETURN false;
    END IF;
    FOR event IN SELECT value FROM jsonb_array_elements(events) LOOP
        IF jsonb_typeof(event) IS DISTINCT FROM 'object'
            OR jsonb_typeof(event->'key') IS DISTINCT FROM 'string'
            OR event->>'key' !~ '^[a-z][a-z0-9_]{0,39}$' OR event->>'key' = ANY(keys)
            OR jsonb_typeof(event->'label') IS DISTINCT FROM 'string'
            OR length(btrim(event->>'label')) NOT BETWEEN 1 AND 80
            OR event - ARRAY['key', 'label'] <> '{}'::jsonb THEN RETURN false; END IF;
        keys := array_append(keys, event->>'key');
    END LOOP;
    FOR effect IN SELECT value FROM jsonb_array_elements(p_definition->'effects') LOOP
        rule := effect->'activate_on';
        IF rule->>'event' = 'custom_event' AND (
            jsonb_typeof(rule) IS DISTINCT FROM 'object'
            OR jsonb_typeof(rule->'event_key') IS DISTINCT FROM 'string'
            OR NOT (rule->>'event_key' = ANY(keys))
            OR rule - ARRAY['event', 'event_key'] <> '{}'::jsonb
        ) THEN RETURN false; END IF;
        IF effect ? 'expires_on_event' AND (
            jsonb_typeof(effect->'expires_on_event') IS DISTINCT FROM 'string'
            OR NOT (effect->>'expires_on_event' = ANY(keys))
            OR effect ? 'duration_minutes'
            OR (rule->>'event' = 'custom_event' AND rule->>'event_key' = effect->>'expires_on_event')
        ) THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION private.valid_sheet_rule_events(JSONB) FROM PUBLIC, anon, authenticated;

-- Extend the current validators in place so the publication constraints keep their dependencies.
DO $migration$
DECLARE
    definition_source TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    effect_source TEXT := pg_get_functiondef('private.sheet_effect_values(jsonb,jsonb,jsonb)'::regprocedure);
    response_source TEXT := pg_get_functiondef('public.character_effect_state(uuid,uuid,text,boolean,bigint)'::regprocedure);
    resources_marker CONSTANT TEXT := $$IF p_definition ? 'resources' AND NOT private.valid_sheet_resources$$;
    activation_marker CONSTANT TEXT := $$IF activation->>'event' = 'action_used' THEN$$;
    legacy_marker CONSTANT TEXT := $$ARRAY['resources', 'modifiers', 'effects', 'actions']$$;
    effect_marker CONSTANT TEXT := $$ARRAY['key','label','description','modifier','duration_minutes','activate_on']$$;
    response_marker CONSTANT TEXT := $$'effects', data, 'can_edit', can_edit, 'expiry_blocked', expiry_blocked,$$;
BEGIN
    IF strpos(definition_source, resources_marker) = 0
        OR strpos(definition_source, activation_marker) = 0
        OR strpos(definition_source, legacy_marker) = 0
        OR strpos(effect_source, effect_marker) = 0
        OR strpos(response_source, response_marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet rule event extension point';
    END IF;
    definition_source := replace(definition_source, resources_marker,
        'IF NOT private.valid_sheet_rule_events(p_definition) THEN RETURN false; END IF; ' || resources_marker);
    definition_source := replace(definition_source, activation_marker,
        $$IF activation->>'event' = 'custom_event' THEN CONTINUE; END IF; $$ || activation_marker);
    EXECUTE replace(definition_source, legacy_marker, $$ARRAY['resources', 'modifiers', 'effects', 'actions', 'rule_events']$$);
    EXECUTE replace(effect_source, effect_marker, $$ARRAY['key','label','description','modifier','duration_minutes','activate_on','expires_on_event']$$);
    EXECUTE replace(response_source, response_marker,
        response_marker || $$ 'rule_events', COALESCE(definition->'rule_events', '[]'::jsonb),$$);
END;
$migration$;

CREATE TABLE private.character_rule_events (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    actor_user_id UUID NOT NULL,
    event_key TEXT NOT NULL CHECK (event_key ~ '^[a-z][a-z0-9_]{0,39}$'),
    sheet_publication_id UUID NOT NULL,
    result JSONB NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (character_id, request_id)
);
ALTER TABLE private.character_rule_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_rule_events FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.emit_character_rule_event(p_system UUID, p_character UUID, p_event TEXT, p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    publication_id UUID;
    definition JSONB;
    saved private.character_rule_events%ROWTYPE;
    expiring TEXT[];
    activating JSONB;
    expired INTEGER;
    activated BOOLEAN;
    result JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_request IS NULL OR p_event IS NULL OR p_event !~ '^[a-z][a-z0-9_]{0,39}$' THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;
    IF NOT private.system_entry_allowed(p_system, actor) OR NOT private.has_system_role(p_system, ARRAY['owner']) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    -- Match the write quota lock order used by other PostgREST mutations.
    PERFORM private.system_lobby_consume_quota('mutations');
    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) OR NOT private.has_system_role(p_system, ARRAY['owner']) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;

    SELECT publication.id, publication.definition INTO publication_id, definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.status = 'active'
    FOR NO KEY UPDATE OF character;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    SELECT * INTO saved FROM private.character_rule_events
    WHERE character_id = p_character AND request_id = p_request;
    IF FOUND THEN
        IF saved.event_key <> p_event OR saved.actor_user_id <> actor THEN
            RETURN jsonb_build_object('status', 'conflict');
        END IF;
        RETURN jsonb_build_object('status', 'ok', 'data', saved.result);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(definition->'rule_events') event WHERE event->>'key' = p_event) THEN
        RETURN jsonb_build_object('status', 'not_found');
    END IF;

    SELECT array_agg(effect->>'key') FILTER (WHERE effect->>'expires_on_event' = p_event),
        jsonb_agg(effect) FILTER (
            WHERE effect#>>'{activate_on,event}' = 'custom_event' AND effect#>>'{activate_on,event_key}' = p_event
        )
    INTO expiring, activating
    FROM jsonb_array_elements(definition->'effects') effect;
    IF EXISTS (
        SELECT 1 FROM private.character_effect_states WHERE character_id = p_character
            AND effect_key = ANY(expiring) AND active AND revision = 9007199254740991
    ) THEN RETURN jsonb_build_object('status', 'conflict'); END IF;

    BEGIN
        UPDATE private.character_effect_states
        SET active = false, revision = revision + 1, changed_by = actor, changed_at = clock_timestamp(), expires_at = NULL
        WHERE character_id = p_character AND effect_key = ANY(expiring) AND active;
        GET DIAGNOSTICS expired = ROW_COUNT;

        activated := private.activate_character_conditions(p_character, activating);
        IF activated OR expired > 0 THEN
            UPDATE public.characters SET attributes = attributes WHERE id = p_character;
        END IF;
        result := jsonb_build_object('event_key', p_event, 'activated', activated, 'expired', expired);
        INSERT INTO private.character_rule_events(character_id, request_id, actor_user_id, event_key, sheet_publication_id, result)
        VALUES (p_character, p_request, actor, p_event, publication_id, result);
    EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
        RETURN jsonb_build_object('status', 'formula_error');
    END;
    RETURN jsonb_build_object('status', 'ok', 'data', result);
END;
$$;
REVOKE ALL ON FUNCTION public.emit_character_rule_event(UUID, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.emit_character_rule_event(UUID, UUID, TEXT, UUID) TO authenticated;

COMMIT;
