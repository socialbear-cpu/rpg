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
           OR resource - ARRAY['key','label','minimum','initial','maximum','edit_mode','maximum_formula','spend_amount','recovery','rest_recovery'] <> '{}'::jsonb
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
        FOR recovery IN SELECT value FROM jsonb_each(resource) policy WHERE policy.key IN ('recovery', 'rest_recovery') LOOP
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
        END LOOP;
    END LOOP;
    RETURN true;
END;
$$;

ALTER TABLE private.character_resource_history
    DROP CONSTRAINT character_resource_history_operation_check,
    ADD CONSTRAINT character_resource_history_operation_check CHECK (operation IN ('adjust', 'spend', 'recover', 'rest'));

ALTER TABLE private.character_rest_requests
    ADD COLUMN resources_recovered INTEGER NOT NULL DEFAULT 0 CHECK (resources_recovered BETWEEN 0 AND 20);

CREATE OR REPLACE FUNCTION public.rest_character(p_system UUID, p_character UUID, p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    effects JSONB;
    crossed_effects JSONB;
    applied BOOLEAN;
    recovered_count INTEGER;
    has_recovery BOOLEAN;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_request IS NULL THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;

    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    SELECT p.definition INTO definition
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.user_id = actor AND c.status = 'active'
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    -- The character lock protects the balance snapshots and serializes retries.
    SELECT r.applied, r.resources_recovered INTO applied, recovered_count
    FROM private.character_rest_requests r
    WHERE r.character_id = p_character AND r.request_id = p_request;
    IF NOT FOUND THEN
        SELECT jsonb_agg(effect) INTO effects
        FROM jsonb_array_elements(definition->'effects') effect
        WHERE effect->'activate_on' = '"rest"'::jsonb;
        has_recovery := jsonb_path_exists(definition, '$.resources[*].rest_recovery');
        IF effects IS NULL AND NOT has_recovery THEN RETURN jsonb_build_object('status', 'unavailable'); END IF;

        BEGIN
            recovered_count := 0;
            IF has_recovery THEN
                IF NOT private.reconcile_character_effect_expiry(p_character) THEN
                    RETURN jsonb_build_object('status', 'formula_error');
                END IF;
                -- All recoveries use the capacities in effect before this rest.
                WITH proposed AS (
                    SELECT state.resource_key, state.current_value AS previous_value,
                        CASE resource#>>'{rest_recovery,mode}'
                            WHEN 'fixed' THEN least(state.maximum, state.current_value + (resource#>'{rest_recovery,amount}')::integer)
                            WHEN 'full' THEN state.maximum
                        END AS next_value
                    FROM private.character_resources state
                    JOIN jsonb_array_elements(definition->'resources') resource ON resource->>'key' = state.resource_key
                    WHERE state.character_id = p_character AND resource ? 'rest_recovery'
                ), recovered AS (
                    UPDATE private.character_resources state
                    SET current_value = proposed.next_value, revision = state.revision + 1
                    FROM proposed
                    WHERE state.character_id = p_character AND state.resource_key = proposed.resource_key
                      AND proposed.next_value > proposed.previous_value
                    RETURNING state.resource_key, state.revision, proposed.previous_value, state.current_value, state.maximum
                ), recorded AS (
                    INSERT INTO private.character_resource_history(character_id, resource_key, revision, previous_value,
                        current_value, previous_maximum, maximum, actor_user_id, operation)
                    SELECT p_character, resource_key, revision, previous_value, current_value, maximum, maximum, actor, 'rest'
                    FROM recovered
                    RETURNING resource_key, previous_value, current_value
                )
                SELECT count(*)::integer, (
                    SELECT jsonb_agg(effect)
                    FROM jsonb_array_elements(definition->'effects') effect
                    JOIN recorded balance ON balance.resource_key = effect#>>'{activate_on,resource_key}'
                    WHERE effect#>>'{activate_on,event}' = 'resource_threshold'
                      AND effect#>>'{activate_on,direction}' = 'at_or_above'
                      AND balance.previous_value < (effect#>'{activate_on,threshold}')::integer
                      AND balance.current_value >= (effect#>'{activate_on,threshold}')::integer
                ) INTO recovered_count, crossed_effects FROM recorded;
            END IF;
            applied := private.activate_character_conditions(p_character,
                COALESCE(effects, '[]'::jsonb) || COALESCE(crossed_effects, '[]'::jsonb));
            IF applied OR recovered_count > 0 THEN
                UPDATE public.characters SET attributes = attributes WHERE id = p_character;
            END IF;
            INSERT INTO private.character_rest_requests(character_id, request_id, applied, resources_recovered)
            VALUES (p_character, p_request, applied, recovered_count);
        EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
            RETURN jsonb_build_object('status', 'formula_error');
        END;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('applied', applied, 'resources_recovered', recovered_count));
END;
$$;

COMMIT;
