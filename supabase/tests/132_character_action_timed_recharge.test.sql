BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN, message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID;
    legacy UUID;
    last_use UUID := gen_random_uuid();
    rest_request UUID := gen_random_uuid();
    deadline TIMESTAMPTZ;
    expired TIMESTAMPTZ := statement_timestamp() - interval '1 second';
    completed JSONB;
    rested JSONB;
    uses JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":8,"maximum":8,"edit_mode":"player","spend_amount":3}],
      "actions":[{"key":"dash","label":"Investida","resource_key":"energy","uses_per_rest":2,"recharge_minutes":1},
        {"key":"guard","label":"Guarda","uses_per_rest":1}]
    }';
    legacy_definition JSONB := definition #- '{actions,0,recharge_minutes}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid timed recharge was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition #- '{actions,0,uses_per_rest}'),
        'Timed recharge without a use limit was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,recharge_minutes}', '1.5')), 'Fractional recharge was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,recharge_minutes}', '10081')), 'Out-of-range recharge was accepted');

    INSERT INTO auth.users(id,email) SELECT id,id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'recharge-' || system_id,'Recharge',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,legacy_definition);
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    legacy := (public.create_sheet_character(system_id,'Legacy','{}')#>>'{character,id}')::uuid;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,legacy,'dash',gen_random_uuid())->>'status' = 'ok',
        'Could not consume an existing rest-based use');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save timed recharge');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Could not publish timed recharge');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    hero := (public.create_sheet_character(system_id,'Hero','{}')#>>'{character,id}')::uuid;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'ok',
        'First use failed');
    uses := public.get_character_sheet_action_uses(system_id,hero);
    PERFORM pg_temp.verify(uses#>'{data,actions,0}' = '{"key":"dash","remaining":1}', 'Timer started before the last use');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'guard',gen_random_uuid())->>'status' = 'ok',
        'Rest-based action failed');
    rested := public.rest_character(system_id,hero,rest_request);
    PERFORM pg_temp.verify(rested#>>'{data,actions_restored}' = '1' AND public.rest_character(system_id,hero,rest_request) = rested,
        'Rest or its replay did not recover only the rest-based action');
    PERFORM pg_temp.verify(public.get_character_sheet_action_uses(system_id,hero)#>>'{data,actions,0,remaining}' = '1',
        'Rest recovered a partial timed charge');
    completed := public.execute_character_sheet_action(system_id,hero,'dash',last_use);
    PERFORM pg_temp.verify(completed#>>'{data,cost}' = '3', 'Last use did not charge its usual cost');
    uses := public.get_character_sheet_action_uses(system_id,hero);
    deadline := (uses#>>'{data,actions,0,recharges_at}')::timestamptz;
    PERFORM pg_temp.verify(uses#>>'{data,actions,0,remaining}' = '0' AND deadline > statement_timestamp()
        AND (uses#>>'{data,actions,0,recharge_remaining_seconds}')::integer = ceil(extract(epoch FROM deadline - statement_timestamp())),
        'Exhausting a timed action did not expose the recharge period');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'recharging',
        'A new request executed during recharge');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',last_use) = completed,
        'An accepted request could not be replayed during recharge');
    PERFORM pg_temp.verify(public.rest_character(system_id,hero,gen_random_uuid())#>>'{data,actions_restored}' = '0',
        'Rest reset an active timed recharge');
    PERFORM pg_temp.verify((public.get_character_sheet_action_uses(system_id,hero)#>>'{data,actions,0,recharges_at}')::timestamptz = deadline,
        'Replay, denial or rest changed the deadline');
    PERFORM pg_temp.verify(public.rest_character(system_id,legacy,gen_random_uuid())#>>'{data,actions_restored}' = '1',
        'A publication change removed the legacy rest recharge');

    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value=2 FROM private.character_resources WHERE character_id=hero AND resource_key='energy')
        AND (SELECT count(*)=2 FROM private.character_sheet_action_executions WHERE character_id=hero AND action_key='dash'),
        'A retry or blocked action duplicated the cost or execution');
    UPDATE private.character_action_uses SET recharges_at=expired WHERE character_id=hero AND action_key='dash';
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,0}' = '{"key":"dash","remaining":2}',
        'The exhausted action did not become available after the deadline');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',last_use) = completed,
        'Elapsed recharge changed the replay result');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'insufficient',
        'Elapsed recharge bypassed the resource cost');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT spent=2 AND recharges_at=expired FROM private.character_action_uses WHERE character_id=hero AND action_key='dash'),
        'A failed execution changed the elapsed cycle');
    UPDATE private.character_resources SET current_value=8 WHERE character_id=hero AND resource_key='energy';
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'ok',
        'The next cycle was not executable');
    PERFORM pg_temp.verify(public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,0}' = '{"key":"dash","remaining":1}',
        'The next successful execution did not start a new cycle');
END;
$$;

ROLLBACK;
SELECT 'Timed action recharge, legacy rest, cost protection and replay passed' AS verification;
