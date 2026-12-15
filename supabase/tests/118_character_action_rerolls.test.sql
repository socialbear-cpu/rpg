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
    selected INTEGER[];
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{
          "faces":4,"quantity":4,"modifier":2,"reroll":{"direction":"at_or_below","threshold":4},
          "keep":{"mode":"lowest","count":2}}},
        {"key":"listen","label":"Escutar","roll":{"faces":6,"quantity":6,"modifier":0,
          "reroll":{"direction":"at_or_above","threshold":5}}}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid reroll was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,reroll,threshold}', '5')), 'A threshold exceeded the die faces');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,reroll,threshold}', '1.5')), 'A fractional threshold was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,reroll,direction}', '"equal"')), 'An unsupported reroll direction was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,reroll,maximum_repeats}', '2')), 'A caller could set an unbounded repeat rule');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'action-reroll-' || system_id,'Reroll dice',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES (hero,player,system_id,'Hero','{}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    rolled := result#>'{data,roll}';
    SELECT ARRAY(SELECT value::integer FROM jsonb_array_elements(rolled->'replacements')
        ORDER BY value::integer LIMIT 2) INTO selected;
    PERFORM pg_temp.verify(result#>'{data,cost}' = '3'
        AND jsonb_array_length(rolled->'rolls') = 4 AND jsonb_array_length(rolled->'replacements') = 4
        AND (SELECT bool_and(value <> 'null'::jsonb AND value::integer BETWEEN 1 AND 4)
            FROM jsonb_array_elements(rolled->'replacements'))
        AND rolled->'kept' = to_jsonb(selected)
        AND (rolled->>'total')::integer = (SELECT sum(value) + 2 FROM unnest(selected) value),
        'The action failed to reroll once or select from the replacements');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result,
        'Retry generated new replacements');

    rolled := public.execute_character_sheet_action(system_id,hero,'listen',gen_random_uuid())#>'{data,roll}';
    PERFORM pg_temp.verify(jsonb_array_length(rolled->'replacements') = 6
        AND (SELECT bool_and(CASE WHEN original.value::integer >= 5
                THEN substitute.value <> 'null'::jsonb AND substitute.value::integer BETWEEN 1 AND 6
                ELSE substitute.value = 'null'::jsonb END)
            AND sum(CASE WHEN substitute.value = 'null'::jsonb THEN original.value::integer ELSE substitute.value::integer END)
                = (rolled->>'total')::integer
            FROM jsonb_array_elements(rolled->'rolls') WITH ORDINALITY original(value, position)
            JOIN jsonb_array_elements(rolled->'replacements') WITH ORDINALITY substitute(value, position) USING (position)),
        'Inclusive reroll did not match the original faces or include the replacements in the total');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT current_value = 2 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 1 FROM private.character_resource_history WHERE character_id = hero AND operation = 'spend')
        AND (SELECT roll_result = result#>'{data,roll}' FROM private.character_sheet_action_executions
            WHERE character_id = hero AND request_id = command), 'The debit or stored reroll differed from the response');
END;
$$;

ROLLBACK;
