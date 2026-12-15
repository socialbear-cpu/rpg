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
    command UUID := gen_random_uuid();
    legacy_command UUID := gen_random_uuid();
    rejected_command UUID := gen_random_uuid();
    result JSONB;
    rolled JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{"faces":6,"quantity":2,"modifier":-3}},
        {"key":"observe","label":"Observar"}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Published dice were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,faces}', '7')), 'Unsupported dice were accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,quantity}', '2.5')), 'Fractional quantity was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,modifier}', '101')), 'Invalid modifier was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,total}', '12')), 'An outcome was accepted as part of the published configuration');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'action-dice-' || system_id,'Action dice',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES (hero,player,system_id,'Hero','{}');
    INSERT INTO private.character_sheet_action_executions(character_id,request_id,action_key,cost)
    VALUES (hero,legacy_command,'observe',0);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',legacy_command)->'data'
        = '{"action_key":"observe","cost":0}', 'An older execution changed its return shape');
    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    rolled := result#>'{data,roll}';
    PERFORM pg_temp.verify(result->>'status' = 'ok' AND result#>'{data,cost}' = '3'
        AND rolled @> '{"faces":6,"quantity":2,"modifier":-3}'
        AND jsonb_array_length(rolled->'rolls') = 2
        AND (SELECT bool_and(value::integer BETWEEN 1 AND 6) AND sum(value::integer) - 3 = (rolled->>'total')::integer
            FROM jsonb_array_elements(rolled->'rolls')), 'The server returned an outcome outside the configured roll');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result,
        'A retry rolled new dice or changed the recorded cost');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',rejected_command)->>'status' = 'insufficient',
        'An unavailable action generated a roll');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT current_value = 2 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 1 FROM private.character_resource_history WHERE character_id = hero AND operation = 'spend')
        AND (SELECT roll_result = rolled FROM private.character_sheet_action_executions WHERE character_id = hero AND request_id = command)
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions WHERE character_id = hero AND request_id = rejected_command),
        'The stored roll, debit or rejection did not match the returned result');
END;
$$;

ROLLBACK;
