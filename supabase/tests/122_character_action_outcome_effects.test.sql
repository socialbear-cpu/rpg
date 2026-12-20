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
    rejected UUID := gen_random_uuid();
    result JSONB;
    failure_result JSONB;
    deadline TIMESTAMPTZ;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"impact","label":"Impacto","type":"number","position":0,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"broken"},
           {"kind":"binary","operator":"/","left":{"kind":"number","value":1},"right":{"kind":"number","value":0}},
           {"kind":"binary","operator":"+","left":{"kind":"binary","operator":"*",
             "left":{"kind":"condition","key":"focus"},"right":{"kind":"number","value":10}},
             "right":{"kind":"condition","key":"fatigue"}}]}}
      ]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":8,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "effects":[{"key":"focus","label":"Concentração","duration_minutes":10},
        {"key":"fatigue","label":"Cansaço"},{"key":"broken","label":"Cálculo inválido"}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{"faces":6,"quantity":1,"modifier":0,
          "difficulty":1,"outcome_effects":{"success":"focus","failure":"fatigue"}}},
        {"key":"risky","label":"Risco","resource_key":"energy","roll":{"faces":6,"quantity":1,"modifier":0,
          "difficulty":7,"outcome_effects":{"success":"focus","failure":"fatigue"}}},
        {"key":"repeat","label":"Repetir","roll":{"faces":6,"quantity":1,"modifier":0,
          "difficulty":1,"outcome_effects":{"success":"focus"}}},
        {"key":"invalid","label":"Inválida","resource_key":"energy","uses_per_rest":1,"roll":{"faces":6,"quantity":1,"modifier":0,
          "difficulty":1,"outcome_effects":{"success":"broken"}}}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid outcome conditions were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,outcome_effects,success}', '"missing"')), 'An unpublished outcome condition was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition #- '{actions,0,roll,difficulty}'),
        'The outcome applied a condition without a difficulty');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,applied_effect_key}', '"focus"')), 'A published action could forge a condition receipt');
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'outcomes-' || system_id,'Outcome conditions',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES (hero,player,system_id,'Hero','{}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'invalid',rejected)->>'status' = 'formula_error',
        'An outcome with an invalid formula was accepted');
    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    PERFORM pg_temp.verify(result#>>'{data,roll,outcome}' = 'success' AND result#>>'{data,roll,applied_effect_key}' = 'focus'
        AND public.get_character_sheet_record(system_id,hero)#>>'{character,attributes,impact}' = '10',
        'The success condition did not recalculate the character sheet');
    RESET ROLE;
    SELECT expires_at INTO deadline FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'focus';
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'repeat',gen_random_uuid())#>'{data,roll,applied_effect_key}' IS NULL,
        'An already active condition was applied again');
    failure_result := public.execute_character_sheet_action(system_id,hero,'risky',gen_random_uuid());
    PERFORM pg_temp.verify(failure_result#>>'{data,roll,outcome}' = 'failure'
        AND failure_result#>>'{data,roll,applied_effect_key}' = 'fatigue'
        AND public.get_character_sheet_record(system_id,hero)#>>'{character,attributes,impact}' = '11',
        'The failure condition was skipped or recalculated incorrectly');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT expires_at = deadline AND revision = 1 FROM private.character_effect_states
        WHERE character_id = hero AND effect_key = 'focus'), 'The active timed condition had its duration extended');

    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'focus',false,1)->>'status' = 'ok',
        'Could not remove the successful action condition');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result
        AND public.get_character_sheet_record(system_id,hero)#>>'{character,attributes,impact}' = '1',
        'Retry reapplied the removed condition or changed the recorded result');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT current_value = 2 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 2 FROM private.character_resource_history WHERE character_id = hero AND operation = 'spend')
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions WHERE character_id = hero AND request_id = rejected)
        AND NOT EXISTS (SELECT 1 FROM private.character_action_uses WHERE character_id = hero AND action_key = 'invalid')
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'broken'),
        'A formula failure or retry left a partial debit, outcome, or execution');
END;
$$;

ROLLBACK;
