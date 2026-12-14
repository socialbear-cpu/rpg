BEGIN;

CREATE FUNCTION private.valid_sheet_resources(p_resources JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    resource JSONB;
    keys TEXT[] := ARRAY[]::text[];
    key TEXT;
    field TEXT;
BEGIN
    IF jsonb_typeof(p_resources) IS DISTINCT FROM 'array' OR jsonb_array_length(p_resources) > 20 THEN
        RETURN false;
    END IF;
    FOR resource IN SELECT value FROM jsonb_array_elements(p_resources) LOOP
        IF jsonb_typeof(resource) IS DISTINCT FROM 'object'
           OR NOT resource ?& ARRAY['key','label','minimum','initial','maximum','edit_mode']
           OR resource - ARRAY['key','label','minimum','initial','maximum','edit_mode'] <> '{}'::jsonb THEN
            RETURN false;
        END IF;
        key := resource->>'key';
        IF jsonb_typeof(resource->'key') IS DISTINCT FROM 'string' OR key !~ '^[a-z][a-z0-9_]{0,39}$'
           OR key = ANY(keys) OR jsonb_typeof(resource->'label') IS DISTINCT FROM 'string'
           OR length(btrim(resource->>'label')) NOT BETWEEN 1 AND 80
           OR jsonb_typeof(resource->'edit_mode') IS DISTINCT FROM 'string'
           OR resource->>'edit_mode' NOT IN ('player','system_owner') THEN
            RETURN false;
        END IF;
        keys := array_append(keys, key);
        FOREACH field IN ARRAY ARRAY['minimum','initial','maximum'] LOOP
            IF jsonb_typeof(resource->field) IS DISTINCT FROM 'number' THEN RETURN false; END IF;
            IF (resource->field)::numeric NOT BETWEEN 0 AND 1000000
               OR trunc((resource->field)::numeric) <> (resource->field)::numeric THEN
                RETURN false;
            END IF;
        END LOOP;
        IF (resource->'minimum')::integer > (resource->'initial')::integer
           OR (resource->'initial')::integer > (resource->'maximum')::integer THEN
            RETURN false;
        END IF;
    END LOOP;
    RETURN true;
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
BEGIN
    IF p_definition ? 'resources' AND NOT private.valid_sheet_resources(p_definition->'resources') THEN
        RETURN false;
    END IF;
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
    IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition - 'resources', '{steps}', steps))
    THEN RETURN false; END IF;
    RETURN private.validate_sheet_formula_dependencies(p_definition);
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

CREATE TABLE private.character_resources (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    resource_key TEXT NOT NULL CHECK (resource_key ~ '^[a-z][a-z0-9_]{0,39}$'),
    minimum INTEGER NOT NULL CHECK (minimum BETWEEN 0 AND 1000000),
    maximum INTEGER NOT NULL CHECK (maximum BETWEEN 0 AND 1000000),
    current_value INTEGER NOT NULL CHECK (current_value BETWEEN minimum AND maximum),
    revision BIGINT NOT NULL DEFAULT 1 CHECK (revision BETWEEN 1 AND 9007199254740991),
    PRIMARY KEY (character_id, resource_key)
);

CREATE TABLE private.character_resource_history (
    character_id UUID NOT NULL,
    resource_key TEXT NOT NULL,
    revision BIGINT NOT NULL CHECK (revision BETWEEN 2 AND 9007199254740991),
    previous_value INTEGER NOT NULL CHECK (previous_value BETWEEN 0 AND 1000000),
    current_value INTEGER NOT NULL CHECK (current_value BETWEEN 0 AND 1000000 AND current_value <> previous_value),
    actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (character_id, resource_key, revision),
    FOREIGN KEY (character_id, resource_key) REFERENCES private.character_resources(character_id, resource_key) ON DELETE CASCADE
);
CREATE INDEX character_resource_history_actor_idx ON private.character_resource_history(actor_user_id);
ALTER TABLE private.character_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.character_resource_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_resources, private.character_resource_history FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.initialize_character_resources()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    INSERT INTO private.character_resources(character_id, resource_key, minimum, maximum, current_value)
    SELECT NEW.id, resource->>'key', (resource->'minimum')::integer, (resource->'maximum')::integer,
        (resource->'initial')::integer
    FROM private.sheet_publications publication
    CROSS JOIN LATERAL jsonb_array_elements(publication.definition->'resources') resource
    WHERE publication.id = NEW.sheet_publication_id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER initialize_character_resources AFTER INSERT ON public.characters
FOR EACH ROW EXECUTE FUNCTION private.initialize_character_resources();

CREATE FUNCTION public.character_resource_state(
    p_system UUID, p_character UUID, p_key TEXT DEFAULT NULL,
    p_value INTEGER DEFAULT NULL, p_expected_revision BIGINT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    manages_system BOOLEAN;
    owns_character BOOLEAN;
    publication_resources JSONB;
    resource JSONB;
    current_state private.character_resources%ROWTYPE;
    data JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NOT NULL THEN
        IF p_value IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 1
           OR p_expected_revision > 9007199254740991 THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
        PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system FOR SHARE;
    ELSIF p_value IS NOT NULL OR p_expected_revision IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    manages_system := private.has_system_role(p_system, ARRAY['owner']);
    SELECT character.user_id = actor, publication.definition->'resources' INTO owns_character, publication_resources
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.status = 'active'
        AND (character.user_id = actor OR manages_system);
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    IF p_key IS NOT NULL THEN
        SELECT value INTO resource FROM jsonb_array_elements(publication_resources) WHERE value->>'key' = p_key;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
        IF NOT manages_system AND resource->>'edit_mode' <> 'player' THEN
            RETURN jsonb_build_object('status', 'forbidden');
        END IF;
        SELECT * INTO STRICT current_state FROM private.character_resources
        WHERE character_id = p_character AND resource_key = p_key FOR UPDATE;
        IF p_value NOT BETWEEN current_state.minimum AND current_state.maximum THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        IF p_expected_revision <> current_state.revision THEN
            RETURN jsonb_build_object('status', 'conflict');
        END IF;
        IF p_value <> current_state.current_value THEN
            UPDATE private.character_resources SET current_value = p_value, revision = revision + 1
            WHERE character_id = p_character AND resource_key = p_key;
            INSERT INTO private.character_resource_history(character_id, resource_key, revision, previous_value, current_value, actor_user_id)
            VALUES (p_character, p_key, current_state.revision + 1, current_state.current_value, p_value, actor);
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg(resource.value || jsonb_build_object(
        'current', state.current_value, 'revision', state.revision,
        'can_edit', manages_system OR (owns_character AND resource.value->>'edit_mode' = 'player')
    ) ORDER BY resource.position), '[]'::jsonb) INTO data
    FROM jsonb_array_elements(publication_resources) WITH ORDINALITY resource(value, position)
    JOIN private.character_resources state ON state.character_id = p_character AND state.resource_key = resource.value->>'key';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('resources', data));
END;
$$;

REVOKE ALL ON FUNCTION private.valid_sheet_resources(JSONB), private.initialize_character_resources(),
    public.character_resource_state(UUID, UUID, TEXT, INTEGER, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.character_resource_state(UUID, UUID, TEXT, INTEGER, BIGINT) TO authenticated;
COMMIT;
