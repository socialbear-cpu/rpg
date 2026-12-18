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
    sword UUID := gen_random_uuid();
    ring UUID := gen_random_uuid();
    belt UUID := gen_random_uuid();
    sword_stack UUID := gen_random_uuid();
    ring_stack UUID := gen_random_uuid();
    belt_stack UUID := gen_random_uuid();
    equip_receipt UUID := gen_random_uuid();
    unequip_receipt UUID := gen_random_uuid();
    failed_receipt UUID := gen_random_uuid();
    offer UUID;
    deadline TIMESTAMPTZ;
    invalid JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","required":false,"show_on_card":false,"default_value":2},
        {"key":"total","label":"Total","type":"number","position":1,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"modifier","key":"strength","reference":"effective"}},
        {"key":"hazard","label":"Limite","type":"number","position":2,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":1},
            "right":{"kind":"binary","operator":"-","left":{"kind":"number","value":6},"right":{"kind":"modifier","key":"strength","reference":"effective"}}}}
      ]}],
      "equipment_slots":[{"key":"left","label":"Esquerda"},{"key":"right","label":"Direita"},{"key":"ring","label":"Anel"},{"key":"belt","label":"Cinto"}],
      "effects":[
        {"key":"focus","label":"Foco","duration_minutes":20,"modifier":{"target_key":"strength","amount":1},
          "activate_on":{"event":"equipment_changed","operation":"equip","slot_key":"left"}},
        {"key":"ready","label":"Pronto","activate_on":{"event":"equipment_changed","operation":"equip"}},
        {"key":"released","label":"Livre","activate_on":{"event":"equipment_changed","operation":"unequip","slot_key":"right"}},
        {"key":"hazardous","label":"Perigoso","modifier":{"target_key":"strength","amount":3},
          "activate_on":{"event":"equipment_changed","operation":"equip","slot_key":"ring"}},
        {"key":"unbound","label":"Irrestrito","modifier":{"target_key":"strength","amount":3},
          "activate_on":{"event":"equipment_changed","operation":"unequip","slot_key":"belt"}}
      ]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Equipment trigger definition was rejected');
    FOR invalid IN SELECT value FROM jsonb_array_elements('[
        {"event":"equipment_changed","operation":"swap"},
        {"event":"equipment_changed","operation":null},
        {"event":"equipment_changed","operation":"equip","slot_key":"missing"},
        {"event":"equipment_changed","operation":"equip","slot_key":null},
        {"event":"equipment_changed","operation":"equip","other":true}
    ]') LOOP
        PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(
            jsonb_set(definition,'{effects,0,activate_on}',invalid)), 'An invalid equipment trigger was accepted');
    END LOOP;
    INSERT INTO auth.users(id,email) SELECT uid,uid||'@example.invalid' FROM unnest(ARRAY[owner_id,player,buyer]) uid;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES(system,'triggers-'||system,'Equipment triggers',owner_id);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES (player,system,'user'),(buyer,system,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(hero,player,system,'Hero'),(recipient,buyer,system,'Buyer');
    INSERT INTO public.items(id,game_system_id,slug,name,item_type) VALUES
        (sword,system,'sword','Espada','equipment'),(ring,system,'ring','Anel','equipment'),(belt,system,'belt','Cinto','equipment');
    INSERT INTO private.item_equipment_configuration VALUES
        (sword,'{"slot_keys":["left","right"]}'),(ring,'{"slot_keys":["ring"]}'),(belt,'{"slot_keys":["belt"]}');
    INSERT INTO public.character_inventory(id,character_id,item_id,quantity) VALUES
        (sword_stack,hero,sword,2),(ring_stack,hero,ring,1),(belt_stack,hero,belt,1);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,sword_stack,equip_receipt,true)->>'status'='ok',
        'Equipping a multi-slot item failed');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system,hero)#>'{character,attributes}' @> '{"strength":2,"total":3}',
        'The condition did not affect the sheet in the equipment transaction');
    RESET ROLE;
    SELECT expires_at INTO deadline FROM private.character_effect_states WHERE character_id=hero AND effect_key='focus';
    PERFORM pg_temp.verify(deadline > clock_timestamp() AND
        (SELECT array_agg(effect_key ORDER BY effect_key)=ARRAY['focus','ready'] AND bool_and(active AND revision=1)
            FROM private.character_effect_states WHERE character_id=hero), 'Equip fired the wrong conditions');
    UPDATE private.character_effect_states SET active=false WHERE character_id=hero AND effect_key='ready';

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,sword_stack,equip_receipt,true)->>'status'='ok'
        AND public.change_character_equipment(system,hero,sword_stack,gen_random_uuid(),true)->>'status'='ok',
        'Equip replay or same-state mutation failed');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,ring_stack,failed_receipt,true)->>'status'='formula_error',
        'An equipment condition with an invalid formula did not roll back');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT active AND revision=1 AND expires_at=deadline FROM private.character_effect_states
        WHERE character_id=hero AND effect_key='focus') AND
        (SELECT NOT active AND revision=1 FROM private.character_effect_states WHERE character_id=hero AND effect_key='ready') AND
        NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id=hero AND effect_key='hazardous') AND
        NOT EXISTS (SELECT 1 FROM private.character_equipped_items WHERE stack_id=ring_stack) AND
        NOT EXISTS (SELECT 1 FROM private.character_equipment_requests WHERE character_id=hero AND request_id=failed_receipt),
        'Replay emitted an event or rollback left a condition, occupancy or receipt');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,belt_stack,gen_random_uuid(),true)->>'status'='ok',
        'Equipping the belt for rollback coverage failed');
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,belt_stack,failed_receipt,false)->>'status'='formula_error',
        'A failing unequip condition was accepted');
    offer := (public.create_trade_offer(hero,recipient,
        jsonb_build_array(jsonb_build_object('stack_id',belt_stack,'quantity',1)),'[]')->>'offer_id')::uuid;
    PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
    BEGIN
        PERFORM public.respond_to_trade_offer(offer,'accept');
        RAISE EXCEPTION 'A trade with a failing unequip condition was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN
        PERFORM pg_temp.verify(SQLERRM='Division by zero', 'Trade failed before recalculating the equipment condition');
    END;
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT status='pending' FROM public.trade_offers WHERE id=offer) AND
        (SELECT quantity=1 AND character_id=hero FROM public.character_inventory WHERE id=belt_stack) AND
        EXISTS (SELECT 1 FROM private.character_equipped_items WHERE stack_id=belt_stack) AND
        NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id=hero AND effect_key='unbound') AND
        NOT EXISTS (SELECT 1 FROM private.character_equipment_requests WHERE character_id=hero AND request_id=failed_receipt),
        'Unequip rollback left a condition, changed occupation, transfer or receipt');

    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,sword_stack,unequip_receipt,false)->>'status'='ok',
        'Manual unequip failed');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT active AND revision=1 FROM private.character_effect_states
        WHERE character_id=hero AND effect_key='released'), 'Unequip missed the second occupied slot');
    UPDATE private.character_effect_states SET active=false WHERE character_id=hero AND effect_key='released';

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,sword_stack,unequip_receipt,false)->>'status'='ok'
        AND public.change_character_equipment(system,hero,sword_stack,gen_random_uuid(),false)->>'status'='ok',
        'Unequip replay or same-state mutation failed');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT NOT active AND revision=1 FROM private.character_effect_states
        WHERE character_id=hero AND effect_key='released'), 'Unequip replay emitted another event');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.change_character_equipment(system,hero,sword_stack,gen_random_uuid(),true)->>'status'='ok',
        'Re-equipping for trade failed');
    FOR i IN 1..2 LOOP
        offer := (public.create_trade_offer(hero,recipient,
            jsonb_build_array(jsonb_build_object('stack_id',sword_stack,'quantity',1)),'[]')->>'offer_id')::uuid;
        PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
        PERFORM pg_temp.verify(public.respond_to_trade_offer(offer,'accept')->>'status'='accepted','Trade failed');
        PERFORM pg_temp.verify(public.respond_to_trade_offer(offer,'accept')->>'status'='not_pending','Trade replay was accepted');
        RESET ROLE;
        PERFORM pg_temp.verify((SELECT active=(i=2) AND revision=i FROM private.character_effect_states
            WHERE character_id=hero AND effect_key='released') AND
            (EXISTS (SELECT 1 FROM private.character_equipped_items WHERE stack_id=sword_stack))=(i=1),
            'Partial or full trade emitted the wrong transition');
        PERFORM set_config('request.jwt.claim.sub',player::text,true);
        SET LOCAL ROLE authenticated;
    END LOOP;
    RESET ROLE;
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id=recipient),
        'The receiving character triggered an equipment condition');
END;
$$;

ROLLBACK;
SELECT 'Equipment condition triggers, rollback and replay passed' AS verification;
