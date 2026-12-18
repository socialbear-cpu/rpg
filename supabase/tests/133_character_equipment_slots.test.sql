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
    other_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    other_system UUID := gen_random_uuid();
    weapon_category UUID := gen_random_uuid();
    armor_category UUID := gen_random_uuid();
    foreign_category UUID := gen_random_uuid();
    hero UUID;
    legacy UUID;
    item_id UUID;
    plain_item UUID := gen_random_uuid();
    copied UUID;
    item JSONB;
    result JSONB;
    revision BIGINT;
    config JSONB := '{"slot_keys":["main_hand","off_hand"],"prerequisites":[{"kind":"attribute","field_key":"strength","minimum":5}]}';
    base JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":false,"show_on_card":false,
          "access":{"read":"player","write":"player"}}
      ]}]
    }';
    definition JSONB;
BEGIN
    definition := base || jsonb_build_object('equipment_slots',jsonb_build_array(
        jsonb_build_object('key','main_hand','label','Mão principal','category_ids',jsonb_build_array(weapon_category)),
        jsonb_build_object('key','off_hand','label','Mão secundária')
    ));
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid slots failed');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition, '{equipment_slots,1,key}', '"main_hand"')),
        'Duplicate slot keys were accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition, '{equipment_slots,0,category_ids}', '[null]')),
        'Invalid category was accepted');
    PERFORM pg_temp.verify(private.equipment_configuration_status(definition,weapon_category,config) = 'eligible'
        AND private.equipment_configuration_status(definition,armor_category,config) = 'category_mismatch'
        AND private.equipment_configuration_status(definition,weapon_category,
            jsonb_set(config,'{slot_keys}','["main_hand","main_hand"]')) = 'slot_unavailable',
        'Slot scope, category or duplicate keys were accepted incorrectly');

    INSERT INTO auth.users(id,email) SELECT id,id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id,other_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
        (system_id,'equipment-' || system_id,'Equipment',owner_id), (other_system,'equipment-' || other_system,'Other',owner_id);
    INSERT INTO private.store_taxonomy(id,game_system_id,kind,name) VALUES
        (weapon_category,system_id,'category','Armas'), (armor_category,system_id,'category','Armaduras'),
        (foreign_category,other_system,'category','Armas externas');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,base);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    legacy := (public.create_sheet_character(system_id,'Legacy','{"strength":8}')#>>'{character,id}')::uuid;
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,jsonb_build_object(
        'expected_revision',1,'definition',jsonb_set(definition,'{equipment_slots,0,category_ids}',jsonb_build_array(foreign_category))))
        ->>'status' = 'invalid_input', 'A foreign category was accepted by the editorial API');
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save slot draft');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Could not publish slots');

    item := jsonb_build_object('name','Espadão','description',NULL,'item_type','equipment','image_url',NULL,'image_path',NULL,
        'category_id',weapon_category,'rarity_id',NULL,'expected_revision',1,'equipment',config);
    PERFORM pg_temp.verify(public.manage_store_administration('save_item',system_id,NULL,
        jsonb_set(item,'{equipment,prerequisites,0,field_key}','"missing"'))->>'status' = 'invalid_input',
        'An unknown prerequisite was accepted in the published system');
    PERFORM pg_temp.verify(public.manage_store_administration('save_item',system_id,NULL,
        jsonb_set(item,'{category_id}',to_jsonb(armor_category)))->>'status' = 'invalid_input', 'Wrong category was accepted');
    result := public.manage_store_administration('save_item',system_id,NULL,item);
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Could not configure a catalog item');
    item_id := (result#>>'{data,item_id}')::uuid;
    PERFORM pg_temp.verify(public.manage_store_administration('item',system_id,item_id,'{}')#>'{data,equipment}' = config,
        'Catalog dropped the equipment configuration');
    PERFORM pg_temp.verify(public.manage_store_administration('save_item',system_id,item_id,item - 'equipment')->>'status' = 'ok'
        AND public.manage_store_administration('item',system_id,item_id,'{}')#>'{data,equipment}' = config,
        'A legacy catalog client removed configuration it did not send');
    copied := (public.manage_store_administration('duplicate_item',system_id,item_id,'{}')#>>'{data,item_id}')::uuid;
    PERFORM pg_temp.verify(public.manage_store_administration('item',system_id,copied,'{}')#>'{data,equipment}' = config,
        'Catalog duplicate lost the slot configuration');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    hero := (public.create_sheet_character(system_id,'Hero','{"strength":3}')#>>'{character,id}')::uuid;
    RESET ROLE;
    INSERT INTO public.items(id,game_system_id,slug,name,item_type,rules_data)
    VALUES (plain_item,system_id,'plain-' || plain_item,'Equipamento antigo','equipment','{"custom":true}');
    INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES
        (hero,item_id,1),(hero,plain_item,1),(legacy,item_id,1);
    SET LOCAL ROLE authenticated;
    result := public.get_character_equipment(system_id,hero);
    PERFORM pg_temp.verify(result#>'{data,candidates}' @> '[{"item_name":"Espadão","slot_keys":["main_hand","off_hand"],"eligibility":"prerequisite_unmet"},
        {"item_name":"Equipamento antigo","eligibility":"not_configured"}]', 'New character did not receive correct eligibility');
    PERFORM pg_temp.verify(public.get_character_equipment(system_id,legacy)#>'{data,candidates}' @>
        '[{"item_name":"Espadão","eligibility":"slot_unavailable"}]', 'A legacy character inherited newly published slots');
    revision := (public.get_character_sheet_record(system_id,hero)#>>'{character,sheet_revision}')::bigint;
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'strength','5',revision)->>'status' = 'ok',
        'Could not update the equipment prerequisite');
    PERFORM pg_temp.verify(public.get_character_equipment(system_id,hero)#>'{data,candidates}' @>
        '[{"item_name":"Espadão","eligibility":"eligible"}]', 'Compatible multi-slot item was not eligible');
    PERFORM pg_temp.verify(public.get_character_equipment(other_system,hero)->>'status' <> 'ok',
        'Equipment crossed system boundaries');
    PERFORM set_config('request.jwt.claim.sub',other_id::text,true);
    PERFORM pg_temp.verify(public.get_character_equipment(system_id,hero)->>'status' <> 'ok',
        'Another player could inspect the equipment');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT stock.quantity=1 FROM public.character_inventory stock WHERE stock.character_id=hero AND stock.item_id=plain_item)
        AND (SELECT rules_data='{"custom":true}' FROM public.items WHERE id=plain_item),
        'Compatibility queries changed inventory or existing metadata');
END;
$$;

ROLLBACK;
SELECT 'Published equipment slots, multi-slot eligibility, scope and legacy inventory passed' AS verification;
