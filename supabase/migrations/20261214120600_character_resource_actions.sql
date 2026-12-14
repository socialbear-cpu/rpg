BEGIN;

CREATE OR REPLACE FUNCTION private.valid_sheet_resources(p_resources JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    resource JSONB;
    keys TEXT[] := ARRAY[]::text[];
    key TEXT;
    field TEXT;
    recovery JSONB;
    amount NUMERIC;
BEGIN
    IF jsonb_typeof(p_resources) IS DISTINCT FROM 'array' OR jsonb_array_length(p_resources) > 20 THEN
        RETURN false;
    END IF;
    FOR resource IN SELECT value FROM jsonb_array_elements(p_resources) LOOP
        IF jsonb_typeof(resource) IS DISTINCT FROM 'object'
           OR NOT resource ?& ARRAY['key','label','minimum','initial','maximum','edit_mode']
           OR resource - ARRAY['key','label','minimum','initial','maximum','edit_mode','maximum_formula','spend_amount','recovery'] <> '{}'::jsonb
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
        IF resource ? 'spend_amount' THEN
            IF jsonb_typeof(resource->'spend_amount') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
            amount := (resource->'spend_amount')::numeric;
            IF amount <> trunc(amount) OR amount NOT BETWEEN 1 AND
                (resource->'maximum')::integer - (resource->'minimum')::integer THEN RETURN false; END IF;
        END IF;
        IF resource ? 'recovery' THEN
            recovery := resource->'recovery';
            IF jsonb_typeof(recovery) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
            CASE recovery->>'mode'
                WHEN 'fixed' THEN
                    IF recovery - ARRAY['mode','amount'] <> '{}'::jsonb
                       OR jsonb_typeof(recovery->'amount') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
                    amount := (recovery->'amount')::numeric;
                    IF amount <> trunc(amount) OR amount NOT BETWEEN 1 AND 1000000 THEN RETURN false; END IF;
                WHEN 'full' THEN
                    IF recovery - 'mode' <> '{}'::jsonb THEN RETURN false; END IF;
                ELSE RETURN false;
            END CASE;
        END IF;
    END LOOP;
    RETURN true;
END;
$$;

ALTER TABLE private.character_resource_history
    ADD COLUMN operation TEXT CHECK (operation IN ('adjust','spend','recover'));

CREATE FUNCTION private.apply_character_resource(
    p_system UUID, p_character UUID, p_key TEXT, p_operation TEXT,
    p_value INTEGER, p_expected_revision BIGINT
)
RETURNS JSONB LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    manages_system BOOLEAN;
    owns_character BOOLEAN;
    publication_resources JSONB;
    resource JSONB;
    current_state private.character_resources%ROWTYPE;
    next_value INTEGER;
    data JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NOT NULL THEN
        IF p_operation IS NULL OR p_operation NOT IN ('adjust','spend','recover')
           OR (p_operation = 'adjust') <> (p_value IS NOT NULL)
           OR p_expected_revision IS NULL OR p_expected_revision NOT BETWEEN 1 AND 9007199254740991 THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
        PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system FOR SHARE;
    ELSIF p_operation IS NOT NULL OR p_value IS NOT NULL OR p_expected_revision IS NOT NULL THEN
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
            UPDATE private.character_resources SET current_value = next_value, revision = revision + 1
            WHERE character_id = p_character AND resource_key = p_key;
            INSERT INTO private.character_resource_history(character_id, resource_key, revision, previous_value, current_value,
                previous_maximum, maximum, actor_user_id, operation)
            VALUES (p_character, p_key, current_state.revision + 1, current_state.current_value, next_value,
                current_state.maximum, current_state.maximum, actor, p_operation);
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


-- Keep the published read/absolute update signature while sharing its authorization and locking.
CREATE OR REPLACE FUNCTION public.character_resource_state(
    p_system UUID, p_character UUID, p_key TEXT DEFAULT NULL,
    p_value INTEGER DEFAULT NULL, p_expected_revision BIGINT DEFAULT NULL
)
RETURNS JSONB LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
    SELECT private.apply_character_resource(p_system, p_character, p_key,
        CASE WHEN p_key IS NOT NULL THEN 'adjust' END, p_value, p_expected_revision)
$$;

CREATE FUNCTION public.character_resource_action(
    p_system UUID, p_character UUID, p_key TEXT, p_operation TEXT, p_expected_revision BIGINT
)
RETURNS JSONB LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
    SELECT CASE WHEN p_key IS NULL OR p_operation IS NULL OR p_operation NOT IN ('spend','recover')
        THEN jsonb_build_object('status', 'invalid_input')
        ELSE private.apply_character_resource(p_system, p_character, p_key, p_operation, NULL, p_expected_revision)
    END
$$;

REVOKE ALL ON FUNCTION private.apply_character_resource(UUID, UUID, TEXT, TEXT, INTEGER, BIGINT),
    public.character_resource_action(UUID, UUID, TEXT, TEXT, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.character_resource_action(UUID, UUID, TEXT, TEXT, BIGINT) TO authenticated;
COMMIT;
