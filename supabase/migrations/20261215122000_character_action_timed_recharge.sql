BEGIN;

ALTER TABLE private.character_action_uses ADD COLUMN recharges_at TIMESTAMPTZ;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.valid_sheet_actions(jsonb,jsonb,jsonb,jsonb)'::regprocedure);
    executor TEXT := pg_get_functiondef('private.execute_character_sheet_action(uuid,uuid,text,uuid)'::regprocedure);
    rest TEXT := pg_get_functiondef('public.rest_character(uuid,uuid,uuid)'::regprocedure);
    projection CONSTANT TEXT := $$ARRAY['requires_target', 'field_change', 'prerequisites']$$;
    validator_marker CONSTANT TEXT := 'RETURN private.valid_sheet_actions_base(';
    declarations CONSTANT TEXT := 'spent_uses INTEGER;';
    old_use_check CONSTANT TEXT := $old$
            SELECT COALESCE((SELECT spent FROM private.character_action_uses
                WHERE character_id = p_character AND action_key = p_key), 0) INTO spent_uses;
            IF spent_uses >= uses_limit THEN RETURN jsonb_build_object('status', 'uses_exhausted'); END IF;
    $old$;
    old_use_write CONSTANT TEXT := $old$
                INSERT INTO private.character_action_uses(character_id, action_key, spent)
                VALUES (p_character, p_key, spent_uses + 1)
                ON CONFLICT (character_id, action_key) DO UPDATE SET spent = EXCLUDED.spent;
    $old$;
    rest_detection CONSTANT TEXT := $$has_limited_actions := jsonb_path_exists(definition, '$.actions[*].uses_per_rest');$$;
    rest_reset CONSTANT TEXT := 'DELETE FROM private.character_action_uses WHERE character_id = p_character;';
BEGIN
    IF strpos(validator, projection) = 0 OR strpos(validator, validator_marker) = 0
        OR strpos(executor, declarations) = 0 OR strpos(executor, rtrim(old_use_check)) = 0
        OR strpos(executor, rtrim(old_use_write)) = 0 OR strpos(rest, rest_detection) = 0 OR strpos(rest, rest_reset) = 0 THEN
        RAISE EXCEPTION 'Unexpected timed action recharge extension point';
    END IF;
    validator := replace(validator, validator_marker, $extension$
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(p_actions) action WHERE action ? 'recharge_minutes'
                AND CASE WHEN jsonb_typeof(action->'recharge_minutes') = 'number'
                    THEN NOT action ? 'uses_per_rest' OR (action->>'recharge_minutes')::numeric NOT BETWEEN 1 AND 10080
                        OR trunc((action->>'recharge_minutes')::numeric) <> (action->>'recharge_minutes')::numeric
                    ELSE true END
        ) THEN RETURN false; END IF;
        $extension$ || validator_marker);
    EXECUTE replace(validator, projection, $$ARRAY['requires_target', 'field_change', 'prerequisites', 'recharge_minutes']$$);

    executor := replace(executor, declarations, declarations || ' recharge_minutes INTEGER; recharge_at TIMESTAMPTZ;');
    executor := replace(executor, rtrim(old_use_check), $extension$
            recharge_minutes := (configured_action->>'recharge_minutes')::integer;
            SELECT spent, recharges_at INTO spent_uses, recharge_at
            FROM private.character_action_uses WHERE character_id = p_character AND action_key = p_key;
            spent_uses := COALESCE(spent_uses, 0);
            IF recharge_at IS NOT NULL AND recharge_at <= clock_timestamp() THEN
                spent_uses := 0;
            ELSIF spent_uses >= uses_limit THEN
                RETURN jsonb_build_object('status', CASE WHEN recharge_at IS NULL THEN 'uses_exhausted' ELSE 'recharging' END);
            END IF;
    $extension$);
    EXECUTE replace(executor, rtrim(old_use_write), $extension$
                -- The character lock also covers this write. Failed executions leave the previous cycle intact.
                INSERT INTO private.character_action_uses(character_id, action_key, spent, recharges_at)
                VALUES (p_character, p_key, spent_uses + 1,
                    CASE WHEN recharge_minutes IS NOT NULL AND spent_uses + 1 = uses_limit
                        THEN clock_timestamp() + make_interval(mins => recharge_minutes) END)
                ON CONFLICT (character_id, action_key) DO UPDATE
                SET spent = EXCLUDED.spent, recharges_at = EXCLUDED.recharges_at;
    $extension$);

    rest := replace(rest, rest_detection, $extension$
        SELECT EXISTS (SELECT 1 FROM jsonb_array_elements(definition->'actions') action
            WHERE action ? 'uses_per_rest' AND NOT action ? 'recharge_minutes') INTO has_limited_actions;
    $extension$);
    EXECUTE replace(rest, rest_reset, $extension$
        DELETE FROM private.character_action_uses usage WHERE usage.character_id = p_character AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(definition->'actions') action
            WHERE action->>'key' = usage.action_key AND action ? 'recharge_minutes'
        );
    $extension$);
END;
$migration$;

CREATE OR REPLACE FUNCTION public.get_character_sheet_action_uses(p_system UUID, p_character UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    actions JSONB;
    checked_at TIMESTAMPTZ := statement_timestamp();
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

    SELECT COALESCE(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'key', action.value->>'key',
        'remaining', (action.value->>'uses_per_rest')::integer
            - CASE WHEN usage.recharges_at <= checked_at THEN 0 ELSE COALESCE(usage.spent, 0) END,
        'recharges_at', CASE WHEN usage.recharges_at > checked_at THEN usage.recharges_at END,
        'recharge_remaining_seconds', CASE WHEN usage.recharges_at > checked_at
            THEN least(604800, ceil(extract(epoch FROM usage.recharges_at - checked_at)))::integer END
    )) ORDER BY action.position), '[]'::jsonb)
    INTO actions
    FROM jsonb_array_elements(definition->'actions') WITH ORDINALITY action(value, position)
    LEFT JOIN private.character_action_uses usage
        ON usage.character_id = p_character AND usage.action_key = action.value->>'key'
    WHERE action.value ? 'uses_per_rest';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('actions', actions));
END;
$$;

COMMIT;
