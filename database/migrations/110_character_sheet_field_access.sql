BEGIN;

CREATE FUNCTION private.sheet_visible_definition(p_definition JSONB)
RETURNS JSONB LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
    SELECT jsonb_set(p_definition, '{steps}', COALESCE(jsonb_agg(
        jsonb_set(step.value, '{components}', (
            SELECT COALESCE(jsonb_agg(field.value ORDER BY field.position), '[]'::jsonb)
            FROM jsonb_array_elements(step.value->'components') WITH ORDINALITY field(value, position)
            WHERE field.value#>>'{access,read}' IS DISTINCT FROM 'master'
        )) ORDER BY step.position
    ), '[]'::jsonb))
    FROM jsonb_array_elements(p_definition->'steps') WITH ORDINALITY step(value, position);
$$;

CREATE FUNCTION private.valid_sheet_field_access(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    fields JSONB;
    field JSONB;
    access JSONB;
    writer TEXT;
    action JSONB;
    change JSONB;
BEGIN
    SELECT COALESCE(jsonb_agg(f.value), '[]'::jsonb) INTO fields
    FROM jsonb_array_elements(p_definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step->'components') f;
    FOR field IN SELECT value FROM jsonb_array_elements(fields) WHERE value ? 'access' LOOP
        access := field->'access';
        writer := access->>'write';
        IF jsonb_typeof(access) IS DISTINCT FROM 'object' OR NOT access ?& ARRAY['read','write']
            OR access - ARRAY['read','write'] <> '{}'::jsonb
            OR jsonb_typeof(access->'read') IS DISTINCT FROM 'string' OR access->>'read' NOT IN ('player','master')
            OR jsonb_typeof(access->'write') IS DISTINCT FROM 'string'
            OR writer NOT IN ('creation','player','master','evolution','read_only','action')
            OR field->>'type' = 'visual_composition' OR (field ? 'formula' AND writer <> 'read_only')
            OR (access->>'read' = 'master' AND (field->'show_on_card' = 'true'::jsonb OR writer NOT IN ('master','read_only')))
            OR (writer = 'action' AND field->>'type' <> 'number')
            OR (field->'required' = 'true'::jsonb AND NOT field ? 'formula'
                AND writer NOT IN ('creation','player') AND NOT field ? 'default_value') THEN RETURN false; END IF;
    END LOOP;
    FOR action IN SELECT value FROM jsonb_array_elements(p_definition->'actions') WHERE value ? 'field_change' LOOP
        change := action->'field_change';
        IF jsonb_typeof(change) IS DISTINCT FROM 'object'
            OR change - ARRAY['key','delta'] <> '{}'::jsonb
            OR jsonb_typeof(change->'key') IS DISTINCT FROM 'string'
            OR jsonb_typeof(change->'delta') IS DISTINCT FROM 'number'
            OR NOT EXISTS (
                SELECT 1 FROM jsonb_array_elements(fields) f WHERE f->>'key' = change->>'key'
                    AND f->>'type' = 'number' AND NOT f ? 'formula' AND f#>>'{access,write}' = 'action'
            ) THEN RETURN false; END IF;
        IF (change->>'delta')::numeric NOT BETWEEN -1000000 AND 1000000
            OR (change->>'delta')::numeric = 0 OR trunc((change->>'delta')::numeric) <> (change->>'delta')::numeric
            THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;

-- Preserve the validator identities used by the publication CHECK constraints.
DO $migration$
DECLARE
    sheet TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    actions TEXT := pg_get_functiondef('private.valid_sheet_actions(jsonb,jsonb,jsonb,jsonb)'::regprocedure);
    legacy_edit TEXT := pg_get_functiondef('public.set_character_base_attribute(uuid,uuid,text,numeric,bigint)'::regprocedure);
    permission_marker CONSTANT TEXT := 'IF NOT private.valid_sheet_rule_events(p_definition)';
    component_marker CONSTANT TEXT := $$field - ARRAY['formula', 'default_value']$$;
    action_marker CONSTANT TEXT := $$action - 'requires_target'$$;
    legacy_marker CONSTANT TEXT := 'revision := character.sheet_revision;';
BEGIN
    IF strpos(sheet, permission_marker) = 0 OR strpos(sheet, component_marker) = 0
        OR strpos(actions, action_marker) = 0 OR strpos(legacy_edit, legacy_marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet field access extension point';
    END IF;
    sheet := replace(sheet, permission_marker, $extension$
        IF NOT private.valid_sheet_field_access(p_definition) THEN RETURN false; END IF;
        IF jsonb_path_exists(p_definition, '$.steps[*].components[*] ? (@.access.read == "master")')
            AND NOT private.is_valid_character_sheet_definition(private.sheet_visible_definition(p_definition))
            THEN RETURN false; END IF;
    $extension$ || permission_marker);
    EXECUTE replace(sheet, component_marker, $$field - ARRAY['formula', 'default_value', 'access']$$);
    EXECUTE replace(actions, action_marker, $$action - ARRAY['requires_target', 'field_change']$$);
    EXECUTE replace(legacy_edit, legacy_marker, $extension$
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(character.definition->'steps') step
            CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
            WHERE field->>'key' = p_key AND field ? 'access'
                AND (field#>>'{access,write}' <> 'player' OR field#>>'{access,read}' <> 'player')
        ) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    $extension$ || legacy_marker);
END;
$migration$;

-- JSON values and raw definitions must only be read through the scoped projections.
REVOKE SELECT, INSERT, UPDATE ON public.characters FROM PUBLIC, anon, authenticated;
REVOKE SELECT (attributes), INSERT (attributes), UPDATE (attributes) ON public.characters FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, user_id, game_system_id, character_name, status, character_clan, character_height, character_patent,
    created_at, updated_at, sheet_publication_id, progression_version_id, sheet_revision) ON public.characters TO authenticated;
GRANT INSERT (id, user_id, game_system_id, character_name, status, character_clan, character_height, character_patent),
    UPDATE (character_name, status, character_clan, character_height, character_patent)
    ON public.characters TO authenticated;
REVOKE SELECT ON public.game_system_character_sheets FROM PUBLIC, anon, authenticated;
REVOKE SELECT (definition) ON public.game_system_character_sheets FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.sheet_character_json(p_row public.characters, p_definition JSONB, p_master BOOLEAN)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT jsonb_build_object(
        'id', p_row.id, 'game_system_id', p_row.game_system_id, 'character_name', p_row.character_name,
        'status', p_row.status, 'sheet_revision', p_row.sheet_revision,
        'attributes', CASE WHEN p_master THEN p_row.attributes ELSE p_row.attributes - ARRAY(
            SELECT field->>'key' FROM jsonb_array_elements(p_definition->'steps') step
            CROSS JOIN LATERAL jsonb_array_elements(step->'components') field WHERE field#>>'{access,read}' = 'master'
        ) END
    );
$$;

CREATE FUNCTION public.get_current_character_sheet(p_system UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    IF private.system_lobby_user_id() IS NULL OR NOT private.can_access_game_system(p_system) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN (SELECT jsonb_build_object('game_system_id', p_system, 'definition', private.sheet_visible_definition(p.definition))
        FROM private.sheet_editorial_state s JOIN private.sheet_publications p ON p.id = s.published_id
        WHERE s.game_system_id = p_system);
END;
$$;

CREATE FUNCTION public.get_character_sheet_record(p_system UUID, p_character UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    master BOOLEAN := private.has_system_role(p_system, ARRAY['owner']);
    result JSONB;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
    END IF;
    SELECT jsonb_build_object('game_system_id', p_system, 'definition',
        CASE WHEN master THEN p.definition ELSE private.sheet_visible_definition(p.definition) END,
        'character', private.sheet_character_json(c, p.definition, master), 'can_manage', master) INTO result
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.status = 'active' AND (c.user_id = actor OR master);
    IF NOT FOUND THEN RAISE EXCEPTION 'Character not found' USING ERRCODE = 'P0002'; END IF;
    RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_character_sheet_version(p_system UUID, p_character UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    master BOOLEAN := private.has_system_role(p_system, ARRAY['owner']);
    result JSONB;
BEGIN
    IF actor IS NULL OR NOT private.can_access_game_system(p_system) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
    END IF;
    SELECT jsonb_build_object('game_system_id', p_system, 'definition',
        CASE WHEN master THEN p.definition ELSE private.sheet_visible_definition(p.definition) END) INTO result
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND (c.user_id = actor OR master);
    IF NOT FOUND THEN RAISE EXCEPTION 'Character not found' USING ERRCODE = 'P0002'; END IF;
    RETURN result;
END;
$$;

CREATE FUNCTION public.list_my_sheet_characters(p_system UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE actor UUID := private.system_lobby_user_id();
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN (SELECT jsonb_build_object('characters', COALESCE(jsonb_agg(
        private.sheet_character_json(c, p.definition, private.has_system_role(p_system, ARRAY['owner']))
        ORDER BY c.character_name, c.id), '[]'::jsonb))
        FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
        WHERE c.user_id = actor AND c.game_system_id = p_system AND c.status = 'active');
END;
$$;

CREATE FUNCTION public.create_sheet_character(p_system UUID, p_name TEXT, p_attributes JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    new_character public.characters%ROWTYPE;
BEGIN
    IF actor IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
    IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 80
        OR jsonb_typeof(p_attributes) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Invalid character' USING ERRCODE = '22023';
    END IF;
    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501'; END IF;
    SELECT p.definition INTO definition FROM private.sheet_publications p
    JOIN private.sheet_editorial_state s ON s.published_id = p.id WHERE s.game_system_id = p_system;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sheet not found' USING ERRCODE = 'P0002'; END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(definition->'steps') step
        CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
        WHERE p_attributes ? (field->>'key') AND field ? 'access'
            AND field#>>'{access,write}' NOT IN ('creation','player')
    ) THEN RAISE EXCEPTION 'Field cannot be set during creation' USING ERRCODE = '42501'; END IF;
    INSERT INTO public.characters(user_id, game_system_id, character_name, attributes)
    VALUES (actor, p_system, btrim(p_name), p_attributes) RETURNING * INTO new_character;
    RETURN jsonb_build_object('character', private.sheet_character_json(new_character, definition,
        private.has_system_role(p_system, ARRAY['owner'])));
END;
$$;

CREATE TABLE private.character_sheet_evolution_edits (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    field_key TEXT NOT NULL,
    level BIGINT NOT NULL CHECK (level > 1),
    PRIMARY KEY (character_id, field_key)
);
ALTER TABLE private.character_sheet_evolution_edits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_sheet_evolution_edits FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.set_character_sheet_field(p_system UUID, p_character UUID, p_key TEXT, p_value JSONB, p_revision BIGINT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    master BOOLEAN;
    target RECORD;
    field JSONB;
    writer TEXT;
    current_level BIGINT;
    next_revision BIGINT;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NULL OR p_key !~ '^[a-z][a-z0-9_]{0,39}$' OR p_value IS NULL
        OR p_revision IS NULL OR p_revision NOT BETWEEN 1 AND 9007199254740991 THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;
    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    master := private.has_system_role(p_system, ARRAY['owner']);
    SELECT c.user_id, c.attributes, c.sheet_revision, c.progression_version_id, p.definition INTO target
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.status = 'active' AND (c.user_id = actor OR master)
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
    SELECT f.value INTO field FROM jsonb_array_elements(target.definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step->'components') f WHERE f.value->>'key' = p_key;
    IF NOT FOUND OR (field#>>'{access,read}' = 'master' AND NOT master) THEN
        RETURN jsonb_build_object('status', 'not_found');
    END IF;
    IF field->>'type' = 'visual_composition' OR field ? 'formula' THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    writer := COALESCE(field#>>'{access,write}', 'player');
    IF NOT ((writer = 'master' AND master) OR (writer IN ('player','evolution') AND target.user_id = actor)) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    IF target.sheet_revision <> p_revision THEN RETURN jsonb_build_object('status', 'conflict'); END IF;

    IF writer = 'evolution' THEN
        SELECT (private.progression_values(p.rule, COALESCE((
            SELECT sum(xp.amount) FROM public.character_xp_ledger xp WHERE xp.character_id = p_character
        ), 0)::bigint)->>'level')::bigint INTO current_level
        FROM private.progression_versions p WHERE p.id = target.progression_version_id;
        IF current_level IS NULL OR current_level < 2 OR EXISTS (
            SELECT 1 FROM private.character_sheet_evolution_edits
            WHERE character_id = p_character AND field_key = p_key AND level >= current_level
        ) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    END IF;
    IF target.attributes->p_key IS NOT DISTINCT FROM p_value THEN
        RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('sheet_revision', p_revision));
    END IF;
    BEGIN
        UPDATE public.characters SET attributes = CASE WHEN p_value = 'null'::jsonb THEN attributes - p_key
            ELSE jsonb_set(attributes, ARRAY[p_key], p_value) END WHERE id = p_character
        RETURNING sheet_revision INTO next_revision;
        IF writer = 'evolution' AND next_revision <> p_revision THEN
            INSERT INTO private.character_sheet_evolution_edits(character_id, field_key, level)
            VALUES(p_character, p_key, current_level)
            ON CONFLICT(character_id, field_key) DO UPDATE SET level = EXCLUDED.level;
        END IF;
    EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
        RETURN jsonb_build_object('status', 'formula_error');
    END;
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('sheet_revision', next_revision));
END;
$$;

-- Only a persisted, authorized action execution can write an action-controlled field.
CREATE OR REPLACE FUNCTION private.activate_action_conditions()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    definition JSONB;
    answers JSONB;
    change JSONB;
    effects JSONB;
    field_key TEXT;
    activated BOOLEAN;
BEGIN
    SELECT p.definition, c.attributes INTO definition, answers
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = NEW.character_id;
    SELECT action->'field_change' INTO change FROM jsonb_array_elements(definition->'actions') action
    WHERE action->>'key' = NEW.action_key;
    IF change IS NOT NULL THEN
        field_key := change->>'key';
        IF jsonb_typeof(answers->field_key) IS DISTINCT FROM 'number' THEN
            RAISE invalid_parameter_value;
        END IF;
        answers := jsonb_set(answers, ARRAY[field_key], to_jsonb((answers->>field_key)::numeric + (change->>'delta')::numeric));
    END IF;
    SELECT jsonb_agg(effect) INTO effects FROM jsonb_array_elements(definition->'effects') effect
    WHERE effect#>>'{activate_on,event}' = 'action_used' AND effect#>>'{activate_on,action_key}' = NEW.action_key;
    activated := private.activate_character_conditions(NEW.character_id, effects);
    IF change IS NOT NULL OR activated THEN
        UPDATE public.characters SET attributes = answers WHERE id = NEW.character_id;
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.sheet_visible_definition(JSONB), private.valid_sheet_field_access(JSONB),
    private.sheet_character_json(public.characters, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_current_character_sheet(UUID), public.get_character_sheet_record(UUID, UUID),
    public.list_my_sheet_characters(UUID), public.create_sheet_character(UUID, TEXT, JSONB),
    public.set_character_sheet_field(UUID, UUID, TEXT, JSONB, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_current_character_sheet(UUID), public.get_character_sheet_record(UUID, UUID),
    public.list_my_sheet_characters(UUID), public.create_sheet_character(UUID, TEXT, JSONB),
    public.set_character_sheet_field(UUID, UUID, TEXT, JSONB, BIGINT) TO authenticated;

COMMIT;
