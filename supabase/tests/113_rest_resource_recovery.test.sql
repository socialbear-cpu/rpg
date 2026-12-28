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
    system UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    fragile UUID := gen_random_uuid();
    first_request UUID := gen_random_uuid();
    legacy_request UUID := gen_random_uuid();
    failed_request UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"boost"},
           {"kind":"binary","operator":"/","left":{"kind":"resource","reference":"resource_current","key":"mana"},
            "right":{"kind":"field","key":"strength"}},{"kind":"number","value":0}]}}
      ]}],"resources":[
        {"key":"energy","label":"Energia","minimum":0,"initial":2,"maximum":10,"edit_mode":"player",
         "rest_recovery":{"mode":"fixed","amount":3}},
        {"key":"mana","label":"Mana","minimum":0,"initial":1,"maximum":20,"edit_mode":"system_owner",
         "maximum_formula":{"kind":"number","value":8},"rest_recovery":{"mode":"full"}},
        {"key":"focus","label":"Foco","minimum":0,"initial":1,"maximum":6,"edit_mode":"player",
         "recovery":{"mode":"full"}}
      ],"effects":[{"key":"boost","label":"Impulso",
         "activate_on":{"event":"resource_threshold","resource_key":"energy","direction":"at_or_above","threshold":5}}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Published rest recovery rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,rest_recovery,amount}', '0')), 'A nonpositive fixed rest amount was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,1,rest_recovery,amount}', '3')), 'A full rest recovery accepted an amount');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system,'rest-recovery-' || system,'Rest recovery',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player,system,'Hero','{"strength":2}'), (fragile,player,system,'Fragile','{"strength":0}');
    INSERT INTO private.character_rest_requests(character_id,request_id,applied) VALUES (hero,legacy_request,true);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    result := public.rest_character(system,hero,legacy_request);
    PERFORM pg_temp.verify(result->'data' = '{"applied":true,"resources_recovered":0,"actions_restored":0}', 'Old receipt acquired new recovery');
    result := public.rest_character(system,hero,first_request);
    PERFORM pg_temp.verify(result->'data' = '{"applied":true,"resources_recovered":2,"actions_restored":0}'
        AND (SELECT (public.get_character_sheet_record(game_system_id,id)#>'{character,attributes}')->'impact' = '4'::jsonb FROM public.characters WHERE id = hero),
        'Rest could not recover both resources and recalculate from the resulting threshold effect');
    PERFORM pg_temp.verify(public.rest_character(system,hero,first_request) = result,
        'Rest retry changed the response');
    PERFORM pg_temp.verify(public.rest_character(system,fragile,failed_request)->>'status' = 'formula_error',
        'Invalid calculation did not reject a multi-resource rest');
    RESET ROLE;

    PERFORM pg_temp.verify(
        (SELECT jsonb_object_agg(resource_key,current_value) = '{"energy":5,"mana":8,"focus":1}'
            FROM private.character_resources WHERE character_id = hero)
        AND (SELECT count(*) = 2 AND bool_and(actor_user_id = player)
            FROM private.character_resource_history WHERE character_id = hero AND operation = 'rest'),
        'The retry duplicated recovery or manual-only recovery was performed');
    PERFORM pg_temp.verify(
        (SELECT jsonb_object_agg(resource_key,current_value) = '{"energy":2,"mana":1,"focus":1}'
            FROM private.character_resources WHERE character_id = fragile)
        AND NOT EXISTS (SELECT 1 FROM private.character_resource_history WHERE character_id = fragile AND operation = 'rest')
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = fragile)
        AND NOT EXISTS (SELECT 1 FROM private.character_rest_requests WHERE character_id = fragile),
        'Failed rest left changes in the balance, history, effects or request receipt');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.rest_character(system,hero,gen_random_uuid())->'data' = '{"applied":false,"resources_recovered":1,"actions_restored":0}',
        'A subsequent rest failed to top up the fixed resource independently');
    PERFORM pg_temp.verify(public.rest_character(system,hero,gen_random_uuid())->'data' = '{"applied":false,"resources_recovered":1,"actions_restored":0}',
        'A fixed recovery could not reach a cap with a partial amount');
    PERFORM pg_temp.verify(public.rest_character(system,hero,gen_random_uuid())->'data' = '{"applied":false,"resources_recovered":0,"actions_restored":0}',
        'Resources already at capacity were counted as recovered');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value = 10 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy'),
        'Fixed recovery exceeded the cap');
END;
$$;

ROLLBACK;
