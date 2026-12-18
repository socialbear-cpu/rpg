BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN,message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%',message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player UUID := gen_random_uuid();
    stranger UUID := gen_random_uuid();
    system UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    legacy UUID := gen_random_uuid();
    item UUID;
    bad_item UUID;
    gated_item UUID;
    stack UUID := gen_random_uuid();
    bad_stack UUID := gen_random_uuid();
    gated_stack UUID := gen_random_uuid();
    old_stack UUID := gen_random_uuid();
    receipt UUID := gen_random_uuid();
    last_receipt UUID := gen_random_uuid();
    failure_receipt UUID := gen_random_uuid();
    first_result JSONB;
    item_input JSONB := '{"name":"Poção","description":null,"item_type":"consumable","image_url":null,"image_path":null,
        "category_id":null,"rarity_id":null,"expected_revision":1}';
    recipe JSONB := '{"properties":{"weight":0.25,"capacity":2,"durability":4,"uses":1,
          "custom":{"sealed":true,"flavor":"menta","potency":-2.5}},
        "consumable":{"recover":{"resource_key":"energy","amount":4},"apply_conditions":["focus","surge"],
          "remove_conditions":["fatigue"],"action_key":"drink","grant_ability":{"key":"brew","duration_minutes":20}}}';
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"count","label":"Doses","type":"number","position":0,"width":"full","required":true,"show_on_card":false,
          "default_value":0,"access":{"read":"player","write":"action"}},
        {"key":"hazard","label":"Risco","type":"number","position":1,"width":"full","required":true,"show_on_card":false,
          "default_value":0,"access":{"read":"player","write":"action"}},
        {"key":"total","label":"Total","type":"number","position":2,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":1},
            "right":{"kind":"binary","operator":"-","left":{"kind":"number","value":1},"right":{"kind":"field","key":"hazard"}}}}
      ]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":2,"maximum":6,"edit_mode":"player","spend_amount":1}],
      "effects":[{"key":"focus","label":"Foco","duration_minutes":10},{"key":"fatigue","label":"Fadiga"},
        {"key":"surge","label":"Surto","activate_on":{"event":"resource_threshold","resource_key":"energy","direction":"at_or_above","threshold":5}}],
      "actions":[{"key":"drink","label":"Beber","resource_key":"energy","field_change":{"key":"count","delta":1}},
        {"key":"break","label":"Quebrar","field_change":{"key":"hazard","delta":1}}],
      "abilities":[{"key":"brew","label":"Alquimista","action_keys":["drink"]}]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition),'Invalid consumable fixture sheet');
    PERFORM pg_temp.verify(private.valid_item_rules(jsonb_set(recipe,'{properties,custom,flavor}',to_jsonb(repeat('🧪',500))),'consumable')
        AND NOT private.valid_item_rules(jsonb_set(recipe,'{properties,custom,flavor}',to_jsonb(repeat('🧪',501))),'consumable'),
        'The text-property limit did not count Unicode characters');
    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner_id,player,stranger]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES(system,'consumables-'||system,'Consumíveis',owner_id);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES (player,system,'user'),(stranger,system,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition)
    VALUES(system,definition - ARRAY['resources','effects','actions','abilities']);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(legacy,player,system,'Legado');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status'='ok','Saving the test sheet failed');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system,NULL,'{"expected_revision":2}')->>'status'='ok',
        'Publishing the test sheet failed');
    PERFORM pg_temp.verify(public.manage_store_administration('save_item',system,NULL,item_input ||
        jsonb_build_object('item_rules',jsonb_set(recipe,'{properties,custom}','{"invalid":{"deep":1}}')))->>'status'='invalid_input',
        'An untyped property was accepted');
    PERFORM pg_temp.verify(public.manage_store_administration('save_item',system,NULL,item_input ||
        jsonb_build_object('item_rules',jsonb_set(recipe,'{consumable,recover,resource_key}','"missing"')))->>'status'='invalid_input',
        'The catalog accepted a missing resource');
    item := (public.manage_store_administration('save_item',system,NULL,item_input ||
        jsonb_build_object('item_rules',recipe))#>>'{data,item_id}')::uuid;
    PERFORM pg_temp.verify(public.manage_store_administration('item',system,item,'{}')#>'{data,item_rules}'=recipe,
        'The validated properties and recipe did not round trip');
    PERFORM pg_temp.verify(public.manage_store_administration('duplicate_item',system,item,'{}')->>'status'='ok',
        'Duplication failed with configured properties');
    bad_item := (public.manage_store_administration('save_item',system,NULL,item_input ||
        jsonb_build_object('item_rules',jsonb_set(recipe,'{consumable,action_key}','"break"')))#>>'{data,item_id}')::uuid;
    gated_item := (public.manage_store_administration('save_item',system,NULL,item_input ||
        jsonb_build_object('item_rules',jsonb_set(recipe,'{consumable,prerequisites}','[{"kind":"level","minimum":2}]')))#>>'{data,item_id}')::uuid;
    RESET ROLE;
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(hero,player,system,'Hero');
    INSERT INTO public.character_inventory(id,character_id,item_id,quantity) VALUES
        (stack,hero,item,2),(bad_stack,hero,bad_item,1),(old_stack,legacy,item,1),(gated_stack,hero,gated_item,1);
    PERFORM private.activate_character_conditions(hero,'[{"key":"fatigue"}]');

    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',stranger::text,true);
    PERFORM pg_temp.verify(public.consume_character_item(system,hero,stack,receipt)->>'status'='not_found','Foreign inventory was accepted');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.consume_character_item(system,legacy,old_stack,receipt)->>'status'='unavailable',
        'An older sheet consumed incompatible rules');
    PERFORM pg_temp.verify(public.consume_character_item(system,hero,gated_stack,receipt)->>'status'='ineligible',
        'An unmet prerequisite allowed consumption');
    PERFORM pg_temp.verify(public.consume_character_item(system,hero,bad_stack,failure_receipt)->>'status'='formula_error',
        'A failing action did not reject the consumption');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*)=2 AND bool_and(quantity=1) FROM public.character_inventory WHERE id IN (bad_stack,gated_stack))
        AND (SELECT current_value=2 FROM private.character_resources WHERE character_id=hero AND resource_key='energy')
        AND (SELECT active FROM private.character_effect_states WHERE character_id=hero AND effect_key='fatigue')
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id=hero AND effect_key IN ('focus','surge'))
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_ability_grants WHERE character_id=hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions WHERE character_id=hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_consumption_requests WHERE character_id=hero),
        'Action failure left resource, inventory, condition, ability, action or receipt changes');

    SET LOCAL ROLE authenticated;
    first_result := public.consume_character_item(system,hero,stack,receipt);
    PERFORM pg_temp.verify(first_result @> '{"status":"ok","data":{"quantity":1,"recovered":4}}', 'The first consumption failed');
    PERFORM pg_temp.verify(public.consume_character_item(system,hero,stack,receipt)=first_result
        AND public.consume_character_item(system,hero,bad_stack,receipt)->>'status'='conflict', 'Replay or receipt conflict failed');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value=5 FROM private.character_resources WHERE character_id=hero AND resource_key='energy')
        AND (SELECT attributes @> '{"count":1,"hazard":0}' FROM public.characters WHERE id=hero)
        AND (SELECT count(*)=1 FROM private.character_sheet_action_executions WHERE character_id=hero)
        AND (SELECT count(*)=1 FROM private.character_resource_history WHERE character_id=hero AND operation='recover')
        AND (SELECT NOT active FROM private.character_effect_states WHERE character_id=hero AND effect_key='fatigue')
        AND (SELECT count(*)=2 AND bool_and(active AND revision=1) FROM private.character_effect_states
             WHERE character_id=hero AND effect_key IN ('focus','surge'))
        AND (SELECT expires_at>clock_timestamp() FROM private.character_sheet_ability_grants WHERE character_id=hero AND source='consumable'),
        'Consumption effects or replay changed the wrong state');

    SET LOCAL ROLE authenticated;
    first_result := public.consume_character_item(system,hero,stack,last_receipt);
    PERFORM pg_temp.verify(first_result @> '{"status":"ok","data":{"quantity":0,"recovered":1}}'
        AND public.consume_character_item(system,hero,stack,last_receipt)=first_result
        AND public.consume_character_item(system,hero,stack,gen_random_uuid())->>'status'='unavailable',
        'A last-unit replay or empty-stack rejection failed');
    RESET ROLE;
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM public.character_inventory WHERE id=stack),'An empty stack remained');
END;
$$;

ROLLBACK;
SELECT 'Consumable effects, balances, rollback and replay passed' AS verification;
