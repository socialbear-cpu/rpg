BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN, message TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%', message; END IF;
END;
$$;

CREATE FUNCTION pg_temp.expect_disabled(command TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    EXECUTE command;
    RAISE EXCEPTION 'Disabled operation ran';
EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'SYSTEM_MODULE_DISABLED' THEN RAISE; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    room_id UUID := gen_random_uuid();
    hero UUID;
    flags JSONB;
    result JSONB;
    encounter JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Testemunha","position":0,"components":[
        {"key":"resolve","label":"Convicção","type":"number","default_value":2,"position":0,"width":"full","required":true,
          "show_on_card":false,"access":{"read":"player","write":"evolution"}}
      ]}],
      "milestones":[
        {"key":"agreement","label":"Pacto do cais","choices":[{"key":"trust","label":"Confiança","attributes":{"resolve":1}}]},
        {"key":"rank","label":"Patente","level":2,"choices":[{"key":"ranked","label":"Patrulheira"}]},
        {"key":"signal","label":"Sino recuperado","after":{"milestone_key":"agreement","choice_key":"trust"},
          "choices":[{"key":"return","label":"Devolver ao cais"}]}
      ]}';
BEGIN
    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES(system_id,'narrative-'||system_id,'Os Sinos do Cais',owner_id,ARRAY['text','voice']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player_id,system_id,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system_id,definition);
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES(room_id,system_id,owner_id,'Cais');
    INSERT INTO public.voice_tables(chat_id,phase) VALUES(room_id,'playing');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES(room_id,'owner',true,true,true),(room_id,'user',true,true,true);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    hero := (public.create_sheet_character(system_id,'Vigia','{}')#>>'{character,id}')::UUID;
    PERFORM pg_temp.expect(hero IS NOT NULL,'Narrative creation failed');
    PERFORM pg_temp.expect(public.room_operation('join',room_id,hero,'{}')->>'status'='ok','Narrative player joins');
    PERFORM pg_temp.expect(public.character_progression_events(system_id,hero,'claim',
        '{"milestone_key":"agreement","choice_key":"trust"}')#>>'{data,status}'='pending','Narrative claim needs owner review');

    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    flags := public.manage_system_modules('read',system_id,'{}')#>'{data,modules}';
    result := public.manage_system_modules('save',system_id,jsonb_build_object('expected_revision',1,'modules',
        flags||'{"experience":false,"economy":false,"inventory":false,"store":false,"trading":false,
            "daily_rewards":false,"resources":false,"abilities":false,"effects":false,"npcs":false}'));
    PERFORM pg_temp.expect(result->>'status'='ok','Pending narrative claim blocked disabling XP: '||result::text);
    PERFORM pg_temp.expect(public.character_progression_events(system_id,NULL,'queue','{}')#>'{data,entries}'
        @> '[{"milestone_key":"agreement","choice_label":"Confiança"}]','Review queue was hidden with XP off');
    result := public.character_progression_events(system_id,hero,'review','{"milestone_key":"agreement","decision":"granted"}');
    PERFORM pg_temp.expect(result#>>'{data,status}'='granted' AND result=
        public.character_progression_events(system_id,hero,'review','{"milestone_key":"agreement","decision":"granted"}'),
        'Narrative approval or replay failed');
    PERFORM pg_temp.expect_disabled(format('SELECT public.character_progression_events(%L,%L,%L,%L)',
        system_id,hero,'credit','{}'));

    result := public.manage_room_encounter(system_id,room_id,'start','{"title":"Ronda do cais"}');
    PERFORM pg_temp.expect(result#>'{data,encounter,combat}' @> '{"mode":"free","round":0,"turn":0}', 'Manual encounter needs no turn');
    encounter := jsonb_build_object('encounter_id',result#>>'{data,encounter,id}');
    PERFORM pg_temp.expect(public.manage_room_encounter(system_id,room_id,'add_participant',
        encounter||jsonb_build_object('expected_revision',1,'character_id',hero))->>'status'='ok','Narrative participant missing');
    PERFORM pg_temp.expect(public.manage_room_encounter(system_id,room_id,'end',
        encounter||'{"expected_revision":2}')#>>'{data,encounter,status}'='ended','Narrative scene did not close');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.expect(public.character_progression_events(system_id,hero,'status','{}')#>'{data,entries}'
        = '[{"key":"agreement","status":"granted","choice_key":"trust"},{"key":"signal","status":"available"}]',
        'XP milestone leaked into narrative progression');
    PERFORM pg_temp.expect(public.character_progression_events(system_id,hero,'claim',
        '{"milestone_key":"signal","choice_key":"return"}')#>>'{data,status}'='pending',
        'A new narrative claim could not be made with XP disabled');
    PERFORM pg_temp.expect_disabled(format('SELECT public.character_progression_events(%L,%L,%L,%L)',
        system_id,hero,'claim','{"milestone_key":"rank","choice_key":"ranked"}'));
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT attributes->>'resolve'='3' FROM public.characters WHERE id=hero)
        AND NOT EXISTS(SELECT FROM public.character_xp_ledger WHERE character_id=hero)
        AND NOT EXISTS(SELECT FROM public.character_wallets WHERE character_id=hero AND balance<>0),
        'Narrative replay changed rewards or created XP/economy history');
    PERFORM set_config('request.jwt.claim.sub','',true);
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    source_id UUID := gen_random_uuid();
    request_id UUID := gen_random_uuid();
    hero UUID;
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Cartógrafa","position":0,"components":[
        {"key":"resonance","label":"Ressonância","type":"number","default_value":2,"position":0,"width":"full","required":true,"show_on_card":false},
        {"key":"spectrum","label":"Espectro","type":"number","position":1,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"modifier","reference":"effective","key":"resonance"}}
      ]}],
      "resources":[{"key":"flux","label":"Fluxo","minimum":0,"initial":5,"maximum":8,"edit_mode":"player","spend_amount":3},
                   {"key":"anchor","label":"Âncora","minimum":0,"initial":4,"maximum":6,"edit_mode":"player"}],
      "effects":[{"key":"echo","label":"Eco","modifier":{"target_key":"resonance","amount":3},
        "activate_on":{"event":"resource_threshold","resource_key":"flux","direction":"at_or_below","threshold":2}}],
      "actions":[{"key":"map","label":"Mapear ecos","resource_key":"flux",
        "roll":{"faces":12,"quantity":2,"modifier":1,"attribute_key":"resonance","difficulty":1,
          "keep":{"mode":"lowest","count":1}}}],
      "milestones":[{"key":"cartography","label":"Cartografia impossível","level":3,
        "choices":[{"key":"attune","label":"Afinar a âncora","resources":{"anchor":2}}]}]
    }';
