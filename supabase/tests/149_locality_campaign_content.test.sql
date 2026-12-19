BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Locality campaign: %',label; END IF;
END;
$$;

CREATE FUNCTION pg_temp.emit_signal(world UUID,hero UUID,owner_id UUID) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
    actor TEXT := current_setting('request.jwt.claim.sub');
    result TEXT;
BEGIN
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    result := public.emit_character_rule_event(world,hero,'signal',gen_random_uuid())->>'status';
    PERFORM set_config('request.jwt.claim.sub',actor,true);
    RETURN result;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    world UUID := gen_random_uuid();
    other_world UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    guide UUID := gen_random_uuid();
    camp UUID := gen_random_uuid();
    trail UUID := gen_random_uuid();
    vault UUID := gen_random_uuid();
    foreign_room UUID := gen_random_uuid();
    briefing UUID := gen_random_uuid();
    decoy UUID := gen_random_uuid();
    foreign_session UUID := gen_random_uuid();
    hidden_session UUID := gen_random_uuid();
    npc UUID := gen_random_uuid();
    mission UUID;
    run UUID;
    attendance_run UUID;
    hidden_run UUID;
    current_revision INTEGER;
    result JSONB;
    overview JSONB;
    draft JSONB;
    stage JSONB := '{"title":"Acenda o sinal","source":"rule_event","key":"signal","required":1,"targeted":false}';
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
        "rule_events":[{"key":"signal","label":"Sinal aceso"}]
    }';
