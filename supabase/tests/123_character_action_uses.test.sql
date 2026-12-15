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
    player UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    paid_request UUID := gen_random_uuid();
    free_request UUID := gen_random_uuid();
    rest_request UUID := gen_random_uuid();
    original_roll JSONB;
    rest_result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[{"key":"dash","label":"Investida","resource_key":"energy","uses_per_rest":1,
         "roll":{"faces":6,"quantity":1,"modifier":0,"difficulty":7}},
        {"key":"observe","label":"Observar","uses_per_rest":2},{"key":"wait","label":"Aguardar"}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid use limits were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,uses_per_rest}', '0')), 'A zero use limit was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,uses_per_rest}', '101')), 'An excessive use limit was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,uses_per_rest}', '1.5')), 'A fractional use limit was accepted');
    PERFORM pg_temp.verify(NOT has_table_privilege('authenticated','private.character_action_uses','UPDATE'),
        'Authenticated users can edit their own remaining uses');
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'uses-' || system_id,'Action uses',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES (hero,player,system_id,'Hero','{}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.get_character_sheet_action_uses(system_id,hero)->>'status' = 'not_found',
        'The system owner could inspect another player character counters');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions}'
        = '[{"key":"dash","remaining":1},{"key":"observe","remaining":2}]', 'The sheet did not start with all uses');
    original_roll := public.execute_character_sheet_action(system_id,hero,'dash',paid_request);
    PERFORM pg_temp.verify(original_roll#>>'{data,roll,outcome}' = 'failure'
        AND public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,0,remaining}' = '0',
        'A failed roll did not count as an execution');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',paid_request) = original_roll,
        'An exhausted action did not replay its last result');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'uses_exhausted',
        'A new request bypassed the use limit');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',free_request)->>'status' = 'ok',
        'A free action could not spend a use');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',free_request)->>'status' = 'ok'
        AND public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,1,remaining}' = '1',
        'A retried free action spent another use');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'wait',gen_random_uuid())->>'status' = 'ok',
        'An action without a limit could not run');

    rest_result := public.rest_character(system_id,hero,rest_request);
    PERFORM pg_temp.verify(rest_result->'data' = '{"applied":false,"resources_recovered":0,"actions_restored":2}',
        'Rest did not restore uses on a sheet without recovery or rest conditions');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',paid_request) = original_roll
        AND public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,0,remaining}' = '1',
        'Replaying an action after rest spent another use');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'insufficient'
        AND public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,0,remaining}' = '1',
        'Insufficient balance spent a use');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',gen_random_uuid())->>'status' = 'ok',
        'Rest did not reopen a limited action');
    PERFORM pg_temp.verify(public.rest_character(system_id,hero,rest_request) = rest_result
        AND public.get_character_sheet_action_uses(system_id,hero)#>'{data,actions,1,remaining}' = '1',
        'A replayed rest restored uses spent after the original rest');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*) = 1 FROM private.character_resource_history
        WHERE character_id = hero AND operation = 'spend'), 'The paid action spent a resource twice');
END;
$$;

ROLLBACK;