BEGIN
    PERFORM pg_temp.expect(private.is_valid_character_sheet_definition(definition),'Authored definition invalid');
    PERFORM pg_temp.expect(private.is_valid_progression('{"mode":"custom","thresholds":[0,11,37],"extrapolate":false}'),
        'Authored progression validator rejects the curve');
    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES(system_id,'authored-'||system_id,'Cartografia dos Ecos',owner_id);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player_id,system_id,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system_id,definition);
    INSERT INTO public.game_system_xp_sources(id,game_system_id,name,source_type,award_amount,is_enabled)
    VALUES(source_id,system_id,'Marés registradas','custom',37,true);
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    result := public.system_progression('publish',system_id,'{"rule":{"mode":"custom",
        "thresholds":[0,11,37],"extrapolate":false},"expected_revision":1,"application":"new_characters"}');
    PERFORM pg_temp.expect(result->>'status'='ok','Authored progression rule was not published: '||result::text);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    hero := (public.create_sheet_character(system_id,'Nara','{}')#>>'{character,id}')::UUID;
    result := public.execute_character_sheet_action(system_id,hero,'map',request_id);
    PERFORM pg_temp.expect(result#>'{data,roll}' @> '{"faces":12,"quantity":2,"attribute_modifier":2,"outcome":"success"}'
        AND (result#>>'{data,roll,total}')::int =
            (SELECT min(value::int)+3 FROM jsonb_array_elements(result#>'{data,roll,rolls}'))
        AND (SELECT bool_and(value::int BETWEEN 1 AND 12) FROM jsonb_array_elements(result#>'{data,roll,rolls}'))
        AND public.execute_character_sheet_action(system_id,hero,'map',request_id)=result,
        'Authored dice, outcome or replay was invalid: '||result::text);
    PERFORM pg_temp.expect(public.get_character_sheet_record(system_id,hero)#>'{character,attributes}' @> '{"spectrum":5}',
        'The flux threshold did not recalculate the sheet');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.expect(public.character_progression_events(system_id,hero,'credit',
        jsonb_build_object('request_id',gen_random_uuid(),'source_id',source_id))#>>'{data,amount}'='37','Authored points were not credited');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.expect(public.get_character_xp_summary(hero) @> '{"level":3,"total_xp":37,"xp_to_next_level":0}'
        AND public.character_progression_events(system_id,hero,'claim','{"milestone_key":"cartography","choice_key":"attune"}')
        #>>'{data,status}'='granted','Custom curve did not unlock the configured grant');
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT current_value=2 FROM private.character_resources WHERE character_id=hero AND resource_key='flux')
        AND (SELECT current_value=6 FROM private.character_resources WHERE character_id=hero AND resource_key='anchor')
        AND (SELECT count(*)=1 FROM private.character_resource_history WHERE character_id=hero AND operation='spend'),
        'Authored resources were mixed or charged twice');
    PERFORM set_config('request.jwt.claim.sub','',true);
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    room_id UUID := gen_random_uuid();
    staff_id UUID := gen_random_uuid();
    xp_source UUID := gen_random_uuid();
    action_request UUID := gen_random_uuid();
    hero UUID;
    guide UUID;
    stack_id UUID;
    mission_id UUID;
    mission_run UUID;
    result JSONB;
    encounter JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Batedora","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","default_value":2,"position":0,"width":"full","required":true,"show_on_card":false},
        {"key":"training","label":"Proficiência","type":"single_select","presentation":"select","selection_mode":"multiple","position":1,"width":"full",
          "required":false,"show_on_card":false,"options":[{"value":"survey","label":"Topografia"}]},
        {"key":"impact","label":"Impacto","type":"number","position":2,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"modifier","reference":"effective","key":"strength"}}
      ]}],
      "resources":[{"key":"energy","label":"Fôlego","minimum":0,"initial":3,"maximum":8,"edit_mode":"player","spend_amount":3,
        "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}}],
      "equipment_slots":[{"key":"hand","label":"Mão"}],
      "effects":[{"key":"stance","label":"Postura","modifier":{"target_key":"strength","amount":2},
        "activate_on":{"event":"equipment_changed","operation":"equip","slot_key":"hand"}},
        {"key":"marked","label":"Sinalizado"}],
      "actions":[{"key":"signal","label":"Sinalizar","resource_key":"energy","requires_target":true,
        "roll":{"faces":20,"quantity":1,"modifier":0,"attribute_key":"strength","difficulty":1,
          "outcome_effects":{"success":"marked"}}}],
      "abilities":[{"key":"scout","label":"Batedora","action_keys":["signal"]}],
      "creation":{"budgets":[{"key":"body","label":"Corpo","points":1,
        "fields":[{"field_key":"strength","minimum":2,"maximum":4,"costs":[1,2]}]}],
        "groups":[{"field_key":"training","minimum":1,"maximum":1,"options":[{"value":"survey",
          "grants":{"ability_keys":["scout"]}}]}],
        "templates":[{"key":"scout","label":"Batedora","values":{"strength":3,"training":["survey"]},"grants":{}}]}
    }';
BEGIN
    definition := jsonb_set(definition,'{creation,templates,0,grants}',jsonb_build_object('items',
        jsonb_build_array(jsonb_build_object('item_id',staff_id,'quantity',1))));
    PERFORM pg_temp.expect(private.is_valid_character_sheet_definition(definition),'Traditional definition invalid');
    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES(system_id,'traditional-'||system_id,'Vigias da Passagem',owner_id,ARRAY['text','voice']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player_id,system_id,'user');
    INSERT INTO public.items(id,game_system_id,slug,name,item_type) VALUES(staff_id,system_id,'staff','Bastão','equipment');
    INSERT INTO public.game_system_xp_sources(id,game_system_id,name,source_type,award_amount,is_enabled)
    VALUES(xp_source,system_id,'Travessia concluída','custom',100,true);
    INSERT INTO private.item_equipment_configuration VALUES(staff_id,
        '{"slot_keys":["hand"],"prerequisites":[{"kind":"attribute","field_key":"strength","minimum":3}]}');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system_id,definition);
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES(room_id,system_id,owner_id,'Passagem');
    INSERT INTO public.voice_tables(chat_id,phase) VALUES(room_id,'playing');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES(room_id,'owner',true,true,true),(room_id,'user',true,true,true);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    guide := (public.create_sheet_character(system_id,'Guia','{}','scout')#>>'{character,id}')::UUID;
    PERFORM pg_temp.expect(public.room_operation('join',room_id,guide,'{}')->>'status'='ok','Guide joins');
    result := public.save_system_mission(system_id,'{"id":null,"expected_revision":0,"title":"Sinal da passagem",
        "description":"","kind":"main","participation":"individual","visibility":"members","active":true,
        "deadline":null,"image_url":null,"location_id":null,"npc_id":null,"minimum_level":null,"dependencies":[],
        "objectives":[{"title":"Sinalizar o guia","source":"action","key":"signal","required":1,"targeted":true}]}');
    mission_id := (result->>'id')::UUID;
    PERFORM pg_temp.expect(public.configure_mission_rewards(system_id,mission_id,
        jsonb_build_object('completion_mode','automatic','expected_revision',1,'plan',jsonb_build_object(
            'item_id',NULL,'quantity',0,'currency_amount',2,'xp_source_id',xp_source,'ability_key',NULL)))
        ->>'status'='ok','Traditional mission reward plan failed');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    BEGIN
        PERFORM public.create_sheet_character(system_id,'Excesso','{"strength":4}','scout');
        RAISE EXCEPTION 'Traditional creation exceeded its budget';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    hero := (public.create_sheet_character(system_id,'Lira','{}','scout')#>>'{character,id}')::UUID;
    RESET ROLE;
    SELECT id INTO STRICT stack_id FROM public.character_inventory WHERE character_id=hero AND item_id=staff_id;
    PERFORM pg_temp.expect((SELECT current_value=3 AND maximum=3 FROM private.character_resources
        WHERE character_id=hero AND resource_key='energy'), 'Creation did not set the initial computed capacity');
    SET LOCAL ROLE authenticated;
    result := public.change_character_equipment(system_id,hero,stack_id,gen_random_uuid(),true);
    PERFORM pg_temp.expect(result->>'status'='ok','Traditional equip failed: '||result::text);
    result := public.get_character_sheet_record(system_id,hero)#>'{character,attributes}';
    PERFORM pg_temp.expect(result @> '{"impact":5,"training":["survey"]}',
        'Creation training or equipped modifier did not reach the sheet: '||COALESCE(result::text,'missing sheet'));
    PERFORM pg_temp.expect(public.room_operation('join',room_id,hero,'{}')->>'status'='ok','Scout joins');
    mission_run := (public.transition_system_mission(system_id,'accept',mission_id,hero)->>'run_id')::UUID;
    PERFORM pg_temp.expect(mission_run IS NOT NULL,'Scout could not accept the mission');

    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    result := public.manage_room_encounter(system_id,room_id,'start','{"title":"Travessia"}');
    encounter := jsonb_build_object('encounter_id',result#>>'{data,encounter,id}');
    PERFORM pg_temp.expect(public.manage_room_encounter(system_id,room_id,'configure_combat',encounter||
        '{"expected_revision":1,"mode":"turns","initiative":"none"}')->>'status'='ok','Traditional turns not configured');
    PERFORM pg_temp.expect(public.manage_room_encounter(system_id,room_id,'add_participant',encounter||
        jsonb_build_object('expected_revision',2,'character_id',hero))->>'status'='ok','Scout could not enter combat');
    PERFORM pg_temp.expect(public.manage_room_encounter(system_id,room_id,'add_participant',encounter||
        jsonb_build_object('expected_revision',3,'character_id',guide))->>'status'='ok','Guide could not enter combat');
    PERFORM pg_temp.expect(public.manage_room_encounter(system_id,room_id,'advance_combat',encounter||
        jsonb_build_object('expected_revision',4,'request_id',gen_random_uuid()))#>>'{data,encounter,combat,active_character_id}'
        =hero::text,'Scout did not start the first turn');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    result := public.execute_character_sheet_action(system_id,hero,'signal',action_request,room_id,guide);
    PERFORM pg_temp.expect(result#>'{data,roll}' @> '{"faces":20,"attribute_modifier":5,"outcome":"success","applied_effect_key":"marked"}'
        AND public.execute_character_sheet_action(system_id,hero,'signal',action_request,room_id,guide)=result,
        'Targeted ability outcome or replay failed: '||result::text);
    SET CONSTRAINTS private.mission_action_credit IMMEDIATE;
    PERFORM pg_temp.expect(public.read_system_missions(system_id,hero)->'runs' @>
        jsonb_build_array(jsonb_build_object('id',mission_run,'state','completed','reward_blocked',false)),
        'Targeted action did not complete and pay the mission');
    PERFORM pg_temp.expect(public.get_character_xp_summary(hero) @> '{"level":2,"total_xp":100}',
        'Mission rewards did not advance the traditional level');
    RESET ROLE;
    SELECT to_jsonb(balance) INTO result FROM private.character_resources balance
    WHERE character_id=hero AND resource_key='energy';
    PERFORM pg_temp.expect(result @> '{"current_value":0,"maximum":5}',
        'Equipped capacity or turn debit was inconsistent: '||COALESCE(result::text,'missing resource'));
    PERFORM pg_temp.expect((SELECT count(*)=1 FROM private.character_sheet_ability_grants WHERE character_id=hero AND source='creation'),
        'Missing traditional creation ability grant');
    PERFORM pg_temp.expect((SELECT count(*)=1 FROM private.character_equipment_requests WHERE character_id=hero),
        'Missing traditional equipment receipt');
    PERFORM pg_temp.expect((SELECT count(*)=1 FROM private.character_sheet_action_executions
        WHERE character_id=hero AND request_id=action_request), 'Missing traditional action receipt');
    PERFORM pg_temp.expect((SELECT count(*)=1 FROM private.mission_reward_grants WHERE run_id=mission_run)
        AND (SELECT balance=2 FROM public.character_wallets WHERE character_id=hero), 'Traditional reward was not paid exactly once');
END;
$$;

ROLLBACK;
