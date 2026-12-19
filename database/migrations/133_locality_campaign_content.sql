BEGIN;

ALTER TABLE private.missions
    ADD COLUMN require_locality BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN session_id UUID,
    ADD FOREIGN KEY (session_id,game_system_id) REFERENCES public.game_system_events(id,game_system_id);
ALTER TABLE private.mission_runs
    ADD COLUMN required_room_id UUID,
    ADD COLUMN required_session_id UUID,
    ADD FOREIGN KEY (required_room_id,game_system_id) REFERENCES public.chats(id,game_system_id),
    ADD FOREIGN KEY (required_session_id,game_system_id) REFERENCES public.game_system_events(id,game_system_id);
ALTER TABLE private.character_locality_positions ADD COLUMN arrived_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp();

-- Character eligibility also runs while a different actor validates attendance or rewards.
DO $$
DECLARE
    original TEXT := pg_get_functiondef('private.chat_permission(uuid,text)'::regprocedure);
    identity TEXT := 'private.system_lobby_user_id()';
    signature TEXT := 'private.chat_permission(p_chat uuid, p_action text)';
BEGIN
    IF strpos(original,identity)=0 OR strpos(original,signature)=0 THEN RAISE EXCEPTION 'Unable to share locality permissions'; END IF;
    EXECUTE replace(replace(original,signature,'private.chat_permission_for_actor(p_chat uuid, p_action text, p_actor uuid)'),identity,'p_actor');
