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
    result JSONB;
    rolled JSONB;
    expected TEXT;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{
          "faces":4,"quantity":8,"modifier":0,"reroll":{"direction":"at_or_below","threshold":2},
          "keep":{"mode":"lowest","count":3},"critical":{"success_at_or_above":3,"failure_at_or_below":2},"difficulty":6}},
        {"key":"listen","label":"Escutar","roll":{"faces":6,"quantity":1,"modifier":-100,
          "critical":{"success_at_or_above":1},"difficulty":-100}},
        {"key":"guard","label":"Proteger","roll":{"faces":6,"quantity":1,"modifier":100,
          "critical":{"failure_at_or_below":6},"difficulty":9007199254740991}},
        {"key":"observe","label":"Observar","roll":{"faces":6,"quantity":1,"modifier":0}}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid critical rule was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,critical}', '{}')), 'An empty critical rule was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,critical,success_at_or_above}', '2')), 'Overlapping critical intervals were accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,critical,success_at_or_above}', '5')), 'A critical threshold exceeded the die faces');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,critical,failure_at_or_below}', '1.5')), 'A fractional critical threshold was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,critical_result}', '"success"')), 'A predefined outcome was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,difficulty}', '6.5')), 'A fractional difficulty was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,difficulty}', '9007199254740992')), 'Difficulty exceeded the safe integer range');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,outcome}', '"success"')), 'A client-authored difficulty outcome was accepted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'action-critical-' || system_id,'Critical rolls',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES (hero,player,system_id,'Hero','{}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    rolled := result#>'{data,roll}';
    SELECT CASE WHEN min(value::integer) <= 2 AND max(value::integer) >= 3 THEN 'both'
        WHEN min(value::integer) <= 2 THEN 'failure' ELSE 'success' END INTO expected
    FROM jsonb_array_elements(rolled->'kept');
    PERFORM pg_temp.verify(result#>'{data,cost}' = '3' AND jsonb_array_length(rolled->'kept') = 3
        AND rolled->>'critical_result' = expected
        AND rolled->>'outcome' = CASE WHEN (rolled->>'total')::integer >= 6 THEN 'success' ELSE 'failure' END,
        'The classification did not use the final dice or the inclusive difficulty');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result,
        'Retry changed the critical classification');
    rolled := public.execute_character_sheet_action(system_id,hero,'listen',gen_random_uuid())#>'{data,roll}';
    PERFORM pg_temp.verify(rolled->>'critical_result' = 'success' AND rolled->>'outcome' = 'success'
        AND (rolled->>'total')::integer < 0, 'Negative difficulty did not allow a negative total to succeed');
    rolled := public.execute_character_sheet_action(system_id,hero,'guard',gen_random_uuid())#>'{data,roll}';
    PERFORM pg_temp.verify(rolled->>'critical_result' = 'failure' AND rolled->>'outcome' = 'failure'
        AND (rolled->>'total')::integer > 100, 'Difficulty did not fail when the total fell short');
    rolled := public.execute_character_sheet_action(system_id,hero,'observe',gen_random_uuid())#>'{data,roll}';
    PERFORM pg_temp.verify(NOT (rolled ?| ARRAY['critical_result','outcome']), 'A legacy rule acquired a new outcome');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT current_value = 2 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 1 FROM private.character_resource_history WHERE character_id = hero AND operation = 'spend')
        AND (SELECT roll_result = result#>'{data,roll}' FROM private.character_sheet_action_executions
            WHERE character_id = hero AND request_id = command), 'The debit or saved critical result differed from the response');
END;
$$;

ROLLBACK;
