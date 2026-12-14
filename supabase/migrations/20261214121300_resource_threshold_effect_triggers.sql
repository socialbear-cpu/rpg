BEGIN;

CREATE OR REPLACE FUNCTION private.sheet_effect_values(p_effects JSONB, p_fields JSONB, p_active JSONB,
    OUT states JSONB, OUT totals JSONB)
RETURNS RECORD LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    entry JSONB;
    effect_key TEXT;
    modifier JSONB;
    active BOOLEAN;
    modifiers JSONB := '[]';
    active_modifiers JSONB := '[]';
BEGIN
    states := '{}';
    IF jsonb_typeof(p_effects) IS DISTINCT FROM 'array' OR jsonb_array_length(p_effects) > 20 THEN
        RAISE EXCEPTION 'Invalid sheet effects' USING ERRCODE = '22023';
    END IF;
    FOR entry IN SELECT value FROM jsonb_array_elements(p_effects) LOOP
        effect_key := entry->>'key';
        IF jsonb_typeof(entry) IS DISTINCT FROM 'object'
            OR jsonb_typeof(entry->'key') IS DISTINCT FROM 'string' OR effect_key !~ '^[a-z][a-z0-9_]{0,39}$'
            OR states ? effect_key
            OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string' OR length(btrim(entry->>'label')) NOT BETWEEN 1 AND 80
            OR (entry ? 'description' AND (jsonb_typeof(entry->'description') IS DISTINCT FROM 'string'
                OR length(btrim(entry->>'description')) > 500))
            OR (entry ? 'duration_minutes' AND jsonb_typeof(entry->'duration_minutes') IS DISTINCT FROM 'number')
            OR entry - ARRAY['key','label','description','modifier','duration_minutes','activate_on'] <> '{}'::jsonb THEN
            RAISE EXCEPTION 'Invalid sheet effect' USING ERRCODE = '22023';
        END IF;
        IF entry ? 'duration_minutes' AND (
            (entry->'duration_minutes')::numeric NOT BETWEEN 1 AND 1440
            OR trunc((entry->'duration_minutes')::numeric) <> (entry->'duration_minutes')::numeric
        ) THEN
            RAISE EXCEPTION 'Invalid effect duration' USING ERRCODE = '22023';
        END IF;
        active := p_active ? effect_key;
        states := states || jsonb_build_object(effect_key, active);
        IF entry ? 'modifier' THEN
            modifier := entry->'modifier';
            IF jsonb_typeof(modifier) IS DISTINCT FROM 'object' OR modifier - ARRAY['target_key','amount'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid effect modifier' USING ERRCODE = '22023';
            END IF;
            modifier := jsonb_build_array(modifier || jsonb_build_object('key', effect_key, 'label', entry->'label'));
            modifiers := modifiers || modifier;
            IF active THEN active_modifiers := active_modifiers || modifier; END IF;
        END IF;
    END LOOP;
    PERFORM private.sheet_modifier_values(modifiers, p_fields);
    SELECT validated.totals INTO totals FROM private.sheet_modifier_values(active_modifiers, p_fields) validated;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_valid_character_sheet_definition(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    field JSONB;
    step JSONB;
    steps JSONB := '[]';
    components JSONB;
    v_default JSONB;
    activation JSONB;
    resource JSONB;
    threshold NUMERIC;
BEGIN
    IF p_definition ? 'resources' AND NOT private.valid_sheet_resources(p_definition->'resources') THEN
        RETURN false;
    END IF;
    -- Validate resource references against the same immutable publication as the effect.
    FOR activation IN SELECT value->'activate_on' FROM jsonb_array_elements(p_definition->'effects')
        WHERE value ? 'activate_on'
    LOOP
        IF activation = '"level_up"'::jsonb THEN CONTINUE; END IF;
        IF jsonb_typeof(activation) IS DISTINCT FROM 'object'
            OR activation->>'event' IS DISTINCT FROM 'resource_threshold'
            OR jsonb_typeof(activation->'resource_key') IS DISTINCT FROM 'string'
            OR jsonb_typeof(activation->'direction') IS DISTINCT FROM 'string'
            OR activation->>'direction' NOT IN ('at_or_below', 'at_or_above')
            OR jsonb_typeof(activation->'threshold') IS DISTINCT FROM 'number'
            OR activation - ARRAY['event','resource_key','direction','threshold'] <> '{}'::jsonb THEN
            RETURN false;
        END IF;
        SELECT value INTO resource FROM jsonb_array_elements(p_definition->'resources')
        WHERE value->>'key' = activation->>'resource_key';
        IF NOT FOUND THEN RETURN false; END IF;
        threshold := (activation->'threshold')::numeric;
        IF trunc(threshold) <> threshold
            OR threshold NOT BETWEEN (resource->'minimum')::integer AND (resource->'maximum')::integer
            OR (activation->>'direction' = 'at_or_below' AND threshold = (resource->'maximum')::integer)
            OR (activation->>'direction' = 'at_or_above' AND threshold = (resource->'minimum')::integer) THEN
            RETURN false;
        END IF;
    END LOOP;

    FOR step IN SELECT jsonb_array_elements(p_definition->'steps') LOOP
        components := '[]';
        FOR field IN SELECT jsonb_array_elements(step->'components') LOOP
            IF field ? 'default_value' THEN
                v_default := field->'default_value';
                IF field->>'required' = 'true' AND (
                    (jsonb_typeof(v_default) = 'string' AND btrim(v_default#>>'{}') = '') OR v_default = '[]'::jsonb
                ) THEN RETURN false; END IF;
                CASE field->>'type'
                WHEN 'number' THEN
                    IF jsonb_typeof(v_default) <> 'number'
                        OR abs((v_default#>>'{}')::numeric) > 9007199254740991 THEN RETURN false; END IF;
                WHEN 'short_text', 'long_text' THEN
                    IF jsonb_typeof(v_default) <> 'string' OR length(v_default#>>'{}') > 10000
                    THEN RETURN false; END IF;
                WHEN 'single_select' THEN
                    IF field->>'selection_mode' = 'multiple' THEN
                        IF jsonb_typeof(v_default) <> 'array' OR EXISTS (
                            SELECT 1 FROM jsonb_array_elements(v_default) choice
                            WHERE jsonb_typeof(choice) <> 'string' OR NOT EXISTS (
                                SELECT 1 FROM jsonb_array_elements(field->'options') option
                                WHERE to_jsonb(COALESCE(option->>'value', option->>'label')) = choice
                            )
                        ) OR (SELECT count(DISTINCT value) FROM jsonb_array_elements(v_default)) <> jsonb_array_length(v_default)
                        THEN RETURN false; END IF;
                    ELSIF jsonb_typeof(v_default) <> 'string' OR NOT EXISTS (
                        SELECT 1 FROM jsonb_array_elements(field->'options') option
                        WHERE to_jsonb(COALESCE(option->>'value', option->>'label')) = v_default
                    ) THEN RETURN false; END IF;
                ELSE RETURN false;
                END CASE;
            END IF;
            components := components || jsonb_build_array(field - ARRAY['formula', 'default_value']);
        END LOOP;
        steps := steps || jsonb_build_array(jsonb_set(step, '{components}', components));
    END LOOP;
    IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition - ARRAY['resources', 'modifiers', 'effects'], '{steps}', steps))
    THEN RETURN false; END IF;
    RETURN private.validate_sheet_formula_dependencies(p_definition);
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

-- Fired only by trusted game operations after locking the character. An active
-- condition keeps its deadline and revision when another event matches.
CREATE FUNCTION private.activate_character_conditions(p_character UUID, p_effects JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    applied_at TIMESTAMPTZ := clock_timestamp();
BEGIN
    IF p_effects IS NULL THEN RETURN false; END IF;
    INSERT INTO private.character_effect_states AS state
        (character_id, effect_key, active, revision, changed_by, changed_at, expires_at)
    SELECT p_character, effect->>'key', true, 1, NULL, applied_at,
        CASE WHEN effect ? 'duration_minutes'
             THEN applied_at + make_interval(mins => (effect->'duration_minutes')::integer) END
    FROM jsonb_array_elements(p_effects) effect
    ON CONFLICT (character_id, effect_key) DO UPDATE SET
        active = true, revision = state.revision + 1, changed_by = NULL,
        changed_at = EXCLUDED.changed_at, expires_at = EXCLUDED.expires_at
    WHERE (NOT state.active OR state.expires_at <= applied_at)
      AND state.revision < CASE WHEN EXCLUDED.expires_at IS NULL THEN 9007199254740991 ELSE 9007199254740990 END;
    RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION private.recalculate_sheet_after_xp_credit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    character RECORD;
    progression_rule JSONB;
    total_xp BIGINT;
    old_level BIGINT;
    new_level BIGINT;
    effects_applied BOOLEAN;
BEGIN
    -- The ledger only includes inserted credits. Process each character once per statement
    -- and lock in character order before reading the previous and current XP totals.
    FOR character IN
        WITH granted AS (
            SELECT character_id, sum(amount) AS amount FROM credited_xp GROUP BY character_id
        )
        SELECT c.id, c.progression_version_id, p.definition, granted.amount,
            jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")') AS uses_progression,
            supported.level_up
        FROM granted
        JOIN public.characters c ON c.id = granted.character_id
        JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
        CROSS JOIN LATERAL (
            SELECT jsonb_path_exists(p.definition, '$.effects[*] ? (@.activate_on == "level_up")') AS level_up
        ) supported
        WHERE supported.level_up OR jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")')
        ORDER BY c.id FOR NO KEY UPDATE OF c
    LOOP
        effects_applied := false;
        IF character.level_up THEN
            -- The separate statement sees credits committed while waiting for the character lock.
            SELECT COALESCE(sum(amount), 0) INTO total_xp
            FROM public.character_xp_ledger WHERE character_id = character.id;
            SELECT rule INTO STRICT progression_rule FROM private.progression_versions
            WHERE id = character.progression_version_id;
            old_level := (private.progression_values(progression_rule, total_xp - character.amount)->>'level')::bigint;
            new_level := (private.progression_values(progression_rule, total_xp)->>'level')::bigint;
            IF new_level > old_level THEN
                effects_applied := private.activate_character_conditions(character.id, (
                    SELECT jsonb_agg(effect) FROM jsonb_array_elements(character.definition->'effects') effect
                    WHERE effect->>'activate_on' = 'level_up'
                ));
            END IF;
        END IF;

        IF character.uses_progression OR effects_applied THEN
            -- The existing sheet triggers validate and recalculate all changes in the credit transaction.
            UPDATE public.characters SET attributes = attributes WHERE id = character.id;
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.apply_character_resource(
    p_system UUID, p_character UUID, p_key TEXT, p_operation TEXT,
    p_value INTEGER, p_expected_revision BIGINT
)
RETURNS JSONB LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    manages_system BOOLEAN;
    owns_character BOOLEAN;
    definition JSONB;
    resource JSONB;
    current_state private.character_resources%ROWTYPE;
    next_value INTEGER;
    data JSONB;
    expiry_ok BOOLEAN;
    effects_applied BOOLEAN;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NOT NULL THEN
        IF p_operation IS NULL OR p_operation NOT IN ('adjust','spend','recover')
           OR (p_operation = 'adjust') <> (p_value IS NOT NULL)
           OR p_expected_revision IS NULL OR p_expected_revision NOT BETWEEN 1 AND 9007199254740991 THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
        PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system FOR NO KEY UPDATE;
    ELSIF p_operation IS NOT NULL OR p_value IS NOT NULL OR p_expected_revision IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    manages_system := private.has_system_role(p_system, ARRAY['owner']);
    SELECT character.user_id = actor, publication.definition INTO owns_character, definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.status = 'active'
        AND (character.user_id = actor OR manages_system);
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    expiry_ok := private.reconcile_character_effect_expiry(p_character);
    IF NOT expiry_ok AND p_key IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'formula_error');
    END IF;

    IF p_key IS NOT NULL THEN
        SELECT value INTO resource FROM jsonb_array_elements(definition->'resources') WHERE value->>'key' = p_key;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
        IF NOT manages_system AND resource->>'edit_mode' <> 'player' THEN
            RETURN jsonb_build_object('status', 'forbidden');
        END IF;
        SELECT * INTO STRICT current_state FROM private.character_resources
        WHERE character_id = p_character AND resource_key = p_key FOR UPDATE;
        IF p_expected_revision <> current_state.revision THEN
            RETURN jsonb_build_object('status', 'conflict');
        END IF;
        CASE p_operation
            WHEN 'adjust' THEN
                next_value := p_value;
                IF next_value NOT BETWEEN current_state.minimum AND current_state.maximum THEN
                    RETURN jsonb_build_object('status', 'invalid_input');
                END IF;
            WHEN 'spend' THEN
                IF NOT resource ? 'spend_amount' THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
                next_value := current_state.current_value - (resource->'spend_amount')::integer;
                IF next_value < current_state.minimum THEN RETURN jsonb_build_object('status', 'insufficient'); END IF;
            WHEN 'recover' THEN
                CASE resource#>>'{recovery,mode}'
                    WHEN 'fixed' THEN
                        next_value := least(current_state.maximum, current_state.current_value + (resource#>'{recovery,amount}')::integer);
                    WHEN 'full' THEN next_value := current_state.maximum;
                    ELSE RETURN jsonb_build_object('status', 'invalid_input');
                END CASE;
        END CASE;
        IF next_value <> current_state.current_value THEN
            BEGIN
                UPDATE private.character_resources SET current_value = next_value, revision = revision + 1
                WHERE character_id = p_character AND resource_key = p_key;
                INSERT INTO private.character_resource_history(character_id, resource_key, revision, previous_value, current_value,
                    previous_maximum, maximum, actor_user_id, operation)
                VALUES (p_character, p_key, current_state.revision + 1, current_state.current_value, next_value,
                    current_state.maximum, current_state.maximum, actor, p_operation);
                -- Only an explicit balance mutation emits this event. Capacity writes in the
                -- subsequent sheet recalculation cannot emit another resource event.
                effects_applied := private.activate_character_conditions(p_character, (
                    SELECT jsonb_agg(effect) FROM jsonb_array_elements(definition->'effects') effect
                    CROSS JOIN LATERAL (SELECT effect->'activate_on' AS configuration) event_rule
                    WHERE event_rule.configuration->>'event' = 'resource_threshold'
                      AND event_rule.configuration->>'resource_key' = p_key
                      AND CASE event_rule.configuration->>'direction'
                        WHEN 'at_or_below' THEN
                            current_state.current_value > (event_rule.configuration->'threshold')::integer
                            AND next_value <= (event_rule.configuration->'threshold')::integer
                        WHEN 'at_or_above' THEN
                            current_state.current_value < (event_rule.configuration->'threshold')::integer
                            AND next_value >= (event_rule.configuration->'threshold')::integer
                        ELSE false
                      END
                ));
                IF effects_applied OR jsonb_path_exists(definition, '$.**.kind ? (@ == "resource")') THEN
                    UPDATE public.characters SET attributes = attributes WHERE id = p_character;
                END IF;
            EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
                RETURN jsonb_build_object('status', 'formula_error');
            END;
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg((resource.value - 'maximum_formula') || jsonb_build_object(
        'current', state.current_value, 'maximum', state.maximum, 'revision', state.revision,
        'can_edit', manages_system OR (owns_character AND resource.value->>'edit_mode' = 'player')
    ) ORDER BY resource.position), '[]'::jsonb) INTO data
    FROM jsonb_array_elements(definition->'resources') WITH ORDINALITY resource(value, position)
    JOIN private.character_resources state ON state.character_id = p_character AND state.resource_key = resource.value->>'key';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('resources', data));
END;
$$;

REVOKE ALL ON FUNCTION private.activate_character_conditions(UUID, JSONB) FROM PUBLIC, anon, authenticated;

COMMIT;
