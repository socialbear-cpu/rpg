BEGIN;

CREATE OR REPLACE FUNCTION private.valid_sheet_resources(p_resources JSONB)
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
           OR resource - ARRAY['key','label','minimum','initial','maximum','edit_mode','maximum_formula'] <> '{}'::jsonb
           OR (resource ? 'maximum_formula' AND jsonb_typeof(resource->'maximum_formula') IS DISTINCT FROM 'object') THEN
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

CREATE OR REPLACE FUNCTION private.validate_sheet_formula_dependencies(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    capacity_checks JSONB;
BEGIN
    -- These temporary keys cannot be referenced by published formulas.
    SELECT jsonb_agg(jsonb_build_object('key', '@capacity:' || (resource->>'key'),
        'type', 'number', 'formula', resource->'maximum_formula'))
    INTO capacity_checks
    FROM jsonb_array_elements(p_definition->'resources') resource
    WHERE resource ? 'maximum_formula';

    IF capacity_checks IS NOT NULL THEN
        p_definition := jsonb_set(p_definition, '{steps}', (p_definition->'steps') ||
            jsonb_build_array(jsonb_build_object('components', capacity_checks)));
    END IF;
    PERFORM private.resolve_sheet_formulas(p_definition, '{}'::jsonb, true);
    RETURN true;
END;
$$;

ALTER TABLE private.character_resource_history
    ADD COLUMN previous_maximum INTEGER,
    ADD COLUMN maximum INTEGER,
    DROP CONSTRAINT character_resource_history_check,
    ADD CONSTRAINT character_resource_history_value_limit CHECK (current_value BETWEEN 0 AND 1000000),
    ADD CONSTRAINT character_resource_history_capacity_limit CHECK (
        (previous_maximum IS NULL AND maximum IS NULL)
        OR (previous_maximum IS NOT NULL AND maximum IS NOT NULL
            AND previous_maximum BETWEEN previous_value AND 1000000
            AND maximum BETWEEN current_value AND 1000000)
    ),
    ADD CONSTRAINT character_resource_history_changed CHECK (
        current_value <> previous_value OR maximum IS DISTINCT FROM previous_maximum
    );

CREATE FUNCTION private.sheet_resource_capacity(resource JSONB, attributes JSONB)
RETURNS INTEGER
LANGUAGE sql IMMUTABLE STRICT SET search_path = ''
AS $$
    SELECT CASE WHEN resource ? 'maximum_formula'
        THEN greatest((resource->'minimum')::integer, least((resource->'maximum')::integer,
            floor(private.evaluate_sheet_expression(resource->'maximum_formula', attributes))))::integer
        ELSE (resource->'maximum')::integer
    END
$$;

CREATE OR REPLACE FUNCTION private.initialize_character_resources()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    INSERT INTO private.character_resources(character_id, resource_key, minimum, maximum, current_value)
    SELECT NEW.id, resource->>'key', (resource->'minimum')::integer, limits.capacity,
        least((resource->'initial')::integer, limits.capacity)
    FROM private.sheet_publications publication
    CROSS JOIN LATERAL jsonb_array_elements(publication.definition->'resources') resource
    CROSS JOIN LATERAL (SELECT private.sheet_resource_capacity(resource, NEW.attributes) AS capacity) limits
    WHERE publication.id = NEW.sheet_publication_id;
    RETURN NEW;
END;
$$;

CREATE FUNCTION private.recalculate_character_resource_capacity()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    resource JSONB;
    capacity INTEGER;
    next_value INTEGER;
    previous private.character_resources%ROWTYPE;
    actor UUID;
BEGIN
    -- The UPDATE already locks the character before locking its resource rows.
    FOR resource IN
        SELECT value FROM private.sheet_publications publication
        CROSS JOIN LATERAL jsonb_array_elements(publication.definition->'resources')
        WHERE publication.id = NEW.sheet_publication_id AND value ? 'maximum_formula'
    LOOP
        capacity := private.sheet_resource_capacity(resource, NEW.attributes);
        SELECT * INTO STRICT previous FROM private.character_resources
        WHERE character_id = NEW.id AND resource_key = resource->>'key';
        IF capacity = previous.maximum THEN CONTINUE; END IF;

        next_value := least(previous.current_value, capacity);
        actor := private.system_lobby_user_id();
        UPDATE private.character_resources SET maximum = capacity, current_value = next_value, revision = revision + 1
        WHERE character_id = NEW.id AND resource_key = previous.resource_key;
        INSERT INTO private.character_resource_history(character_id, resource_key, revision,
            previous_value, current_value, previous_maximum, maximum, actor_user_id)
        VALUES (NEW.id, previous.resource_key, previous.revision + 1,
            previous.current_value, next_value, previous.maximum, capacity, actor);
    END LOOP;
    RETURN NEW;
END;
$$;

CREATE TRIGGER recalculate_character_resource_capacity AFTER UPDATE OF attributes ON public.characters
FOR EACH ROW WHEN (OLD.attributes IS DISTINCT FROM NEW.attributes)
EXECUTE FUNCTION private.recalculate_character_resource_capacity();

CREATE OR REPLACE FUNCTION public.character_resource_state(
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
        IF p_expected_revision <> current_state.revision THEN
            RETURN jsonb_build_object('status', 'conflict');
        END IF;
        IF p_value NOT BETWEEN current_state.minimum AND current_state.maximum THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        IF p_value <> current_state.current_value THEN
            UPDATE private.character_resources SET current_value = p_value, revision = revision + 1
            WHERE character_id = p_character AND resource_key = p_key;
            INSERT INTO private.character_resource_history(character_id, resource_key, revision, previous_value, current_value,
                previous_maximum, maximum, actor_user_id)
            VALUES (p_character, p_key, current_state.revision + 1, current_state.current_value, p_value,
                current_state.maximum, current_state.maximum, actor);
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg((resource.value - 'maximum_formula') || jsonb_build_object(
        'current', state.current_value, 'maximum', state.maximum, 'revision', state.revision,
        'can_edit', manages_system OR (owns_character AND resource.value->>'edit_mode' = 'player')
    ) ORDER BY resource.position), '[]'::jsonb) INTO data
    FROM jsonb_array_elements(publication_resources) WITH ORDINALITY resource(value, position)
    JOIN private.character_resources state ON state.character_id = p_character AND state.resource_key = resource.value->>'key';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('resources', data));
END;
$$;

REVOKE ALL ON FUNCTION private.sheet_resource_capacity(JSONB, JSONB),
    private.recalculate_character_resource_capacity() FROM PUBLIC, anon, authenticated;

COMMIT;