BEGIN
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id||'@example.invalid'),(player_id,player_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode,currency_name) VALUES
        (world,'local-campaign-'||world,'Camping',owner_id,ARRAY['text'],'Marcas'),
        (other_world,'local-campaign-'||other_world,'Far world',owner_id,ARRAY['text'],'Coins');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(world,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name)
    VALUES(hero,player_id,world,'Explorador'),(guide,owner_id,world,'Mestre');
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player_id,world,'user')
    ON CONFLICT (user_id,game_system_id) DO NOTHING;
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES
        (camp,world,owner_id,'Acampamento'),(trail,world,owner_id,'Trilha'),(vault,world,owner_id,'Cofre secreto'),
        (foreign_room,other_world,owner_id,'Estrangeira');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    SELECT id,role,true,true,true FROM public.chats CROSS JOIN (VALUES ('owner'),('user')) r(role)
    WHERE id IN (camp,trail,vault,foreign_room)
    ON CONFLICT (chat_id,role) DO UPDATE SET can_view=true,can_enter=true,can_write=true;
    INSERT INTO private.locality_navigation(room_id,game_system_id,secret,entry_mode) VALUES(vault,world,true,'free');
    INSERT INTO public.game_system_events(id,game_system_id,title,location_id,starts_at,ends_at,status,started_at,registration_enabled,capacity)
    VALUES (briefing,world,'Conselho',camp,now()-interval '30 min',now()+interval '1 hour','scheduled',NULL,true,20),
           (decoy,world,'Ronda',trail,now()-interval '30 min',now()+interval '1 hour','in_progress',now()-interval '20 min',true,20),
           (hidden_session,world,'Sessão oculta',vault,now(),now()+interval '1 hour','scheduled',NULL,true,20),
           (foreign_session,other_world,'Sessão estrangeira',foreign_room,now()-interval '1 hour',now()+interval '1 hour','scheduled',NULL,true,20);
    INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id)
    VALUES(decoy,world,player_id,hero);
    INSERT INTO private.entity_templates(id,game_system_id,sheet_publication_id,kind,name,description,private_notes,locality_id,visibility,profile)
    SELECT npc,world,sheet_publication_id,'npc','Sentinela','', 'Nota privada',camp,'members','{}'
    FROM public.characters WHERE id=hero;
    INSERT INTO private.storefronts(game_system_id,name,description,location_id,access,active)
    VALUES(world,'Tenda de suprimentos','',camp,'members',true),(world,'Mercador da trilha','',trail,'members',true),
        (world,'Bazar secreto','',vault,'members',true);
    INSERT INTO private.room_encounters(chat_id,title) VALUES(camp,'Defesa do acampamento'),(trail,'Patrulha da trilha');

    draft := jsonb_build_object('id',NULL,'expected_revision',0,'title','Sinal do conselho',
        'description','','kind','main','participation','collective','visibility','members','active',true,
        'deadline',NULL,'image_url',NULL,'location_id',camp,'npc_id',npc,'minimum_level',NULL,'dependencies','[]'::JSONB,
        'objectives',jsonb_build_array(stage),'session_id',briefing,'require_locality',true);
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.save_system_mission(world,draft||jsonb_build_object('session_id',foreign_session))->>'status'='not_found',
        'reject foreign session');
    PERFORM pg_temp.expect(public.save_system_mission(world,draft||jsonb_build_object('location_id',trail))->>'status'='invalid_input',
        'mission and session cannot point to different localities');
    PERFORM pg_temp.expect(public.save_system_mission(world,draft||jsonb_build_object('objectives',jsonb_build_array(
        stage||jsonb_build_object('source','attendance','key',decoy))))->>'status'='invalid_input','attendance from unrelated session rejected');
    result := public.save_system_mission(world,draft);
    mission := (result->>'id')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok','owner configures scoped mission');
    PERFORM pg_temp.expect(public.configure_mission_rewards(world,mission,'{"completion_mode":"approval","expected_revision":1,
        "plan":{"currency_amount":5,"item_id":null,"quantity":0,"xp_source_id":null,"ability_key":null}}')->>'status'='ok',
        'owner configures reward');
    result := public.transition_system_mission(world,'assign',mission,guide);
    run := (result->>'run_id')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok','owner can assign before session');
    result := public.save_system_mission(world,draft||jsonb_build_object('title','Presença no conselho','participation','individual',
        'visibility','assigned','objectives',jsonb_build_array(stage||jsonb_build_object('source','attendance','key',briefing))));
    PERFORM pg_temp.expect(result->>'status'='ok','correct session can be configured as an attendance objective');
    result := public.transition_system_mission(world,'assign',(result->>'id')::UUID,guide);
    attendance_run := (result->>'run_id')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok','attendance-only mission assigned');

    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_locality_campaign(world,guide,camp)->>'status'='not_found','character ownership enforced');
    PERFORM pg_temp.expect(public.read_locality_campaign(world,hero,foreign_room)->>'status'='not_found','foreign room rejected');
    PERFORM pg_temp.expect(public.read_locality_campaign(world,hero,camp,decoy)->>'status'='not_found','session in another room rejected');
    PERFORM pg_temp.expect(public.read_locality_campaign(world,hero,vault)->>'status'='not_found','secret location content hidden');
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,camp)->>'status'='ok','enter local campaign room');
    overview := public.read_locality_campaign(world,hero,camp,briefing);
    PERFORM pg_temp.expect(overview->'npcs' @> '[{"name":"Sentinela"}]' AND overview->'shops' @> '[{"name":"Tenda de suprimentos"}]'
        AND overview->'encounters' @> '[{"name":"Defesa do acampamento"}]' AND overview->'missions' @> '[{"name":"Sinal do conselho"}]'
        AND overview->'sessions' @> '[{"name":"Conselho"}]' AND overview::TEXT NOT LIKE '%Nota privada%'
        AND overview::TEXT NOT LIKE '%Bazar secreto%' AND overview::TEXT NOT LIKE '%Mercador da trilha%',
        'session displays only authorized content of the same locality');
    PERFORM pg_temp.expect(public.transition_system_mission(world,'accept',mission,hero)->>'run_id'=run::TEXT,'player joins the collective run');
    PERFORM pg_temp.expect(pg_temp.emit_signal(world,hero,owner_id)='ok','scheduled session does not break source event');
    PERFORM pg_temp.expect(public.read_system_missions(world,hero)#>>'{runs,0,objectives,0,progress}'='0','scheduled session cannot credit objective');

    RESET ROLE;
    UPDATE public.game_system_events SET status='in_progress',started_at=clock_timestamp() WHERE id=briefing;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(pg_temp.emit_signal(world,hero,owner_id)='ok','unregistered action survives');
    PERFORM pg_temp.expect(public.read_system_missions(world,hero)#>>'{runs,0,objectives,0,progress}'='0','registration in another session is insufficient');
    RESET ROLE;
    INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id) VALUES(briefing,world,player_id,hero),(briefing,world,owner_id,guide);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,trail)->>'status'='ok','move outside required room');
    PERFORM pg_temp.expect(pg_temp.emit_signal(world,hero,owner_id)='ok','outside action survives');
    PERFORM pg_temp.expect(public.read_system_missions(world,hero)#>>'{runs,0,objectives,0,progress}'='0','action outside the required locality cannot credit');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.save_system_mission(world,draft||jsonb_build_object('id',mission,'expected_revision',2,
        'require_locality',false,'session_id',NULL,'location_id',trail))->>'status'='ok','editing definition does not change a run');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(pg_temp.emit_signal(world,hero,owner_id)='ok','action after editing remains valid upstream');
    PERFORM pg_temp.expect(public.read_system_missions(world,hero)#>>'{runs,0,objectives,0,progress}'='0','active run keeps its original scope');
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,camp)->>'status'='ok','arrive in required location');
    PERFORM pg_temp.expect(pg_temp.emit_signal(world,hero,owner_id)='ok','eligible action succeeds');
    result := public.read_system_missions(world,hero)->'runs'->0;
    current_revision := (result->>'revision')::INTEGER;
    PERFORM pg_temp.expect(result->>'state'='awaiting_review' AND result#>>'{objectives,0,progress}'='1','eligible local session advances mission');
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,trail)->>'status'='ok','player may leave before approval');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.transition_system_mission(world,'complete',mission,NULL,run,current_revision)->>'status'='reward_blocked',
        'reward batch is blocked for an unverified participant');
    RESET ROLE;
    PERFORM pg_temp.expect(NOT EXISTS (SELECT FROM private.mission_reward_grants WHERE run_id=run),
        'blocked approval rolls back every participant receipt');
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.manage_event_participation('attendance',world,briefing,
        jsonb_build_object('user_id',owner_id,'attendance','present','expected_revision',1))->>'status'='ok',
        'validated local attendance qualifies the other participant');
    PERFORM pg_temp.expect(EXISTS (SELECT FROM jsonb_array_elements(public.read_system_missions(world,guide)->'runs') attempt
        WHERE attempt->>'id'=attendance_run::TEXT AND attempt->>'state'='awaiting_review'),
        'validated attendance progresses a local objective even without a movement record');
    PERFORM pg_temp.expect(public.transition_system_mission(world,'complete',mission,NULL,run,current_revision)->>'state'='completed',
        'verified contribution survives travel and the group is rewarded after validation');
    PERFORM pg_temp.expect(public.transition_system_mission(world,'complete',mission,NULL,run,current_revision)->>'state'='completed',
        'retry does not duplicate rewards');
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT count(*)=2 FROM private.mission_reward_grants WHERE run_id=run)
        AND (SELECT sum(balance)=10 FROM public.character_wallets WHERE character_id IN (hero,guide)),
        'exactly one group credit per character');

    SET LOCAL ROLE authenticated;
    result := public.save_system_mission(world,draft||jsonb_build_object('title','Referência da missão','participation','individual',
        'npc_id',NULL,'require_locality',false,'session_id',NULL,'location_id',NULL,
        'objectives',jsonb_build_array(stage||jsonb_build_object('source','attendance','key',hidden_session))));
    PERFORM pg_temp.expect(result->>'status'='ok','legacy attendance objective can retain a separate reference');
    result := public.transition_system_mission(world,'assign',(result->>'id')::UUID,hero);
    hidden_run := (result->>'run_id')::UUID;
    PERFORM pg_temp.expect(hidden_run IS NOT NULL,'owner assigned the historical reference');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_system_missions(world,hero)::TEXT NOT LIKE '%'||hidden_session::TEXT||'%',
        'secret event identifier is hidden from mission definitions and existing runs');
END;
$$;

ROLLBACK;
SELECT 'Locality campaign visibility, session and location eligibility, and reward rollback passed' AS verification;
