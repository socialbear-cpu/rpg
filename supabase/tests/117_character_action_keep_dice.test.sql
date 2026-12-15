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
    result JSONB;
    rolled JSONB;
    expected INTEGER[];
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true}
      ]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{
          "faces":4,"quantity":20,"modifier":-3,"attribute_key":"strength","keep":{"mode":"highest","count":5}}},
        {"key":"listen","label":"Escutar","roll":{"faces":6,"quantity":4,"modifier":2,"keep":{"mode":"lowest","count":2}}},
        {"key":"observe","label":"Observar","roll":{"faces":4,"quantity":1,"modifier":0}}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid dice selection was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,roll,keep,count}', '5')), 'An action can keep more dice than it rolls');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,roll,keep,count}', '1.5')), 'A fractional count was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,roll,keep,mode}', '"average"')), 'An unrecognized selection was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,roll,kept}', '[6,6]')), 'A preselected outcome was accepted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'action-keep-' || system_id,'Keep dice',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player,system_id,'Hero','{"strength":2}');
    INSERT INTO private.character_sheet_action_executions(character_id,request_id,action_key,cost,roll_result)
    VALUES (hero,legacy_command,'observe',0,'{"faces":4,"quantity":1,"modifier":0,"rolls":[3],"total":3}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',legacy_command)#>'{data,roll}'
        = '{"faces":4,"quantity":1,"modifier":0,"rolls":[3],"total":3}', 'An older result changed shape');

    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    rolled := result#>'{data,roll}';
    expected := ARRAY(SELECT value::integer FROM jsonb_array_elements(rolled->'rolls') ORDER BY value::integer DESC LIMIT 5);
    PERFORM pg_temp.verify(result#>'{data,cost}' = '3'
        AND jsonb_array_length(rolled->'rolls') = 20 AND cardinality(expected) = 5
        AND rolled->'kept' = to_jsonb(expected)
        AND (rolled->>'total')::integer = (SELECT sum(die) - 3 + 2 FROM unnest(expected) die),
        'Highest selection discarded ties or included unselected dice in the total');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result,
        'Retry changed the stored dice or their selection');

    rolled := public.execute_character_sheet_action(system_id,hero,'listen',gen_random_uuid())#>'{data,roll}';
    expected := ARRAY(SELECT value::integer FROM jsonb_array_elements(rolled->'rolls') ORDER BY value::integer LIMIT 2);
    PERFORM pg_temp.verify(cardinality(expected) = 2 AND rolled->'kept' = to_jsonb(expected)
        AND (rolled->>'total')::integer = (SELECT sum(die) + 2 FROM unnest(expected) die),
        'Lowest selection returned the wrong dice or total');
    rolled := public.execute_character_sheet_action(system_id,hero,'observe',gen_random_uuid())#>'{data,roll}';
    PERFORM pg_temp.verify(NOT (rolled ? 'kept') AND rolled->'total' = rolled#>'{rolls,0}',
        'A roll without a selection selected a subset');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT current_value = 2 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 1 FROM private.character_resource_history WHERE character_id = hero AND operation = 'spend')
        AND (SELECT roll_result = result#>'{data,roll}' FROM private.character_sheet_action_executions
            WHERE character_id = hero AND request_id = command), 'The debit or saved selection differed from the response');
END;
$$;

ROLLBACK;
