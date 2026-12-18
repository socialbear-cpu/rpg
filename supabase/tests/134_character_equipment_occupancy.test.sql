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
    buyer UUID := gen_random_uuid();
    system UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    recipient UUID := gen_random_uuid();
    item_ids UUID[] := ARRAY[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
    stacks UUID[] := ARRAY[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
    receipt UUID := gen_random_uuid();
    offer UUID;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","required":false,"show_on_card":false,"default_value":2},
        {"key":"total","label":"Total","type":"number","position":1,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"modifier","key":"strength","reference":"effective"}},
        {"key":"hazard","label":"Limite","type":"number","position":2,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":1},
            "right":{"kind":"binary","operator":"-","left":{"kind":"number","value":6},"right":{"kind":"modifier","key":"strength","reference":"effective"}}}}
      ]}],
      "equipment_slots":[{"key":"left","label":"Mão esquerda"},{"key":"right","label":"Mão direita"},
        {"key":"ring","label":"Anel"},{"key":"belt","label":"Cinto"}],
      "equipment_sets":[{"key":"duelist","label":"Duelista","pieces":2,"modifiers":[{"target_key":"strength","amount":1}]}],
      "actions":[{"key":"strike","label":"Golpe","roll":{"faces":4,"quantity":1,"modifier":0,"attribute_key":"strength"}}],
      "abilities":[{"key":"fighter","label":"Lutador","action_keys":["strike"]}],
      "effects":[{"key":"focus","label":"Foco","modifier":{"target_key":"strength","amount":1}}]
    }';
    result JSONB;
BEGIN
    PERFORM pg_temp.verify(private.valid_equipment_sets(definition), 'Valid set metadata was rejected');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition - 'equipment_sets'), 'Base equipment sheet was rejected');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid sets were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{equipment_sets,0,modifiers,0,target_key}','"missing"')), 'A set accepted an unknown attribute');
    INSERT INTO auth.users(id,email) SELECT uid,uid||'@example.invalid' FROM unnest(ARRAY[owner_id,player,buyer]) uid;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES(system,'occupancy-'||system,'Equipment',owner_id);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES (player,system,'user'),(buyer,system,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(hero,player,system,'Hero'),(recipient,buyer,system,'Buyer');
    INSERT INTO public.items(id,game_system_id,slug,name,item_type)
    SELECT item,system,'item-'||item,(ARRAY['Espada','Anel','Escudo','Cinto'])[position::int],'equipment'
    FROM unnest(item_ids) WITH ORDINALITY AS entry(item,position);
    INSERT INTO private.item_equipment_configuration VALUES
        (item_ids[1],'{"slot_keys":["left","right"],"set_key":"duelist","modifiers":[{"target_key":"strength","amount":1}],"effect_keys":["focus"],"ability_keys":["fighter"]}'),
        (item_ids[2],'{"slot_keys":["ring"],"set_key":"duelist","bound":true}'),
        (item_ids[3],'{"slot_keys":["left"]}'),
        (item_ids[4],'{"slot_keys":["belt"],"modifiers":[{"target_key":"strength","amount":1}]}');
    INSERT INTO public.character_inventory(id,character_id,item_id,quantity)
    SELECT stacks[position], hero, item_ids[position], CASE WHEN position=1 THEN 2 ELSE 1 END FROM generate_series(1,4) position;

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,stacks[1],receipt,true)->>'status'='ok','Multi-slot equip failed');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,stacks[1],receipt,true)->>'status'='ok'
        AND public.change_character_equipment(system,hero,stacks[1],receipt,false)->>'status'='conflict','Receipt replay or conflict failed');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,stacks[3],gen_random_uuid(),true)->>'status'='slot_occupied',
        'A competing item occupied a used slot');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,stacks[2],gen_random_uuid(),true)->>'status'='ok','Set did not equip');
    result := public.get_character_equipment(system,hero);
    PERFORM pg_temp.verify(result#>'{data,active_sets}'='["Duelista"]' AND jsonb_array_length(result#>'{data,equipped}')=2,
        'The active set or occupancy was incorrect');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system,hero)#>'{character,attributes}' @> '{"strength":2,"total":5}',
        'The effect and set did not recalculate without altering the base attribute');
    result := public.execute_character_sheet_action(system,hero,'strike',gen_random_uuid());
    PERFORM pg_temp.verify(result#>>'{data,roll,attribute_modifier}'='5','Equipment abilities or roll modifiers were missing');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,stacks[4],gen_random_uuid(),true)->>'status'='formula_error',
        'The invalid calculation did not roll back the equip');
    PERFORM pg_temp.verify(jsonb_array_length(public.get_character_equipment(system,hero)#>'{data,equipped}')=2,'Failed equipment reserved a slot');

    offer := (public.create_trade_offer(hero,recipient,jsonb_build_array(jsonb_build_object('stack_id',stacks[2],'quantity',1)),'[]')->>'offer_id')::uuid;
    PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
    PERFORM pg_temp.verify(public.respond_to_trade_offer(offer,'accept')->>'status'='invalidated','A bound item was transferred');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    FOR i IN 1..2 LOOP
        offer := (public.create_trade_offer(hero,recipient,jsonb_build_array(jsonb_build_object('stack_id',stacks[1],'quantity',1)),'[]')->>'offer_id')::uuid;
        PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
        PERFORM pg_temp.verify(public.respond_to_trade_offer(offer,'accept')->>'status'='accepted','Item transfer failed');
        PERFORM set_config('request.jwt.claim.sub',player::text,true);
        PERFORM pg_temp.verify((public.get_character_sheet_record(system,hero)#>>'{character,attributes,total}')::integer =
            CASE i WHEN 1 THEN 5 ELSE 2 END,'Partial or complete transfer handled equipment bonuses incorrectly');
    END LOOP;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system,hero,'strike',gen_random_uuid())->>'status'='forbidden',
        'A transferred item still granted its action');
    RESET ROLE;
    UPDATE public.items SET item_type='misc' WHERE id=item_ids[2];
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.get_character_equipment(system,hero)#>'{data,candidates}' @>
        '[{"item_name":"Anel"}]', 'Catalog reclassification hid a worn item');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,stacks[2],gen_random_uuid(),false)->>'status'='ok'
        AND public.change_character_equipment(system,hero,stacks[2],gen_random_uuid(),false)->>'status'='ok','Unequip was not retryable');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*)=0 FROM private.character_equipped_slots WHERE character_id IN (hero,recipient))
        AND (SELECT quantity=2 FROM public.character_inventory WHERE character_id=recipient AND item_id=item_ids[1]),
        'Final occupancy or inventory quantities were wrong');
END;
$$;

ROLLBACK;
SELECT 'Equipment slots, bonuses, rollback, binding and transfer passed' AS verification;