END;
$$;
CREATE OR REPLACE FUNCTION private.chat_permission(p_chat UUID,p_action TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
    SELECT private.chat_permission_for_actor(p_chat,p_action,private.system_lobby_user_id());
$$;

CREATE FUNCTION private.campaign_room_active(p_system UUID,p_room UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT EXISTS (
        SELECT FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
        WHERE c.id=p_room AND c.game_system_id=p_system AND c.status='active' AND NOT COALESCE(l.is_archived,false)
    );
$$;

CREATE FUNCTION private.mission_context_valid(p_run private.mission_runs,p_character UUID,
    p_stamp TIMESTAMPTZ,p_attendance UUID DEFAULT NULL) RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
    participant UUID;
    session public.game_system_events;
BEGIN
    IF p_run.required_room_id IS NULL AND p_run.required_session_id IS NULL THEN RETURN true; END IF;
    SELECT user_id INTO participant FROM public.characters
    WHERE id=p_character AND game_system_id=p_run.game_system_id AND status='active';
    IF NOT FOUND OR NOT private.mission_member(p_run.game_system_id,participant) OR NOT EXISTS (
        SELECT FROM public.users WHERE id=participant AND is_active
    ) THEN RETURN false; END IF;
    IF p_run.required_room_id IS NOT NULL AND (
        NOT private.campaign_room_active(p_run.game_system_id,p_run.required_room_id)
        OR NOT private.chat_permission_for_actor(p_run.required_room_id,'view',participant)
        OR NOT private.chat_permission_for_actor(p_run.required_room_id,'enter',participant)
    ) THEN RETURN false; END IF;

    IF p_attendance IS NOT NULL OR p_run.required_session_id IS NOT NULL THEN
        SELECT * INTO session FROM public.game_system_events
        WHERE id=COALESCE(p_attendance,p_run.required_session_id) AND game_system_id=p_run.game_system_id;
        IF NOT FOUND OR (p_run.required_session_id IS NOT NULL AND session.id<>p_run.required_session_id)
            OR session.status NOT IN ('in_progress','finished')
            OR (session.location_id IS NOT NULL AND (
                NOT private.campaign_room_active(p_run.game_system_id,session.location_id)
                OR NOT private.chat_permission_for_actor(session.location_id,'view',participant)
                OR NOT private.chat_permission_for_actor(session.location_id,'enter',participant)
            ))
            OR NOT EXISTS (SELECT FROM private.system_event_registrations r WHERE r.event_id=session.id
                AND r.game_system_id=p_run.game_system_id AND r.user_id=participant AND r.character_id=p_character
                AND r.status='registered' AND (p_attendance IS NULL OR r.attendance='present'))
            THEN RETURN false; END IF;
        IF p_attendance IS NOT NULL THEN
            RETURN p_run.required_room_id IS NULL OR session.location_id IS NOT DISTINCT FROM p_run.required_room_id;
        END IF;
        IF (session.location_id IS NOT NULL AND session.location_id IS DISTINCT FROM p_run.required_room_id)
            OR session.started_at IS NULL OR p_stamp<session.started_at
            OR (session.finished_at IS NOT NULL AND p_stamp>session.finished_at)
            THEN RETURN false; END IF;
    END IF;
    RETURN p_run.required_room_id IS NULL OR EXISTS (
        SELECT FROM private.character_locality_positions
        WHERE character_id=p_character AND game_system_id=p_run.game_system_id AND room_id=p_run.required_room_id AND arrived_at<=p_stamp
    );
END;
$$;

CREATE FUNCTION private.freeze_mission_context() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
    SELECT m.session_id,COALESCE(CASE WHEN m.require_locality THEN m.location_id END,e.location_id)
    INTO NEW.required_session_id,NEW.required_room_id
    FROM private.missions m LEFT JOIN public.game_system_events e ON e.id=m.session_id AND e.game_system_id=m.game_system_id
    WHERE m.id=NEW.mission_id AND m.game_system_id=NEW.game_system_id;
    RETURN NEW;
END;
$$;
CREATE TRIGGER freeze_mission_context BEFORE INSERT ON private.mission_runs
FOR EACH ROW EXECUTE FUNCTION private.freeze_mission_context();

CREATE FUNCTION private.mission_public_objective(p_system UUID,p_objective JSONB) RETURNS JSONB
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT CASE WHEN EXISTS (
        SELECT FROM public.game_system_events e WHERE e.game_system_id=p_system
            AND e.id=(CASE WHEN p_objective->>'source'='attendance' THEN p_objective->>'key' END)::UUID
            AND e.location_id IS NOT NULL AND NOT private.chat_permission(e.location_id,'view')
    ) THEN p_objective||'{"key":""}'::JSONB ELSE p_objective END;
$$;

DO $$
DECLARE
    arrival TEXT := pg_get_functiondef('private.record_locality_arrival(uuid,uuid,uuid)'::regprocedure);
    save_mission TEXT := pg_get_functiondef('public.save_system_mission(uuid,jsonb)'::regprocedure);
    transition TEXT := pg_get_functiondef('public.transition_system_mission(uuid,text,uuid,uuid,uuid,integer)'::regprocedure);
    progress_mission TEXT := pg_get_functiondef('private.progress_mission_runs(uuid,text,text,uuid,timestamptz,boolean)'::regprocedure);
    rewards TEXT := pg_get_functiondef('private.issue_mission_rewards(private.mission_runs)'::regprocedure);
    reader TEXT := pg_get_functiondef('public.read_system_missions(uuid,uuid)'::regprocedure);
    before TEXT;
BEGIN
    before := arrival;
    arrival := replace(arrival,'SET room_id=p_room WHERE character_id=p_character',
        'SET room_id=p_room,arrived_at=clock_timestamp() WHERE character_id=p_character AND room_id IS DISTINCT FROM p_room');
    IF before=arrival THEN RAISE EXCEPTION 'Unable to bind arrival time'; END IF;
    EXECUTE arrival;

    before := save_mission;
    save_mission := replace(save_mission,'p_input - ARRAY[''id'',''expected_revision''',
        'p_input - ARRAY[''session_id'',''require_locality'',''id'',''expected_revision''');
    save_mission := replace(save_mission,'    location_value UUID;', $sql$
    location_value UUID;
    session_value UUID;
    session_room UUID;
    locality_required BOOLEAN;
$sql$);
    save_mission := replace(save_mission,'    IF jsonb_array_length(p_input->''dependencies'') > 20', $sql$
    IF (p_input ? 'require_locality' AND jsonb_typeof(p_input->'require_locality')<>'boolean')
       OR (p_input ? 'session_id' AND jsonb_typeof(p_input->'session_id') NOT IN ('string','null'))
       THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF jsonb_array_length(p_input->'dependencies') > 20$sql$);
    save_mission := replace(save_mission,'    npc_value := (p_input->>''npc_id'')::UUID;', $sql$
    SELECT * INTO entry FROM private.missions WHERE id=mission_id AND game_system_id=p_system;
    session_value := CASE WHEN p_input ? 'session_id' THEN (p_input->>'session_id')::UUID ELSE entry.session_id END;
    locality_required := COALESCE((p_input->>'require_locality')::BOOLEAN,entry.require_locality,false);
    IF session_value IS NOT NULL THEN
        SELECT location_id INTO session_room FROM public.game_system_events
        WHERE id=session_value AND game_system_id=p_system AND status<>'cancelled' AND registration_enabled;
        IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    END IF;
    IF (locality_required AND (location_value IS NULL OR NOT private.locality_text_room(p_system,location_value)))
        OR (session_room IS NOT NULL AND NOT private.locality_text_room(p_system,session_room))
        OR (session_room IS NOT NULL AND location_value IS NOT NULL AND session_room<>location_value)
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF EXISTS (
        SELECT FROM jsonb_array_elements(p_input->'objectives') objective
        JOIN public.game_system_events e ON e.id=(CASE WHEN objective->>'source'='attendance' THEN objective->>'key' END)::UUID
        WHERE (session_value IS NOT NULL AND e.id<>session_value)
            OR (locality_required AND e.location_id IS DISTINCT FROM location_value)
    ) THEN RETURN '{"status":"invalid_input"}'; END IF;
    npc_value := (p_input->>'npc_id')::UUID;$sql$);
    save_mission := replace(save_mission,'minimum_level,dependencies,objectives)', 'minimum_level,dependencies,objectives,session_id,require_locality)');
    save_mission := replace(save_mission,'level_value,dependencies_value,p_input->''objectives'')',
        'level_value,dependencies_value,p_input->''objectives'',session_value,locality_required)');
    save_mission := replace(save_mission,'objectives=p_input->''objectives'',revision=',
        'objectives=p_input->''objectives'',session_id=session_value,require_locality=locality_required,revision=');
    IF before=save_mission OR strpos(save_mission,'session_id=session_value')=0
        OR strpos(save_mission,'objectives,session_id,require_locality)')=0 THEN RAISE EXCEPTION 'Unable to save mission contexts'; END IF;
    EXECUTE save_mission;

    before := transition;
    transition := replace(transition,'        IF p_action = ''accept'' AND entry.visibility <> ''members'' THEN', $sql$
        IF p_action='accept' AND (
            (entry.location_id IS NOT NULL AND NOT private.chat_permission(entry.location_id,'view'))
            OR EXISTS (SELECT FROM public.game_system_events e WHERE e.id=entry.session_id AND e.location_id IS NOT NULL
                AND NOT private.chat_permission(e.location_id,'view'))
        ) THEN RETURN '{"status":"not_found"}'; END IF;
        IF p_action = 'accept' AND entry.visibility <> 'members' THEN$sql$);
    IF before=transition THEN RAISE EXCEPTION 'Unable to bind mission discovery'; END IF;
    EXECUTE transition;

    before := progress_mission;
    progress_mission := replace(progress_mission,'        INSERT INTO private.mission_credits', $sql$
        IF NOT private.mission_context_valid(attempt,p_character,p_stamp,CASE WHEN p_source='attendance' THEN p_request END)
            THEN CONTINUE; END IF;
        INSERT INTO private.mission_credits$sql$);
    IF before=progress_mission THEN RAISE EXCEPTION 'Unable to bind objective eligibility'; END IF;
    EXECUTE progress_mission;

    before := rewards;
    rewards := replace(rewards,'        INSERT INTO private.mission_reward_grants', $sql$
        IF (p_run.required_room_id IS NOT NULL OR p_run.required_session_id IS NOT NULL)
            AND NOT EXISTS (SELECT FROM private.mission_credits WHERE run_id=p_run.id AND character_id=character.id)
            AND NOT private.mission_context_valid(p_run,character.id,clock_timestamp())
            AND (p_run.required_session_id IS NULL OR
                NOT private.mission_context_valid(p_run,character.id,clock_timestamp(),p_run.required_session_id))
            THEN RAISE EXCEPTION 'Mission participant has no eligible activity' USING ERRCODE='P0002'; END IF;
        INSERT INTO private.mission_reward_grants$sql$);
    IF before=rewards THEN RAISE EXCEPTION 'Unable to bind reward eligibility'; END IF;
    EXECUTE rewards;

    before := reader;
    reader := replace(reader,'''npc_name'', CASE', $sql$
            'session_id',CASE WHEN managing OR event.location_id IS NULL OR private.chat_permission(event.location_id,'view') THEN m.session_id END,
            'session_name',CASE WHEN managing OR event.location_id IS NULL OR private.chat_permission(event.location_id,'view') THEN event.title END,
            'npc_name', CASE$sql$);
    reader := replace(reader,'LEFT JOIN private.entity_templates npc ON npc.id = m.npc_id',
        'LEFT JOIN private.entity_templates npc ON npc.id=m.npc_id LEFT JOIN public.game_system_events event ON event.id=m.session_id AND event.game_system_id=p_system');
    reader := replace(reader,'(m.active AND m.visibility = ''members'' AND', $sql$
        (m.active AND m.visibility = 'members'
        AND (m.location_id IS NULL OR (private.campaign_room_active(p_system,m.location_id) AND private.chat_permission(m.location_id,'view')))
        AND (event.location_id IS NULL OR (private.campaign_room_active(p_system,event.location_id) AND private.chat_permission(event.location_id,'view')))
        AND$sql$);
    reader := replace(reader,'npc.visibility = ''members'' AND NOT npc.archived',
        'npc.visibility = ''members'' AND NOT npc.archived AND (npc.locality_id IS NULL OR private.chat_permission(npc.locality_id,''view''))');
    reader := replace(reader,'''dependencies'', CASE', $sql$
            'objectives',CASE WHEN managing THEN m.objectives ELSE (
                SELECT jsonb_agg(private.mission_public_objective(p_system,o.value) ORDER BY o.ordinality)
                FROM jsonb_array_elements(m.objectives) WITH ORDINALITY o(value,ordinality)
            ) END,
            'dependencies', CASE$sql$);
    reader := replace(reader,'jsonb_agg(o.value || jsonb_build_object(''progress'',',
        'jsonb_agg((CASE WHEN managing THEN o.value ELSE private.mission_public_objective(p_system,o.value) END) || jsonb_build_object(''progress'',');
    reader := replace(reader,'''actions'',COALESCE', $sql$
            'sessions',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'name',title) ORDER BY starts_at DESC,id)
                FROM public.game_system_events e WHERE e.game_system_id=p_system AND e.status<>'cancelled'
                AND e.registration_enabled AND (e.location_id IS NULL OR private.locality_text_room(p_system,e.location_id))),'[]'),
            'actions',COALESCE$sql$);
    IF before=reader OR strpos(reader,'event.id=m.session_id')=0 THEN RAISE EXCEPTION 'Unable to project mission contexts'; END IF;
    EXECUTE reader;
END;
$$;

CREATE FUNCTION public.read_locality_campaign(p_system UUID,p_character UUID,p_room UUID,p_session UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    session public.game_system_events;
BEGIN
    IF NOT private.locality_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF NOT private.campaign_room_active(p_system,p_room) OR NOT private.chat_permission(p_room,'view')
        OR NOT EXISTS (SELECT FROM public.characters WHERE id=p_character AND game_system_id=p_system
            AND user_id=actor AND status='active') THEN RETURN '{"status":"not_found"}'; END IF;
    IF p_session IS NOT NULL THEN
        SELECT * INTO session FROM public.game_system_events
        WHERE id=p_session AND game_system_id=p_system AND location_id=p_room AND status<>'cancelled';
        IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    END IF;
    RETURN jsonb_build_object(
        'status','ok',
        'npcs',COALESCE((SELECT jsonb_agg(to_jsonb(n)) FROM (
            SELECT id,name FROM private.entity_templates WHERE game_system_id=p_system AND locality_id=p_room
                AND kind='npc' AND visibility='members' AND NOT archived ORDER BY name,id LIMIT 30
        ) n),'[]'),
        'shops',COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (
            SELECT storefront.id,storefront.name FROM private.storefronts storefront
            WHERE storefront.game_system_id=p_system AND storefront.location_id=p_room
                AND private.system_module_enabled(p_system,'store') AND private.storefront_access(storefront,actor)
            ORDER BY storefront.name,storefront.id LIMIT 30
        ) s),'[]'),
        'encounters',COALESCE((SELECT jsonb_agg(to_jsonb(n)) FROM (
            SELECT e.id,e.title AS name FROM private.room_encounters e WHERE e.chat_id=p_room
                AND (private.can_manage_chat(p_room) OR EXISTS (SELECT FROM public.chat_members
                    WHERE chat_id=p_room AND character_id=p_character))
                AND (CASE WHEN p_session IS NULL THEN e.status IN ('active','paused') ELSE
                    e.started_at<CASE WHEN session.status='in_progress' THEN statement_timestamp()
                        ELSE COALESCE(session.finished_at,session.ends_at) END
                    AND COALESCE(e.ended_at,statement_timestamp())>=COALESCE(session.started_at,session.starts_at) END)
            ORDER BY e.started_at DESC,e.id LIMIT 30
        ) n),'[]'),
        'missions',COALESCE((SELECT jsonb_agg(to_jsonb(n)) FROM (
            SELECT m.id,m.title AS name FROM private.missions m
            LEFT JOIN public.game_system_events e ON e.id=m.session_id AND e.game_system_id=p_system
            WHERE m.game_system_id=p_system AND COALESCE(m.location_id,e.location_id)=p_room AND m.active
                AND (p_session IS NULL OR m.session_id IS NULL OR m.session_id=p_session)
                AND (e.location_id IS NULL OR private.chat_permission(e.location_id,'view'))
                AND (m.deadline IS NULL OR m.deadline>statement_timestamp())
                AND (m.visibility='members' OR EXISTS (SELECT FROM private.mission_runs r
                    JOIN private.mission_participants p ON p.run_id=r.id WHERE r.mission_id=m.id AND p.character_id=p_character))
            ORDER BY m.title,m.id LIMIT 30
        ) n),'[]'),
        'sessions',COALESCE((SELECT jsonb_agg(to_jsonb(n)) FROM (
            SELECT id,title AS name FROM public.game_system_events
            WHERE game_system_id=p_system AND location_id=p_room AND status IN ('scheduled','in_progress','finished')
            ORDER BY starts_at DESC,id LIMIT 30
        ) n),'[]')
    );
END;
$$;

REVOKE ALL ON FUNCTION private.chat_permission_for_actor(UUID,TEXT,UUID),private.campaign_room_active(UUID,UUID),
    private.mission_context_valid(private.mission_runs,UUID,TIMESTAMPTZ,UUID),private.freeze_mission_context(),
    private.mission_public_objective(UUID,JSONB)
    FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.read_locality_campaign(UUID,UUID,UUID,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_locality_campaign(UUID,UUID,UUID,UUID) TO authenticated;

COMMIT;
