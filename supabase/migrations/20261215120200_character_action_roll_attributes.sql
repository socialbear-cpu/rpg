BEGIN;

CREATE FUNCTION private.valid_sheet_actions(p_actions JSONB, p_resources JSONB, p_steps JSONB)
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
                OR dice - ARRAY['faces','quantity','modifier','attribute_key'] <> '{}'::jsonb
                OR jsonb_typeof(dice->'faces') IS DISTINCT FROM 'number'
                OR jsonb_typeof(dice->'quantity') IS DISTINCT FROM 'number'
                OR jsonb_typeof(dice->'modifier') IS DISTINCT FROM 'number' THEN
                RETURN false;
            END IF;
            IF dice ? 'attribute_key' AND (
                jsonb_typeof(dice->'attribute_key') IS DISTINCT FROM 'string' OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_steps) step
                    CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
                    WHERE field->>'type' = 'number' AND field->>'key' = dice->>'attribute_key'
                )
            ) THEN RETURN false; END IF;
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
    lower_limit NUMERIC;
    upper_limit NUMERIC;
BEGIN
    IF p_definition ? 'resources' AND NOT private.valid_sheet_resources(p_definition->'resources') THEN
        RETURN false;
    END IF;
    IF p_definition ? 'actions' AND NOT private.valid_sheet_actions(p_definition->'actions', p_definition->'resources', p_definition->'steps') THEN
        RETURN false;
    END IF;
    -- Both trigger targets are resolved against this publication.
    FOR activation IN SELECT value->'activate_on' FROM jsonb_array_elements(p_definition->'effects')
        WHERE value ? 'activate_on'
    LOOP
        IF activation IN ('"level_up"'::jsonb, '"rest"'::jsonb) THEN CONTINUE; END IF;
        IF jsonb_typeof(activation) IS DISTINCT FROM 'object'
            OR jsonb_typeof(activation->'direction') IS DISTINCT FROM 'string'
            OR activation->>'direction' NOT IN ('at_or_below', 'at_or_above')
            OR jsonb_typeof(activation->'threshold') IS DISTINCT FROM 'number' THEN
            RETURN false;
        END IF;
        threshold := (activation->'threshold')::numeric;

        CASE activation->>'event'
        WHEN 'resource_threshold' THEN
            IF jsonb_typeof(activation->'resource_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event','resource_key','direction','threshold'] <> '{}'::jsonb
                OR trunc(threshold) <> threshold THEN RETURN false; END IF;
            SELECT value INTO resource FROM jsonb_array_elements(p_definition->'resources')
            WHERE value->>'key' = activation->>'resource_key';
            IF NOT FOUND THEN RETURN false; END IF;
            lower_limit := (resource->'minimum')::integer;
            upper_limit := (resource->'maximum')::integer;
        WHEN 'attribute_threshold' THEN
            IF jsonb_typeof(activation->'attribute_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event','attribute_key','direction','threshold'] <> '{}'::jsonb
                OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'steps') s
                    CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f
                    WHERE f.value->>'key' = activation->>'attribute_key'
                      AND f.value->>'type' = 'number' AND NOT f.value ? 'formula'
                ) THEN RETURN false; END IF;
            lower_limit := -9007199254740991;
            upper_limit := 9007199254740991;
        ELSE RETURN false;
        END CASE;

        IF threshold NOT BETWEEN lower_limit AND upper_limit
            OR (activation->>'direction' = 'at_or_below' AND threshold = upper_limit)
            OR (activation->>'direction' = 'at_or_above' AND threshold = lower_limit) THEN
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
    IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition - ARRAY['resources', 'modifiers', 'effects', 'actions'], '{steps}', steps))
    THEN RETURN false; END IF;
    RETURN private.validate_sheet_formula_dependencies(p_definition);
EXCEPTION WHEN OTHERS THEN RETURN false;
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
    attribute_key TEXT;
    answers JSONB;
    modifier_total NUMERIC;
    attribute_modifier BIGINT;
    faces INTEGER;
    rolls INTEGER[];
    total BIGINT;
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
        attribute_key := dice->>'attribute_key';

        BEGIN
            IF (target_resource IS NOT NULL OR attribute_key IS NOT NULL)
                AND NOT private.reconcile_character_effect_expiry(p_character) THEN
                RETURN jsonb_build_object('status', 'formula_error');
            END IF;
            IF attribute_key IS NOT NULL THEN
                -- Use the effective value before the action can change a resource or activate a condition.
                SELECT attributes INTO answers FROM public.characters WHERE id = p_character;
                IF jsonb_typeof(answers->attribute_key) IS DISTINCT FROM 'number' THEN
                    status := 'attribute_unavailable';
                    RAISE SQLSTATE 'P0950';
                END IF;
                SELECT COALESCE(sum(amount), 0) INTO modifier_total
                FROM (
                    SELECT (modifier->'amount')::numeric AS amount
                    FROM jsonb_array_elements(definition->'modifiers') modifier
                    WHERE modifier->>'target_key' = attribute_key
                    UNION ALL
                    SELECT (effect#>'{modifier,amount}')::numeric
                    FROM jsonb_array_elements(definition->'effects') effect
                    JOIN private.character_effect_states state ON state.character_id = p_character
                        AND state.effect_key = effect->>'key' AND state.active
                    WHERE effect#>>'{modifier,target_key}' = attribute_key
                ) modifiers;
                attribute_modifier := trunc(private.evaluate_sheet_expression(
                    jsonb_build_object('kind', 'modifier', 'reference', 'effective', 'key', attribute_key),
                    answers || jsonb_build_object('@modifier_totals', jsonb_build_object(attribute_key, modifier_total))
                ))::bigint;
            END IF;
            IF target_resource IS NOT NULL THEN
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
                SELECT sum(value) + (dice->'modifier')::integer + COALESCE(attribute_modifier, 0)
                INTO total FROM unnest(rolls) value;
                IF total NOT BETWEEN -9007199254740991 AND 9007199254740991 THEN
                    RAISE numeric_value_out_of_range;
                END IF;
                roll_result := dice || jsonb_build_object('rolls', rolls, 'total', total);
                IF attribute_modifier IS NOT NULL THEN
                    roll_result := roll_result || jsonb_build_object('attribute_modifier', attribute_modifier);
                END IF;
            END IF;
            INSERT INTO private.character_sheet_action_executions(character_id, request_id, action_key, resource_key, cost, roll_result)
            VALUES (p_character, p_request, p_key, target_resource, cost_amount, roll_result);
        EXCEPTION WHEN SQLSTATE 'P0950' THEN
            RETURN jsonb_build_object('status', status);
        WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
            RETURN jsonb_build_object('status', 'formula_error');
        END;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data',
        jsonb_strip_nulls(jsonb_build_object('action_key', p_key, 'cost', cost_amount, 'roll', roll_result)));
END;
$$;

REVOKE ALL ON FUNCTION private.valid_sheet_actions(JSONB, JSONB, JSONB) FROM PUBLIC, anon, authenticated;
DROP FUNCTION private.valid_sheet_actions(JSONB, JSONB);

COMMIT;
