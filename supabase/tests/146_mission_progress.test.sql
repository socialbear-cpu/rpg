BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN, message TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Missions: %', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    outsider_id UUID := gen_random_uuid();
    home UUID := gen_random_uuid();
    away UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    ally UUID := gen_random_uuid();
    outsider UUID := gen_random_uuid();
    room UUID := gen_random_uuid();
    foreign_event UUID := gen_random_uuid();
    event_id UUID := gen_random_uuid();
    report_request UUID := gen_random_uuid();
    action_request UUID := gen_random_uuid();
    mission UUID;
    dependency UUID;
    weekly_id UUID;
    weekly_run UUID;
    daily_mission UUID;
    daily_run UUID;
    attempt UUID;
    result JSONB;
    draft JSONB;
    missions JSONB;
    stage JSONB := '{"title":"Start scene","source":"rule_event","key":"scene","required":1,"targeted":false}';
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "actions":[{"key":"mark","label":"Marcar","requires_target":true},{"key":"observe","label":"Observar"}],
      "rule_events":[{"key":"scene","label":"Cena iniciada"}]
    }';
BEGIN
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id||'@example.invalid'), (player_id,player_id||'@example.invalid'),
        (outsider_id,outsider_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
        (home,'missions-'||home,'Mission system',owner_id,ARRAY['text','voice']),
        (away,'missions-'||away,'Other system',outsider_id,ARRAY['text','voice']);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(home,definition),(away,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name)
    VALUES (hero,owner_id,home,'Hero'),(ally,player_id,home,'Ally'),(outsider,outsider_id,away,'Outsider');
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES (player_id,home,'user')
    ON CONFLICT (user_id,game_system_id) DO NOTHING;
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES(room,home,owner_id,'Control room');
    INSERT INTO public.voice_tables(chat_id,phase) VALUES(room,'playing');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES (room,'owner',true,true,true),(room,'user',true,true,true)
    ON CONFLICT (chat_id,role) DO UPDATE SET can_view=true,can_enter=true,can_write=true;
    INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,status)
    VALUES (event_id,home,'Expedition',now()-interval '1 hour',now()+interval '1 hour','in_progress'),
           (foreign_event,away,'Foreign meeting',now()-interval '1 hour',now()+interval '1 hour','in_progress');
    INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id)
    VALUES(event_id,home,player_id,ally);

    draft := jsonb_build_object('id',NULL,'expected_revision',0,'title','Expedition',
        'description','Find an ally.','kind','main','participation','collective','visibility','assigned','active',true,
        'deadline',NULL,'image_url',NULL,'location_id',room,'npc_id',NULL,'minimum_level',NULL,'dependencies','[]'::JSONB,
        'objectives',jsonb_build_array(stage,jsonb_build_object('title','Mark an ally','source','action','key','mark','required',1,'targeted',true),
            jsonb_build_object('title','Attend','source','attendance','key',event_id,'required',1,'targeted',false)));

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.room_operation('join',room,hero,'{}')->>'status'='ok','owner joins voice table');
    PERFORM pg_temp.expect(public.save_system_mission(home,jsonb_set(draft,'{objectives,2,key}',to_jsonb(foreign_event)))->>'status'
        ='invalid_input','reject foreign event objectives');
    result := public.save_system_mission(home,draft);
    PERFORM pg_temp.expect(result->>'status'='ok','owner creates mission');
    mission := (result->>'id')::UUID;
    PERFORM pg_temp.expect(public.read_system_missions(home)->'options'->'actions' @> '[{"key":"mark","targeted":true}]',
        'management lists authored action sources');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.room_operation('join',room,ally,'{}')->>'status'='ok','ally joins voice table');
    PERFORM pg_temp.expect(jsonb_array_length(public.read_system_missions(home,ally)->'missions')=0,'assignment-only mission is hidden');
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',mission,ally)->>'status'='not_found','no unassigned self-enrollment');
    PERFORM pg_temp.expect(public.save_system_mission(home,draft)->>'status'='forbidden','member cannot edit');
    PERFORM pg_temp.expect(public.read_system_missions(home,hero)->>'status'='not_found','no other character progress disclosure');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.transition_system_mission(home,'assign',mission,outsider)->>'status'='not_found','no cross-system participant');
    result := public.transition_system_mission(home,'assign',mission,hero);
    attempt := (result->>'run_id')::UUID;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'assign',mission,ally)->>'run_id'=attempt::TEXT,'participants share a run');
    PERFORM pg_temp.expect(public.transition_system_mission(home,'complete',mission,NULL,attempt,2)->>'status'='unavailable','no premature completion');

    result := public.save_system_mission(home,draft || jsonb_build_object('title','Follow-up','visibility','members','participation','individual',
        'kind','recurring','dependencies',jsonb_build_array(mission),'objectives',jsonb_build_array(stage)));
    dependency := (result->>'id')::UUID;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',dependency,hero)->>'status'='prerequisite','prerequisite is enforced');
    PERFORM pg_temp.expect(public.save_system_mission(home,draft || jsonb_build_object('id',mission,'expected_revision',1,
        'dependencies',jsonb_build_array(dependency)))->>'status'='invalid_input','dependency cycle is rejected');
    PERFORM pg_temp.expect(public.save_system_mission(home,draft || jsonb_build_object('id',mission,'expected_revision',1,
        'objectives',jsonb_build_array(stage || '{"required":4}')))->>'status'='ok','owner can revise future objectives');

    BEGIN
        PERFORM public.emit_character_rule_event(home,hero,'scene',report_request);
        RAISE EXCEPTION 'rollback test' USING ERRCODE='P0002';
    EXCEPTION WHEN no_data_found THEN NULL;
    END;
    PERFORM pg_temp.expect(public.read_system_missions(home,hero)#>>'{runs,0,objectives,0,progress}'='0','upstream rollback discards the credit');

    PERFORM pg_temp.expect(public.execute_character_sheet_action(home,hero,'mark',gen_random_uuid(),room,ally)->>'status'='ok',
        'early targeted action executes independently');
    PERFORM pg_sleep(0.002);
    PERFORM pg_temp.expect(public.emit_character_rule_event(home,hero,'scene',report_request)->>'status'='ok','registered rule event advances the first stage');
    PERFORM pg_temp.expect(public.emit_character_rule_event(home,hero,'scene',report_request)->>'status'='ok','rule event replay returns original');
    SET CONSTRAINTS private.mission_action_credit IMMEDIATE;
    missions := public.read_system_missions(home,hero);
    PERFORM pg_temp.expect(missions#>>'{runs,0,objectives,0,progress}'='1' AND missions#>>'{runs,0,objectives,0,required}'='1'
        AND missions#>>'{runs,0,objectives,1,progress}'='0','runs preserve original objectives and ignore early actions');
    SET CONSTRAINTS private.mission_action_credit DEFERRED;

    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.execute_character_sheet_action(home,ally,'mark',action_request,room,hero)->>'status'='ok','validated targeted action executes');
    SET CONSTRAINTS private.mission_action_credit IMMEDIATE;
    PERFORM pg_temp.expect(public.read_system_missions(home,ally)#>>'{runs,0,objectives,1,progress}'='1','second participant advances the shared targeted objective');
    PERFORM pg_temp.expect(public.execute_character_sheet_action(home,ally,'mark',action_request,room,hero)->>'status'='ok','action request is replayable');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.manage_event_participation('attendance',home,event_id,
        jsonb_build_object('user_id',player_id,'attendance','present','expected_revision',1))->>'status'='ok','owner validates attendance');
    missions := public.read_system_missions(home,hero);
    PERFORM pg_temp.expect(missions#>>'{runs,0,state}'='awaiting_review','all objectives await a decision');
    PERFORM pg_temp.expect(public.transition_system_mission(home,'complete',mission,NULL,attempt,2)->>'status'='conflict','reject stale approval');
    result := public.transition_system_mission(home,'complete',mission,NULL,attempt,(missions#>>'{runs,0,revision}')::INTEGER);
    PERFORM pg_temp.expect(result->>'state'='completed','owner approves finished objectives');
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',dependency,hero)->>'state'='accepted','completion unlocks the dependent mission');

    result := public.save_system_mission(home,draft || jsonb_build_object('title','Daily','visibility','members',
        'participation','individual','kind','daily','minimum_level',2,'objectives',jsonb_build_array(stage)));
    daily_mission := (result->>'id')::UUID;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',daily_mission,hero)->>'status'='prerequisite',
        'level prerequisite uses the character progression version');
    PERFORM pg_temp.expect(public.save_system_mission(home,draft || jsonb_build_object('id',daily_mission,'expected_revision',1,
        'title','Daily','visibility','members','participation','individual','kind','daily','minimum_level',1,
        'objectives',jsonb_build_array(stage)))->>'status'='ok','owner can edit the minimum level');
    result := public.transition_system_mission(home,'accept',daily_mission,hero);
    daily_run := (result->>'run_id')::UUID;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',daily_mission,hero)->>'run_id'=daily_run::TEXT,'daily assignment reuses the UTC run');
    RESET ROLE;
    SET LOCAL ROLE authenticated;
    result := public.save_system_mission(home,draft || jsonb_build_object('title','Weekly','visibility','members',
        'participation','individual','kind','weekly','minimum_level',1,'objectives',jsonb_build_array(stage)));
    weekly_id := (result->>'id')::uuid;
    weekly_run := (public.transition_system_mission(home,'accept',weekly_id,hero)->>'run_id')::uuid;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',weekly_id,hero)->>'run_id'=weekly_run::text,'weekly mission reuses this week');
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT extract(isodow FROM period)=1 FROM private.mission_runs WHERE id=weekly_run),'starts Monday UTC');
    UPDATE private.mission_runs SET period=period-7 WHERE id=weekly_run;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',weekly_id,hero)->>'run_id'<>weekly_run::text,'new week starts fresh');
    RESET ROLE;
    UPDATE private.mission_runs SET deadline=clock_timestamp()-interval '1 minute' WHERE id=daily_run;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.read_system_missions(home,hero)->'runs' @> jsonb_build_array(jsonb_build_object('id',daily_run,'state','expired')),
        'elapsed deadline is visible as expired');
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT count(*) FROM private.mission_credits WHERE run_id=attempt)=3,'exactly one credit per successful source');
    UPDATE public.game_system_memberships SET status='suspended' WHERE game_system_id=home AND user_id=player_id;
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'accept',daily_mission,ally)->>'status'='forbidden','sanctions precede missions');
    PERFORM pg_temp.expect(public.read_system_missions(home,ally)->>'status'='forbidden','sanction also blocks reads');
    RESET ROLE;
END;
$$;
ROLLBACK;
SELECT 'Mission permissions, stages, action and attendance triggers, replay, rollback and deadline passed' AS verification;
