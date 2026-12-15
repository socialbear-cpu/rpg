BEGIN;

ALTER TABLE private.character_sheet_action_executions ADD COLUMN roll_result JSONB
    CHECK (roll_result IS NULL OR jsonb_typeof(roll_result) = 'object');

CREATE OR REPLACE FUNCTION private.valid_sheet_actions(p_actions JSONB, p_resources JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    action JSONB;
    dice JSONB;
    keys TEXT[] := '{}';
BEGIN
    IF jsonb_typeof(p_actions) IS DISTINCT FROM 'array' OR jsonb_array_length(p_actions) > 20 THEN RETURN false; END IF;
    FOR action IN SELECT value FROM jsonb_array_elements(p_actions) LOOP
        IF jsonb_typeof(action) IS DISTINCT FROM 'object'
            OR jsonb_typeof(action->'key') IS DISTINCT FROM 'string' OR action->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR action->>'key' = ANY(keys)
            OR jsonb_typeof(action->'label') IS DISTINCT FROM 'string' OR length(btrim(action->>'label')) NOT BETWEEN 1 AND 80
            OR (action ? 'description' AND (jsonb_typeof(action->'description') IS DISTINCT FROM 'string'
                OR length(btrim(action->>'description')) > 500))
            OR action - ARRAY['key','label','description','resource_key','roll'] <> '{}'::jsonb THEN
            RETURN false;
        END IF;
        IF action ? 'resource_key' AND (jsonb_typeof(action->'resource_key') IS DISTINCT FROM 'string' OR NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(p_resources) resource
            WHERE resource->>'key' = action->>'resource_key' AND resource->>'edit_mode' = 'player' AND resource ? 'spend_amount'
        )) THEN
            RETURN false;
        END IF;
        IF action ? 'roll' THEN
            dice := action->'roll';
            IF jsonb_typeof(dice) IS DISTINCT FROM 'object'
                OR dice - ARRAY['faces','quantity','modifier'] <> '{}'::jsonb
                OR jsonb_typeof(dice->'faces') IS DISTINCT FROM 'number'
                OR jsonb_typeof(dice->'quantity') IS DISTINCT FROM 'number'
                OR jsonb_typeof(dice->'modifier') IS DISTINCT FROM 'number' THEN
                RETURN false;
            END IF;
            IF (dice->'faces')::numeric NOT IN (4, 6, 8, 10, 12, 20, 100)
                OR (dice->'quantity')::numeric NOT BETWEEN 1 AND 20
                OR (dice->'modifier')::numeric NOT BETWEEN -100 AND 100
                OR (dice->'quantity')::numeric <> trunc((dice->'quantity')::numeric)
                OR (dice->'modifier')::numeric <> trunc((dice->'modifier')::numeric) THEN
                RETURN false;
            END IF;
        END IF;
        keys := array_append(keys, action->>'key');
    END LOOP;
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.execute_character_sheet_action(p_system UUID, p_character UUID, p_key TEXT, p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    configured_action JSONB;
    saved RECORD;
    target_resource TEXT;
    cost_amount INTEGER := 0;
    resource_revision BIGINT;
    status TEXT;
    dice JSONB;
    faces INTEGER;
    rolls INTEGER[];
    total INTEGER;
    roll_result JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_request IS NULL OR p_key IS NULL OR p_key !~ '^[a-z][a-z0-9_]{0,39}$' THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    SELECT p.definition INTO definition
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.user_id = actor AND c.status = 'active'
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    SELECT execution.action_key, execution.cost, execution.roll_result INTO saved
    FROM private.character_sheet_action_executions execution
    WHERE character_id = p_character AND request_id = p_request;
    IF FOUND THEN
        IF saved.action_key <> p_key THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
        cost_amount := saved.cost;
        roll_result := saved.roll_result;
    ELSE
        SELECT action INTO configured_action
        FROM jsonb_array_elements(definition->'actions') action WHERE action->>'key' = p_key;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
        target_resource := configured_action->>'resource_key';
        dice := configured_action->'roll';

        BEGIN
            IF target_resource IS NOT NULL THEN
                IF NOT private.reconcile_character_effect_expiry(p_character) THEN
                    RETURN jsonb_build_object('status', 'formula_error');
                END IF;
                SELECT (resource->>'spend_amount')::integer INTO cost_amount
                FROM jsonb_array_elements(definition->'resources') resource
                WHERE resource->>'key' = target_resource;
                SELECT state.revision INTO resource_revision FROM private.character_resources state
                WHERE state.character_id = p_character AND state.resource_key = target_resource;
                status := private.apply_character_resource(p_system, p_character, target_resource, 'spend', NULL, resource_revision)->>'status';
                IF status IS DISTINCT FROM 'ok' THEN
                    -- Roll back any expiry reconciliation if the configured spend is rejected.
                    RAISE SQLSTATE 'P0950';
                END IF;
            END IF;
            IF dice IS NOT NULL THEN
                faces := (dice->'faces')::integer;
                SELECT array_agg(1 + floor(random() * faces)::integer ORDER BY draw) INTO rolls
                FROM generate_series(1, (dice->'quantity')::integer) draw;
                SELECT sum(value)::integer + (dice->'modifier')::integer INTO total FROM unnest(rolls) value;
                roll_result := dice || jsonb_build_object('rolls', rolls, 'total', total);
            END IF;
            INSERT INTO private.character_sheet_action_executions(character_id, request_id, action_key, resource_key, cost, roll_result)
            VALUES (p_character, p_request, p_key, target_resource, cost_amount, roll_result);
        EXCEPTION WHEN SQLSTATE 'P0950' THEN
            RETURN jsonb_build_object('status', status);
        END;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data',
        jsonb_strip_nulls(jsonb_build_object('action_key', p_key, 'cost', cost_amount, 'roll', roll_result)));
END;
$$;

COMMIT;
