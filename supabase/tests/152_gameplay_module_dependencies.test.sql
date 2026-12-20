BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Gameplay modules: %',label; END IF;
END;
$$;

CREATE FUNCTION pg_temp.blocked(p_sql TEXT) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
BEGIN
    EXECUTE p_sql;
    RETURN false;
EXCEPTION WHEN raise_exception THEN RETURN SQLERRM='SYSTEM_MODULE_DISABLED';
END;
$$;

CREATE FUNCTION pg_temp.modules(action TEXT,system_id UUID,flags JSONB,revision INTEGER) RETURNS JSONB
LANGUAGE sql AS $$
    SELECT public.manage_system_modules(action,system_id,jsonb_build_object('modules',flags,'expected_revision',revision));
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    world UUID := gen_random_uuid();
    rule_world UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    learner UUID := gen_random_uuid();
    room UUID := gen_random_uuid();
    poll UUID := gen_random_uuid();
    event_id UUID := gen_random_uuid();
    npc UUID;
    encounter UUID;
    attempt UUID;
    mission UUID;
    flags JSONB;
    target JSONB;
    result JSONB;
    base JSONB := '{"version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":false,"show_on_card":false}]}],
        "actions":[{"key":"signal","label":"Sinal"}],"rule_events":[{"key":"signal","label":"Sinal"}]}';
    rich JSONB;
    draft JSONB;
