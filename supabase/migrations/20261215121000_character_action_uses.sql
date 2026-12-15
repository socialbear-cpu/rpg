BEGIN;

CREATE TABLE private.character_action_uses (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    action_key TEXT NOT NULL,
    spent INTEGER NOT NULL CHECK (spent BETWEEN 1 AND 100),
    PRIMARY KEY (character_id, action_key)
);
ALTER TABLE private.character_action_uses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_action_uses FROM PUBLIC, anon, authenticated;

ALTER TABLE private.character_rest_requests
    ADD COLUMN actions_restored INTEGER NOT NULL DEFAULT 0 CHECK (actions_restored BETWEEN 0 AND 20);

CREATE OR REPLACE FUNCTION private.valid_sheet_actions(p_actions JSONB, p_resources JSONB, p_steps JSONB, p_effects JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    action JSONB;
    dice JSONB;
    keep_rule JSONB;
    reroll_rule JSONB;
    critical_rule JSONB;
    critical_key TEXT;
    critical_limit NUMERIC;
    difficulty_limit NUMERIC;
    outcome_effects JSONB;
    outcome_effect JSONB;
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
            OR action - ARRAY['key','label','description','resource_key','roll','uses_per_rest'] <> '{}'::jsonb THEN
            RETURN false;
        END IF;
        IF action ? 'uses_per_rest' THEN
            IF jsonb_typeof(action->'uses_per_rest') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
            IF (action->'uses_per_rest')::numeric NOT BETWEEN 1 AND 100
                OR trunc((action->'uses_per_rest')::numeric) <> (action->'uses_per_rest')::numeric THEN
                RETURN false;
            END IF;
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
                OR dice - ARRAY['faces','quantity','modifier','attribute_key','keep','reroll','critical','difficulty','outcome_effects'] <> '{}'::jsonb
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
            IF dice ? 'keep' THEN
                keep_rule := dice->'keep';
                IF jsonb_typeof(keep_rule) IS DISTINCT FROM 'object'
                    OR keep_rule - ARRAY['mode','count'] <> '{}'::jsonb
                    OR jsonb_typeof(keep_rule->'mode') IS DISTINCT FROM 'string'
                    OR keep_rule->>'mode' NOT IN ('highest', 'lowest')
                    OR jsonb_typeof(keep_rule->'count') IS DISTINCT FROM 'number' THEN
                    RETURN false;
                END IF;
                IF (keep_rule->'count')::numeric NOT BETWEEN 1 AND (dice->'quantity')::numeric
                    OR (keep_rule->'count')::numeric <> trunc((keep_rule->'count')::numeric) THEN
                    RETURN false;
                END IF;
            END IF;
            IF dice ? 'reroll' THEN
                reroll_rule := dice->'reroll';
                IF jsonb_typeof(reroll_rule) IS DISTINCT FROM 'object'
                    OR reroll_rule - ARRAY['direction','threshold'] <> '{}'::jsonb
                    OR jsonb_typeof(reroll_rule->'direction') IS DISTINCT FROM 'string'
                    OR reroll_rule->>'direction' NOT IN ('at_or_below', 'at_or_above')
                    OR jsonb_typeof(reroll_rule->'threshold') IS DISTINCT FROM 'number' THEN
                    RETURN false;
                END IF;
                IF (reroll_rule->'threshold')::numeric NOT BETWEEN 1 AND (dice->'faces')::numeric
                    OR (reroll_rule->'threshold')::numeric <> trunc((reroll_rule->'threshold')::numeric) THEN
                    RETURN false;
                END IF;
            END IF;
            IF dice ? 'critical' THEN
                critical_rule := dice->'critical';
                IF jsonb_typeof(critical_rule) IS DISTINCT FROM 'object' OR critical_rule = '{}'::jsonb
                    OR critical_rule - ARRAY['success_at_or_above','failure_at_or_below'] <> '{}'::jsonb THEN
                    RETURN false;
                END IF;
                FOR critical_key IN SELECT jsonb_object_keys(critical_rule) LOOP
                    IF jsonb_typeof(critical_rule->critical_key) IS DISTINCT FROM 'number' THEN RETURN false; END IF;
                    critical_limit := (critical_rule->critical_key)::numeric;
                    IF critical_limit NOT BETWEEN 1 AND (dice->'faces')::numeric
                        OR critical_limit <> trunc(critical_limit) THEN RETURN false; END IF;
                END LOOP;
                IF (critical_rule->'failure_at_or_below')::numeric >= (critical_rule->'success_at_or_above')::numeric THEN
                    RETURN false;
                END IF;
            END IF;
            IF dice ? 'difficulty' THEN
                IF jsonb_typeof(dice->'difficulty') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
                difficulty_limit := (dice->'difficulty')::numeric;
                IF difficulty_limit NOT BETWEEN -9007199254740991 AND 9007199254740991
                    OR difficulty_limit <> trunc(difficulty_limit) THEN RETURN false; END IF;
            END IF;
            IF dice ? 'outcome_effects' THEN
                outcome_effects := dice->'outcome_effects';
                IF NOT dice ? 'difficulty' OR jsonb_typeof(outcome_effects) IS DISTINCT FROM 'object'
                    OR outcome_effects = '{}'::jsonb OR outcome_effects - ARRAY['success','failure'] <> '{}'::jsonb THEN
                    RETURN false;
                END IF;
                FOR outcome_effect IN SELECT value FROM jsonb_each(outcome_effects) LOOP
                    IF jsonb_typeof(outcome_effect) IS DISTINCT FROM 'string' OR NOT EXISTS (
                        SELECT 1 FROM jsonb_array_elements(p_effects) effect
                        WHERE effect->>'key' = outcome_effect#>>'{}'
                    ) THEN RETURN false; END IF;
                END LOOP;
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
    uses_limit INTEGER;
    spent_uses INTEGER;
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
    replacements INTEGER[];
    final_rolls INTEGER[];
    reroll_rule JSONB;
    reroll_limit INTEGER;
    kept INTEGER[];
    counted_rolls INTEGER[];
    keep_rule JSONB;
    critical_rule JSONB;
    critical_success BOOLEAN;
    critical_failure BOOLEAN;
    outcome TEXT;
    outcome_effect_key TEXT;
    outcome_effect JSONB;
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
        uses_limit := (configured_action->>'uses_per_rest')::integer;
        IF uses_limit IS NOT NULL THEN
            SELECT COALESCE((SELECT spent FROM private.character_action_uses
                WHERE character_id = p_character AND action_key = p_key), 0) INTO spent_uses;
            IF spent_uses >= uses_limit THEN RETURN jsonb_build_object('status', 'uses_exhausted'); END IF;
        END IF;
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
                reroll_rule := dice->'reroll';
                final_rolls := rolls;
                IF reroll_rule IS NOT NULL THEN
                    reroll_limit := (reroll_rule->>'threshold')::integer;
                    -- Compare only the original face. A replacement can never trigger another draw.
                    SELECT array_agg(CASE WHEN
                        (reroll_rule->>'direction' = 'at_or_below' AND value <= reroll_limit)
                        OR (reroll_rule->>'direction' = 'at_or_above' AND value >= reroll_limit)
                        THEN 1 + floor(random() * faces)::integer END ORDER BY position)
                    INTO replacements FROM unnest(rolls) WITH ORDINALITY AS die(value, position);
                    SELECT array_agg(COALESCE(replacements[position::integer], value) ORDER BY position)
                    INTO final_rolls FROM unnest(rolls) WITH ORDINALITY AS die(value, position);
                END IF;
                keep_rule := dice->'keep';
                IF keep_rule IS NOT NULL THEN
                    kept := ARRAY(
                        SELECT value FROM unnest(final_rolls) WITH ORDINALITY AS die(value, position)
                        ORDER BY CASE WHEN keep_rule->>'mode' = 'highest' THEN -value ELSE value END, position
                        LIMIT (keep_rule->>'count')::integer
                    );
                END IF;
                counted_rolls := COALESCE(kept, final_rolls);
                SELECT sum(value) + (dice->'modifier')::integer + COALESCE(attribute_modifier, 0)
                INTO total FROM unnest(counted_rolls) value;
                IF total NOT BETWEEN -9007199254740991 AND 9007199254740991 THEN
                    RAISE numeric_value_out_of_range;
                END IF;
                roll_result := dice || jsonb_build_object('rolls', rolls, 'total', total);
                IF dice ? 'difficulty' THEN
                    outcome := CASE WHEN total >= (dice->'difficulty')::bigint THEN 'success' ELSE 'failure' END;
                    roll_result := roll_result || jsonb_build_object('outcome', outcome);
                END IF;
                IF replacements IS NOT NULL THEN
                    roll_result := roll_result || jsonb_build_object('replacements', replacements);
                END IF;
                IF kept IS NOT NULL THEN
                    roll_result := roll_result || jsonb_build_object('kept', kept);
                END IF;
                IF attribute_modifier IS NOT NULL THEN
                    roll_result := roll_result || jsonb_build_object('attribute_modifier', attribute_modifier);
                END IF;
                critical_rule := dice->'critical';
                IF critical_rule IS NOT NULL THEN
                    critical_success := COALESCE((critical_rule->>'success_at_or_above')::integer <= ANY(counted_rolls), false);
                    critical_failure := COALESCE((critical_rule->>'failure_at_or_below')::integer >= ANY(counted_rolls), false);
                    roll_result := roll_result || jsonb_build_object('critical_result', CASE
                        WHEN critical_success AND critical_failure THEN 'both'
                        WHEN critical_success THEN 'success'
                        WHEN critical_failure THEN 'failure'
                        ELSE 'none' END);
                END IF;
                outcome_effect_key := dice->'outcome_effects'->>outcome;
                IF outcome_effect_key IS NOT NULL THEN
                    SELECT effect INTO outcome_effect FROM jsonb_array_elements(definition->'effects') effect
                    WHERE effect->>'key' = outcome_effect_key;
                    IF NOT FOUND THEN RAISE invalid_parameter_value; END IF;
                    IF private.activate_character_conditions(p_character, jsonb_build_array(outcome_effect)) THEN
                        UPDATE public.characters SET attributes = attributes WHERE id = p_character;
                        roll_result := roll_result || jsonb_build_object('applied_effect_key', outcome_effect_key);
                    END IF;
                END IF;
            END IF;
            IF uses_limit IS NOT NULL THEN
                INSERT INTO private.character_action_uses(character_id, action_key, spent)
                VALUES (p_character, p_key, spent_uses + 1)
                ON CONFLICT (character_id, action_key) DO UPDATE SET spent = EXCLUDED.spent;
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
    restored_count INTEGER;
    has_recovery BOOLEAN;
    has_limited_actions BOOLEAN;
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
    SELECT r.applied, r.resources_recovered, r.actions_restored INTO applied, recovered_count, restored_count
    FROM private.character_rest_requests r
    WHERE r.character_id = p_character AND r.request_id = p_request;
    IF NOT FOUND THEN
        SELECT jsonb_agg(effect) INTO effects
        FROM jsonb_array_elements(definition->'effects') effect
        WHERE effect->'activate_on' = '"rest"'::jsonb;
        has_recovery := jsonb_path_exists(definition, '$.resources[*].rest_recovery');
        has_limited_actions := jsonb_path_exists(definition, '$.actions[*].uses_per_rest');
        IF effects IS NULL AND NOT has_recovery AND NOT has_limited_actions THEN
            RETURN jsonb_build_object('status', 'unavailable');
        END IF;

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
            DELETE FROM private.character_action_uses WHERE character_id = p_character;
            GET DIAGNOSTICS restored_count = ROW_COUNT;
            INSERT INTO private.character_rest_requests(character_id, request_id, applied, resources_recovered, actions_restored)
            VALUES (p_character, p_request, applied, recovered_count, restored_count);
        EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
            RETURN jsonb_build_object('status', 'formula_error');
        END;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data',
        jsonb_build_object('applied', applied, 'resources_recovered', recovered_count, 'actions_restored', restored_count));
END;
$$;

CREATE FUNCTION public.get_character_sheet_action_uses(p_system UUID, p_character UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    actions JSONB;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    SELECT publication.definition INTO definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system
        AND character.user_id = actor AND character.status = 'active';
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object('key', action.value->>'key',
        'remaining', (action.value->>'uses_per_rest')::integer - COALESCE(usage.spent, 0)) ORDER BY action.position), '[]'::jsonb)
    INTO actions
    FROM jsonb_array_elements(definition->'actions') WITH ORDINALITY action(value, position)
    LEFT JOIN private.character_action_uses usage
        ON usage.character_id = p_character AND usage.action_key = action.value->>'key'
    WHERE action.value ? 'uses_per_rest';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('actions', actions));
END;
$$;

REVOKE ALL ON FUNCTION public.get_character_sheet_action_uses(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_character_sheet_action_uses(UUID, UUID) TO authenticated;

COMMIT;
