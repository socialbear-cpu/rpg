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
    hero UUID := gen_random_uuid();
    result JSONB;
    deadline TIMESTAMPTZ;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"binary","operator":"+","left":{"kind":"modifier","reference":"effective","key":"strength"},
            "right":{"kind":"condition","key":"restored"}}},
        {"key":"guard","label":"Defesa","type":"number","position":2,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"invalid"},
           {"kind":"binary","operator":"/","left":{"kind":"number","value":10},"right":
            {"kind":"binary","operator":"-","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":10}}},
           {"kind":"number","value":1}]}}
      ]}],"effects":[
        {"key":"depleted","label":"Exaustão","duration_minutes":5,"modifier":{"target_key":"strength","amount":-3},
         "activate_on":{"event":"resource_threshold","resource_key":"energy","direction":"at_or_below","threshold":2}},
        {"key":"restored","label":"Restaurado",
         "activate_on":{"event":"resource_threshold","resource_key":"energy","direction":"at_or_above","threshold":7}},
        {"key":"clamped","label":"Perda de defesa",
         "activate_on":{"event":"resource_threshold","resource_key":"shield","direction":"at_or_below","threshold":8}},
        {"key":"invalid","label":"Inválido",
         "activate_on":{"event":"resource_threshold","resource_key":"charge","direction":"at_or_below","threshold":3}}
      ],"resources":[
        {"key":"energy","label":"Energia","minimum":2,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3,
         "recovery":{"mode":"fixed","amount":5}},
        {"key":"shield","label":"Defesa","minimum":0,"initial":10,"maximum":20,"edit_mode":"player",
         "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}},
        {"key":"charge","label":"Carga","minimum":0,"initial":4,"maximum":10,"edit_mode":"player"}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid threshold rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,resource_key}', '"missing"')), 'Unknown resource accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,threshold}', '10')) AND NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,1,activate_on,threshold}', '2')), 'Unreachable threshold accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,threshold}', '2.5')) AND NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,amount}', '900')), 'Invalid threshold input accepted');
    PERFORM pg_temp.verify(NOT has_function_privilege('authenticated',
        'private.activate_character_conditions(uuid,jsonb)', 'EXECUTE'), 'Client can invoke automatic activation directly');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'threshold-effects-' || system_id,'Resource threshold effects',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player_id,system_id,'Hero','{"strength":10}');
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'depleted',true,0)->>'status' = 'forbidden',
        'A player applied a condition directly');
    PERFORM pg_temp.verify(public.character_resource_state(system_id,hero,'energy',5,1)->>'status' = 'ok',
        'No-op resource write failed');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,0,revision}' = '0',
        'Unchanged balance triggered the condition');
    result := public.character_resource_action(system_id,hero,'energy','spend',1);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '2'
        AND result#>>'{data,resources,1,current}' = '7', 'Spending did not activate and recalculate the capacity');
    PERFORM pg_temp.verify(public.character_resource_action(system_id,hero,'energy','spend',1)->>'status' = 'conflict',
        'Stale resource action succeeded');
    result := public.character_effect_state(system_id,hero);
    deadline := (result#>>'{data,effects,0,expires_at}')::timestamptz;
    PERFORM pg_temp.verify(result#>>'{data,effects,0,revision}' = '1' AND deadline > clock_timestamp()
        AND result#>>'{data,effects,2,revision}' = '0',
        'Capacity clamping re-emitted a resource event or effect did not get a deadline');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system_id,hero)#>'{character,attributes}' @> '{"strength":10,"impact":7}',
        'Threshold did not update the derived value with the original base');

    result := public.character_resource_action(system_id,hero,'energy','recover',2);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '7'
        AND public.get_character_sheet_record(system_id,hero)#>>'{character,attributes,impact}' = '8',
        'Recovery reaching the upward boundary did not activate the condition');
    PERFORM pg_temp.verify(public.character_resource_state(system_id,hero,'energy',2,3)->>'status' = 'ok',
        'Manual adjustment crossing the downward threshold failed');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result#>>'{data,effects,0,revision}' = '1'
        AND (result#>>'{data,effects,0,expires_at}')::timestamptz = deadline,
        'A matching event extended an active condition');
    PERFORM pg_temp.verify(public.character_resource_state(system_id,hero,'charge',3,1)->>'status' = 'formula_error',
        'Invalid automatic condition allowed the resource mutation');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value = 4 AND revision = 1 FROM private.character_resources
        WHERE character_id = hero AND resource_key = 'charge')
        AND NOT EXISTS (SELECT 1 FROM private.character_resource_history WHERE character_id = hero AND resource_key = 'charge')
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'invalid'),
        'Failed calculation wrote part of the resource transaction');

    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'depleted',false,1)->>'status' = 'ok',
        'Creator could not remove the condition');
    PERFORM pg_temp.verify(public.character_resource_state(system_id,hero,'energy',2,4)->>'status' = 'ok',
        'No-op on the threshold was rejected');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,0,active}' = 'false',
        'Remaining at the boundary reactivated the condition');
    PERFORM pg_temp.verify(public.character_resource_action(system_id,hero,'energy','recover',4)->>'status' = 'ok',
        'Second recovery failed');
    PERFORM pg_temp.verify(public.character_resource_state(system_id,hero,'energy',2,5)->>'status' = 'ok',
        'Second explicit crossing failed');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,0,revision}' = '3',
        'Reentering the zone did not reactivate the condition');
    RESET ROLE;
END;
$$;

ROLLBACK;