BEGIN
    INSERT INTO auth.users(id,email) VALUES(owner_id,owner_id||'@example.invalid'),(player_id,player_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
        (world,'modules-'||world,'Campaign',owner_id,ARRAY['text']),
        (rule_world,'modules-'||rule_world,'Authored rules',owner_id,ARRAY['text']);
    INSERT INTO public.game_system_memberships(game_system_id,user_id,role) VALUES(world,player_id,'user');
    rich := base||'{"resources":[{"key":"stamina","label":"Vigor","minimum":0,"initial":4,"maximum":4,"edit_mode":"player"}],
        "abilities":[{"key":"scout","label":"Batedor","action_keys":["signal"]}],
        "effects":[{"key":"focus","label":"Foco","combat_duration":{"unit":"round","count":2},"modifier":{"target_key":"strength","amount":1}}]}';
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(world,base),(rule_world,rich);
    INSERT INTO public.characters(id,game_system_id,user_id,character_name) VALUES
        (hero,world,player_id,'Guia'),(learner,rule_world,owner_id,'Batedora');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES(room,world,owner_id,'Acampamento');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write) VALUES
        (room,'owner',true,true,true),(room,'user',true,true,true)
    ON CONFLICT (chat_id,role) DO UPDATE SET can_view=true,can_enter=true,can_write=true;
    INSERT INTO private.community_polls(id,game_system_id,title,options,state,opened_at)
    VALUES(poll,world,'Escolha','["Norte","Sul"]','open',clock_timestamp());
    INSERT INTO private.character_milestone_choices(character_id,milestone_key,choice_key,status)
    VALUES(hero,'training','path','pending');
    INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,status,location_id,registration_enabled,capacity)
    VALUES(event_id,world,'Sessão',now()+interval '1 day',now()+interval '2 days','scheduled',room,true,5);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    flags := public.manage_system_modules('read',world,'{}')#>'{data,modules}';
    PERFORM pg_temp.expect(flags @> '{"resources":true,"abilities":true,"effects":true,"combat":true,"npcs":true,"missions":true}',
        'campaigns use enabled defaults for new flags');
    npc := (public.manage_entity_library(world,'create',NULL,jsonb_build_object(
        'kind','npc','name','Sentinela','description','','private_notes','','image_url',NULL,'locality_id',NULL,
        'visibility','members','profile','{"attributes":{}}'::JSONB,'archived',false))#>>'{data,id}')::UUID;
    encounter := (public.manage_room_encounter(world,room,'start','{"title":"Defesa"}')#>>'{data,encounter,id}')::UUID;
    PERFORM pg_temp.expect(npc IS NOT NULL AND encounter IS NOT NULL,'real entry points create encounter and template');
    PERFORM pg_temp.expect(public.manage_room_encounter(world,room,'spawn_entities',
        jsonb_build_object('encounter_id',encounter,'expected_revision',1,'template_id',npc,'count',1))->>'status'='ok','NPC is active in encounter');
    PERFORM pg_temp.expect(public.manage_room_encounter(world,room,'pause',
        jsonb_build_object('encounter_id',encounter,'expected_revision',2))->>'status'='ok','paused encounter remains open');
    draft := jsonb_build_object('id',NULL,'expected_revision',0,'title','Proteger a sessão','description','','kind','side',
        'participation','individual','visibility','members','active',true,'deadline',NULL,'image_url',NULL,'location_id',room,'npc_id',npc,
        'minimum_level',NULL,'dependencies','[]'::JSONB,'session_id',event_id,'objectives',
        '[{"title":"Sinal","source":"rule_event","key":"signal","required":1,"targeted":false}]'::JSONB);
    mission := (public.save_system_mission(world,draft)->>'id')::UUID;
    PERFORM pg_temp.expect(public.configure_mission_rewards(world,mission,'{"completion_mode":"approval","expected_revision":1,
        "plan":{"currency_amount":5,"item_id":null,"quantity":0,"xp_source_id":null,"ability_key":null}}')->>'status'='ok','mission plans reward');
    attempt := (public.transition_system_mission(world,'assign',mission,hero)->>'run_id')::UUID;
    PERFORM pg_temp.expect(attempt IS NOT NULL,'mission run accepted');

    target := flags||'{"combat":false,"npcs":false,"missions":false,"community":false,"experience":false}';
    result := pg_temp.modules('preview',world,target,1);
    PERFORM pg_temp.expect(result#>>'{data,blocked}'='true' AND result#>>'{data,counts,active_encounters}'='1'
        AND result#>>'{data,counts,active_npcs}'='1' AND result#>>'{data,counts,active_missions}'='1'
        AND result#>>'{data,counts,open_polls}'='1' AND result#>>'{data,counts,pending_milestones}'='1','preview counts operations across modules');
    PERFORM pg_temp.expect(pg_temp.modules('save',world,target,1)->>'status'='conflict','pending operations block atomic save');
    result := pg_temp.modules('preview',world,flags||'{"events":false,"economy":false,"store":false,"daily_rewards":false}',1);
    PERFORM pg_temp.expect(result#>'{data,reasons}' @> '["Missões com sessão ou presença validada exigem Eventos.","As recompensas de missões exigem Economia."]',
        'mission links and reward plans have explicit dependencies');

    PERFORM pg_temp.expect(public.manage_room_encounter(world,room,'end',
        jsonb_build_object('encounter_id',encounter,'expected_revision',3))->>'status'='ok','owner can resolve paused encounter');
    PERFORM pg_temp.expect(public.transition_system_mission(world,'cancel',mission,NULL,attempt,1)->>'status'='ok','owner can cancel pending mission');
    RESET ROLE;
    UPDATE private.community_polls SET state='closed',closed_at=now() WHERE id=poll;
    UPDATE private.character_milestone_choices SET status='rejected' WHERE character_id=hero;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(pg_temp.modules('save',world,target,1)->>'status'='ok','owner can disable once operations are resolved');
    PERFORM pg_temp.expect(pg_temp.modules('save',world,flags-ARRAY['resources','abilities','effects','combat','npcs','missions']
        ||'{"community":false,"experience":false}',2)#>>'{data,modules,combat}'='false','old client preserves newer flags when omitted');
    PERFORM pg_temp.expect(public.read_system_missions(world)#>>'{runs,0,state}'='cancelled'
        AND public.manage_entity_library(world,'list',NULL,'{}')#>>'{data,entries,0,name}'='Sentinela','owner can consult retained history and template');
    PERFORM pg_temp.expect(pg_temp.blocked(format('SELECT public.manage_room_encounter(%L,%L,%L,%L)',world,room,'start','{"title":"Blocked"}')),
        'disabled combat cannot start through the API');
    PERFORM pg_temp.expect(pg_temp.blocked(format('SELECT public.transition_system_mission(%L,%L,%L,%L)',world,'assign',mission,hero)),
        'disabled missions cannot be assigned through the API');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(pg_temp.blocked(format('SELECT public.read_system_missions(%L,%L)',world,hero))
        AND pg_temp.blocked(format('SELECT public.manage_entity_library(%L,%L,NULL,%L)',world,'list','{}')),
        'member cannot access disabled missions and NPCs directly');
    PERFORM pg_temp.expect(public.read_locality_campaign(world,hero,room)->'missions'='[]'
        AND public.read_locality_campaign(world,hero,room)->'encounters'='[]','locality projection honors module restrictions');
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(pg_temp.modules('save',world,flags,2)->>'status'='ok','owner can reactivate retained modules');

    target := flags||'{"resources":false,"abilities":false,"effects":false,"combat":false}';
    result := pg_temp.modules('preview',rule_world,target,1);
    PERFORM pg_temp.expect(jsonb_array_length(result#>'{data,reasons}')=4,'rule definition requires all four gameplay modules');
    PERFORM pg_temp.expect(public.manage_character_sheet('save_draft',rule_world,NULL,
        jsonb_build_object('expected_revision',1,'definition',base))->>'status'='ok','owner creates new publication without optional rules');
    PERFORM pg_temp.expect(public.manage_character_sheet('publish',rule_world,NULL,'{"expected_revision":2}')->>'status'='ok','new independent sheet publishes');
    PERFORM pg_temp.expect(pg_temp.modules('save',rule_world,target,1)->>'status'='conflict','active characters continue to depend on their old publication');
    RESET ROLE;
    UPDATE public.characters SET status='archived' WHERE id=learner;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(pg_temp.modules('save',rule_world,target,1)->>'status'='ok','modules can be disabled when no active sheet requires them');
    PERFORM pg_temp.expect(public.manage_character_sheet('save_draft',rule_world,NULL,
        jsonb_build_object('expected_revision',3,'definition',rich))->>'status'='ok','disabled gameplay still allows draft editing');
    PERFORM pg_temp.expect(pg_temp.blocked(format('SELECT public.manage_character_sheet(%L,%L,NULL,%L)','publish',rule_world,'{"expected_revision":4}')),
        'publishing a draft cannot reintroduce deactivated mechanics');
    RESET ROLE;
    PERFORM pg_temp.expect(pg_temp.blocked(format('UPDATE public.characters SET status=%L WHERE id=%L','active',learner)),
        'restoring an old character cannot bypass his disabled dependencies');
    PERFORM pg_temp.expect(EXISTS (SELECT FROM private.room_encounters WHERE id=encounter AND status='ended')
        AND EXISTS (SELECT FROM private.entity_instances WHERE encounter_id=encounter)
        AND EXISTS (SELECT FROM private.mission_runs WHERE id=attempt AND state='cancelled')
        AND EXISTS (SELECT FROM public.characters WHERE id=learner AND status='archived'),
        'all historical data is preserved');
END;
$$;

ROLLBACK;
SELECT 'Gameplay flags, dependency matrix, active operation guards and preservation passed' AS verification;
