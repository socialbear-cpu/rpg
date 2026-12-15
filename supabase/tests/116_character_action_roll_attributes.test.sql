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
    blank_command UUID := gen_random_uuid();
    overflow_command UUID := gen_random_uuid();
    result JSONB;
    next_roll JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"focus","label":"Foco","type":"number","position":1,"width":"full","show_on_card":false,"required":false},
        {"key":"limit","label":"Limite","type":"number","position":2,"width":"full","show_on_card":false,"required":false}
      ]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "modifiers":[{"key":"injury","label":"Lesão","target_key":"strength","amount":-1}],
      "effects":[
        {"key":"inspired","label":"Inspirado","duration_minutes":5,"modifier":{"target_key":"strength","amount":3}},
        {"key":"fatigue","label":"Fadiga","modifier":{"target_key":"strength","amount":-4},
         "activate_on":{"event":"resource_threshold","resource_key":"energy","direction":"at_or_below","threshold":2}}
      ],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{"faces":6,"quantity":2,"modifier":-3,"attribute_key":"strength"}},
        {"key":"observe","label":"Observar","roll":{"faces":6,"quantity":1,"modifier":0,"attribute_key":"strength"}},
        {"key":"blank","label":"Focar","resource_key":"energy","roll":{"faces":6,"quantity":1,"modifier":0,"attribute_key":"focus"}},
        {"key":"overflow","label":"Limite","resource_key":"energy","roll":{"faces":6,"quantity":1,"modifier":100,"attribute_key":"limit"}}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'A numeric roll attribute was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,roll,attribute_key}', '"missing"')), 'An unpublished roll attribute was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,1,type}', '"short_text"')), 'A text roll attribute was accepted');
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'roll-attributes-' || system_id,'Roll attributes',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player,system_id,'Hero','{"strength":-4.75,"limit":9007199254740991}');
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'inspired',true,0)->>'status' = 'ok',
        'The initial condition could not be activated');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'blank',blank_command)->>'status' = 'attribute_unavailable',
        'A missing attribute was treated as zero');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'overflow',overflow_command)->>'status' = 'formula_error',
        'An inexact total was allowed');
    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    PERFORM pg_temp.verify(result#>'{data,roll,attribute_modifier}' = '-2'
        AND (result#>>'{data,roll,total}')::integer =
            (SELECT sum(value::integer) - 3 - 2 FROM jsonb_array_elements(result#>'{data,roll,rolls}')),
        'The action failed to round the effective pre-spend attribute towards zero');
    next_roll := public.execute_character_sheet_action(system_id,hero,'observe',gen_random_uuid());
    PERFORM pg_temp.verify(next_roll#>'{data,roll,attribute_modifier}' = '-6',
        'The next action did not see the newly active fatigue effect');
    RESET ROLE;

    UPDATE private.character_effect_states SET expires_at = clock_timestamp() - interval '1 second'
    WHERE character_id = hero AND effect_key = 'inspired';
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result,
        'Retry recalculated the recorded roll modifier');
    next_roll := public.execute_character_sheet_action(system_id,hero,'observe',gen_random_uuid());
    PERFORM pg_temp.verify(next_roll#>'{data,roll,attribute_modifier}' = '-9',
        'A new free roll used an expired modifier');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT current_value = 2 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 1 FROM private.character_resource_history WHERE character_id = hero AND operation = 'spend')
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions
            WHERE character_id = hero AND request_id IN (blank_command, overflow_command)),
        'A rejected or retried action wrote a debit or execution');
END;
$$;

ROLLBACK;
