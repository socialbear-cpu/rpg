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
    older_hero UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    fragile UUID := gen_random_uuid();
    command UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"spent"},
           {"kind":"binary","operator":"/","left":{"kind":"resource","reference":"resource_current","key":"energy"},
            "right":{"kind":"field","key":"strength"}},{"kind":"number","value":0}]}}
      ]}],"resources":[
        {"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}
      ],"effects":[{"key":"spent","label":"Cansaço",
        "activate_on":{"event":"resource_threshold","resource_key":"energy","direction":"at_or_below","threshold":2}}],
      "actions":[{"key":"dash","label":"Investida","resource_key":"energy"},{"key":"observe","label":"Observar"}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Published actions are invalid');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,edit_mode}', '"system_owner"')), 'An owner-only resource can be used as a player action cost');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,key}', '"dash"')), 'A duplicate action key was accepted');
    PERFORM pg_temp.verify(NOT has_function_privilege('anon','public.execute_character_sheet_action(uuid,uuid,text,uuid)','EXECUTE'),
        'Anonymous execution permitted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'actions-' || system_id,'Actions',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition - 'actions');
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (older_hero,player,system_id,'Older hero','{"strength":2}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    result := public.manage_character_sheet('save_draft',system_id,NULL,jsonb_build_object('definition',definition,'expected_revision',1));
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Action draft was rejected');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'A compatible sheet adding actions could not be published');
    RESET ROLE;
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player,system_id,'Hero','{"strength":2}'), (fragile,player,system_id,'Fragile','{"strength":0}');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command)->>'status' = 'not_found',
        'Owner executed an action for a different player');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,older_hero,'dash',command)->>'status' = 'not_found',
        'Character on an earlier publication acquired the action');
    result := public.execute_character_sheet_action(system_id,hero,'dash',command);
    PERFORM pg_temp.verify(result->'data' = '{"action_key":"dash","cost":3}'
        AND (SELECT (public.get_character_sheet_record(game_system_id,id)#>'{character,attributes}')->'impact' = '1'::jsonb FROM public.characters WHERE id = hero),
        'Action failed to consume the resource and activate its threshold condition');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command) = result,
        'A retry did not return the stored result');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',command)->>'status' = 'conflict',
        'The same request was accepted for a different action');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'observe',gen_random_uuid())->'data'
        = '{"action_key":"observe","cost":0}', 'Free action failed');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'insufficient',
        'An action with insufficient balance was accepted');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,fragile,'dash',gen_random_uuid())->>'status' = 'formula_error',
        'An action that caused an invalid formula was accepted');
    RESET ROLE;

    PERFORM pg_temp.verify((SELECT count(*) = 2 FROM private.character_sheet_action_executions WHERE character_id = hero)
        AND (SELECT count(*) = 1 AND max(current_value) = 2 FROM private.character_resource_history
            WHERE character_id = hero AND operation = 'spend')
        AND (SELECT count(*) = 1 FROM private.character_effect_states WHERE character_id = hero),
        'A successful action was duplicated or an insufficient attempt persisted');
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions WHERE character_id = fragile)
        AND NOT EXISTS (SELECT 1 FROM private.character_resource_history WHERE character_id = fragile AND operation = 'spend')
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = fragile)
        AND (SELECT current_value = 5 FROM private.character_resources WHERE character_id = fragile AND resource_key = 'energy'),
        'Failed formula left a partial action execution');
END;
$$;

ROLLBACK;
