BEGIN;

CREATE TABLE private.missions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
    description TEXT NOT NULL CHECK (length(description) <= 2000),
    kind TEXT NOT NULL CHECK (kind IN ('main','side','daily','recurring','narrative')),
    participation TEXT NOT NULL CHECK (participation IN ('individual','collective')),
    visibility TEXT NOT NULL CHECK (visibility IN ('members','assigned')),
    active BOOLEAN NOT NULL,
    deadline TIMESTAMPTZ,
    image_url TEXT,
    location_id UUID,
    npc_id UUID REFERENCES private.entity_templates(id) ON DELETE SET NULL,
    minimum_level INTEGER CHECK (minimum_level >= 1),
    dependencies UUID[] NOT NULL,
    objectives JSONB NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    UNIQUE (id, game_system_id),
    FOREIGN KEY (location_id, game_system_id) REFERENCES public.chats(id, game_system_id)
);
CREATE INDEX missions_system_idx ON private.missions(game_system_id, title, id);

CREATE TABLE private.mission_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id UUID NOT NULL,
    game_system_id UUID NOT NULL,
    objectives JSONB NOT NULL,
    deadline TIMESTAMPTZ,
    period DATE,
    state TEXT NOT NULL DEFAULT 'accepted'
        CHECK (state IN ('accepted','in_progress','awaiting_review','completed','failed','cancelled','expired')),
    revision INTEGER NOT NULL DEFAULT 1,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    resolved_at TIMESTAMPTZ,
    UNIQUE (id, game_system_id),
    UNIQUE (id, mission_id),
    FOREIGN KEY (mission_id, game_system_id) REFERENCES private.missions(id, game_system_id) ON DELETE CASCADE
);
CREATE INDEX mission_runs_mission_idx ON private.mission_runs(mission_id, accepted_at DESC, id);
CREATE TABLE private.mission_participants (
    run_id UUID NOT NULL,
    game_system_id UUID NOT NULL,
    character_id UUID NOT NULL,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (run_id, character_id),
    FOREIGN KEY (run_id, game_system_id) REFERENCES private.mission_runs(id, game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (character_id, game_system_id) REFERENCES public.characters(id, game_system_id) ON DELETE CASCADE
);
CREATE INDEX mission_participants_character_idx ON private.mission_participants(character_id, run_id);
CREATE TABLE private.mission_credits (
    run_id UUID NOT NULL,
    mission_id UUID NOT NULL,
    objective INTEGER NOT NULL CHECK (objective > 0),
    source TEXT NOT NULL CHECK (source IN ('action','rule_event','attendance')),
    character_id UUID NOT NULL,
    request_id UUID NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (mission_id, source, character_id, request_id),
    FOREIGN KEY (run_id, mission_id) REFERENCES private.mission_runs(id, mission_id) ON DELETE CASCADE
);
CREATE INDEX mission_credits_progress_idx ON private.mission_credits(run_id, objective);

ALTER TABLE private.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.mission_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.mission_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.mission_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.missions, private.mission_runs, private.mission_participants, private.mission_credits
    FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.mission_member(p_system UUID, p_actor UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT private.system_entry_allowed(p_system, p_actor) AND EXISTS (
        SELECT FROM public.game_system_memberships WHERE game_system_id = p_system AND user_id = p_actor AND status = 'active'
    );
$$;

CREATE FUNCTION private.mission_state(p_run private.mission_runs, p_now TIMESTAMPTZ) RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    SELECT CASE WHEN p_run.state IN ('accepted','in_progress') AND p_run.deadline <= p_now THEN 'expired' ELSE p_run.state END;
$$;

CREATE FUNCTION private.mission_objectives(p_system UUID, p_objectives JSONB) RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
    objective JSONB;
    source TEXT;
    source_key TEXT;
BEGIN
    IF jsonb_typeof(p_objectives) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(p_objectives) NOT BETWEEN 1 AND 20 THEN RETURN false; END IF;
    FOR objective IN SELECT value FROM jsonb_array_elements(p_objectives) LOOP
        IF jsonb_typeof(objective) IS DISTINCT FROM 'object'
            OR objective - ARRAY['title','source','key','required','targeted'] <> '{}'::JSONB
            OR jsonb_typeof(objective->'title') IS DISTINCT FROM 'string'
            OR length(btrim(objective->>'title')) NOT BETWEEN 1 AND 120
            OR jsonb_typeof(objective->'key') IS DISTINCT FROM 'string'
            OR jsonb_typeof(objective->'required') IS DISTINCT FROM 'number'
            OR COALESCE(objective->>'required','') !~ '^[1-9][0-9]{0,2}$'
            OR jsonb_typeof(objective->'targeted') IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
        source := objective->>'source';
        source_key := objective->>'key';
        IF source = 'attendance' THEN
            IF objective->>'targeted' = 'true' OR source_key !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
                OR NOT EXISTS (SELECT FROM public.game_system_events WHERE game_system_id = p_system AND id::TEXT = lower(source_key))
                THEN RETURN false; END IF;
        ELSIF source IN ('action','rule_event') THEN
            IF source_key !~ '^[a-z][a-z0-9_]{0,39}$' OR (source <> 'action' AND objective->>'targeted' = 'true')
                OR NOT EXISTS (
                    SELECT FROM private.sheet_publications s
                    CROSS JOIN LATERAL jsonb_array_elements(s.definition->CASE WHEN source = 'action' THEN 'actions' ELSE 'rule_events' END) AS d(entry)
                    WHERE s.game_system_id = p_system AND entry->>'key' = source_key
                        AND (objective->>'targeted' = 'false' OR entry->>'requires_target' = 'true')
                ) THEN RETURN false; END IF;
        ELSE
            RETURN false;
        END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE FUNCTION public.save_system_mission(p_system UUID, p_input JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    entry private.missions;
    mission_id UUID;
    revision_expected INTEGER;
    title_value TEXT;
    description_value TEXT;
    type_value TEXT;
    participation_value TEXT;
    visibility_value TEXT;
    deadline_value TIMESTAMPTZ;
    image_value TEXT;
    location_value UUID;
    npc_value UUID;
    dependencies_value UUID[];
    level_value INTEGER;
    active_value BOOLEAN;
    result_revision INTEGER;
BEGIN
    IF NOT private.mission_member(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id = p_system AND owner_user_id = actor FOR NO KEY UPDATE;
    IF NOT FOUND OR NOT private.mission_member(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF jsonb_typeof(p_input) IS DISTINCT FROM 'object'
        OR NOT p_input ?& ARRAY['id','expected_revision','title','description','kind','participation','visibility','active',
            'deadline','image_url','location_id','npc_id','minimum_level','dependencies','objectives']
        OR p_input - ARRAY['id','expected_revision','title','description','kind','participation','visibility','active',
            'deadline','image_url','location_id','npc_id','minimum_level','dependencies','objectives'] <> '{}'::JSONB
        OR jsonb_typeof(p_input->'title') IS DISTINCT FROM 'string'
        OR jsonb_typeof(p_input->'description') IS DISTINCT FROM 'string'
        OR jsonb_typeof(p_input->'active') IS DISTINCT FROM 'boolean'
        OR jsonb_typeof(p_input->'expected_revision') IS DISTINCT FROM 'number'
        OR COALESCE(p_input->>'expected_revision','') !~ '^[0-9]{1,9}$'
        OR (p_input->'minimum_level' <> 'null' AND
            (jsonb_typeof(p_input->'minimum_level') <> 'number' OR COALESCE(p_input->>'minimum_level','') !~ '^[1-9][0-9]{0,9}$'))
        OR jsonb_typeof(p_input->'dependencies') IS DISTINCT FROM 'array'
        OR EXISTS (SELECT FROM jsonb_each(p_input) e WHERE e.key IN ('id','deadline','image_url','location_id','npc_id')
            AND jsonb_typeof(e.value) NOT IN ('string','null'))
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF jsonb_array_length(p_input->'dependencies') > 20
        OR NOT private.mission_objectives(p_system, p_input->'objectives') THEN RETURN '{"status":"invalid_input"}'; END IF;

    mission_id := (p_input->>'id')::UUID;
    revision_expected := (p_input->>'expected_revision')::INTEGER;
    title_value := btrim(p_input->>'title');
    description_value := btrim(p_input->>'description');
    type_value := p_input->>'kind';
    participation_value := p_input->>'participation';
    visibility_value := p_input->>'visibility';
    active_value := (p_input->>'active')::BOOLEAN;
    deadline_value := (p_input->>'deadline')::TIMESTAMPTZ;
    image_value := p_input->>'image_url';
    location_value := (p_input->>'location_id')::UUID;
    npc_value := (p_input->>'npc_id')::UUID;
    level_value := (p_input->>'minimum_level')::INTEGER;
    SELECT ARRAY(SELECT DISTINCT x::UUID FROM jsonb_array_elements_text(p_input->'dependencies') x) INTO dependencies_value;
    IF (mission_id IS NULL) <> (revision_expected = 0)
        OR length(title_value) NOT BETWEEN 1 AND 80 OR length(description_value) > 2000
        OR COALESCE(type_value,'') NOT IN ('main','side','daily','recurring','narrative')
        OR COALESCE(participation_value,'') NOT IN ('individual','collective')
        OR COALESCE(visibility_value,'') NOT IN ('members','assigned') OR deadline_value IS NOT NULL AND NOT isfinite(deadline_value)
        OR image_value IS NOT NULL AND (length(image_value) > 2048 OR image_value !~ '^https://[^[:space:]]+$')
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF location_value IS NOT NULL AND NOT EXISTS (
        SELECT FROM public.chats WHERE game_system_id = p_system AND id = location_value
    ) OR npc_value IS NOT NULL AND NOT EXISTS (
        SELECT FROM private.entity_templates WHERE game_system_id = p_system AND id = npc_value AND kind = 'npc' AND NOT archived
    ) OR EXISTS (
        SELECT FROM unnest(dependencies_value) d(id)
        WHERE NOT EXISTS (SELECT FROM private.missions m WHERE m.game_system_id = p_system AND m.id = d.id)
    ) THEN RETURN '{"status":"not_found"}'; END IF;
    IF EXISTS (
        WITH RECURSIVE ancestry(id) AS (
            SELECT unnest(dependencies_value)
            UNION SELECT unnest(m.dependencies) FROM ancestry a JOIN private.missions m ON m.id = a.id
        ) SELECT FROM ancestry WHERE id = mission_id
    ) THEN RETURN '{"status":"invalid_input"}'; END IF;

    IF mission_id IS NULL THEN
        INSERT INTO private.missions(game_system_id,title,description,kind,participation,visibility,
            active,deadline,image_url,location_id,npc_id,minimum_level,dependencies,objectives)
        VALUES (p_system,title_value,description_value,type_value,participation_value,visibility_value,
            active_value,deadline_value,image_value,location_value,npc_value,level_value,dependencies_value,p_input->'objectives')
        RETURNING id, revision INTO mission_id, result_revision;
    ELSE
        SELECT * INTO entry FROM private.missions WHERE game_system_id = p_system AND id = mission_id FOR UPDATE;
        IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
        IF entry.revision <> revision_expected THEN RETURN '{"status":"conflict"}'; END IF;
        IF (entry.participation <> participation_value OR entry.kind <> type_value)
            AND EXISTS (SELECT FROM private.mission_runs r WHERE r.mission_id = entry.id)
            THEN RETURN '{"status":"conflict"}'; END IF;
        UPDATE private.missions SET title=title_value,description=description_value,kind=type_value,participation=participation_value,
            visibility=visibility_value,active=active_value,deadline=deadline_value,image_url=image_value,location_id=location_value,
            npc_id=npc_value,minimum_level=level_value,dependencies=dependencies_value,objectives=p_input->'objectives',revision=revision+1
        WHERE id=mission_id RETURNING revision INTO result_revision;
    END IF;
    PERFORM private.write_system_audit(p_system,'save_mission','mission',mission_id,
        jsonb_build_object('revision',revision_expected),jsonb_build_object('revision',result_revision,'is_active',active_value));
    RETURN jsonb_build_object('status','ok','id',mission_id,'revision',result_revision);
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN
    RETURN '{"status":"invalid_input"}';
END;
$$;

CREATE FUNCTION public.transition_system_mission(p_system UUID, p_action TEXT, p_mission UUID,
    p_character UUID DEFAULT NULL, p_run UUID DEFAULT NULL, p_revision INTEGER DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    owner_access BOOLEAN;
    subject UUID;
    entry private.missions;
    attempt private.mission_runs;
    previous private.mission_runs;
    stamp TIMESTAMPTZ;
    subject_level BIGINT;
    day_key DATE;
    cutoff TIMESTAMPTZ;
    prior_state TEXT;
    next_state TEXT;
BEGIN
    IF NOT private.mission_member(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT owner_user_id = actor INTO owner_access FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.mission_member(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_action IS NULL OR p_action NOT IN ('accept','assign','complete','fail','cancel') THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF p_action <> 'accept' AND NOT owner_access THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT * INTO entry FROM private.missions WHERE game_system_id = p_system AND id = p_mission FOR UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    stamp := clock_timestamp();

    IF p_action IN ('accept','assign') THEN
        IF p_character IS NULL OR p_run IS NOT NULL OR p_revision IS NOT NULL THEN RETURN '{"status":"invalid_input"}'; END IF;
        SELECT user_id INTO subject FROM public.characters WHERE id = p_character AND game_system_id = p_system
            AND status = 'active' AND (p_action = 'assign' OR user_id = actor);
        IF NOT FOUND OR NOT private.mission_member(p_system, subject) THEN RETURN '{"status":"not_found"}'; END IF;
        IF p_action = 'accept' AND entry.visibility <> 'members' THEN RETURN '{"status":"not_found"}'; END IF;
        IF entry.kind = 'daily' THEN day_key := (stamp AT TIME ZONE 'UTC')::DATE; END IF;

        SELECT r.* INTO previous FROM private.mission_runs r JOIN private.mission_participants p ON p.run_id = r.id
        WHERE r.mission_id = p_mission AND p.character_id = p_character AND (day_key IS NULL OR r.period = day_key)
        ORDER BY r.accepted_at DESC, r.id DESC LIMIT 1 FOR UPDATE OF r;
        IF FOUND THEN
            prior_state := private.mission_state(previous, clock_timestamp());
            IF entry.kind <> 'recurring' OR prior_state IN ('accepted','in_progress','awaiting_review') THEN
                RETURN jsonb_build_object('status','ok','run_id',previous.id,'revision',previous.revision,'state',prior_state);
            END IF;
        END IF;
        IF NOT entry.active OR entry.deadline <= stamp THEN RETURN '{"status":"unavailable"}'; END IF;
        IF entry.minimum_level IS NOT NULL THEN
            SELECT (private.progression_values(v.rule,COALESCE((
                SELECT sum(x.amount) FROM public.character_xp_ledger x
                WHERE x.character_id = p_character AND x.game_system_id = p_system
            ),0))->>'level')::BIGINT INTO subject_level
            FROM public.characters c JOIN private.progression_versions v
              ON v.id=c.progression_version_id AND v.game_system_id=p_system WHERE c.id=p_character;
            IF COALESCE(subject_level,0) < entry.minimum_level THEN RETURN '{"status":"prerequisite"}'; END IF;
        END IF;
        IF EXISTS (
            SELECT FROM unnest(entry.dependencies) d(id) WHERE NOT EXISTS (
                SELECT FROM private.mission_runs r JOIN private.mission_participants p ON p.run_id = r.id
                WHERE r.mission_id = d.id AND p.character_id = p_character AND r.state = 'completed'
            )
        ) THEN RETURN '{"status":"prerequisite"}'; END IF;

        IF entry.participation = 'collective' THEN
            SELECT * INTO attempt FROM private.mission_runs
            WHERE mission_id = p_mission AND (day_key IS NULL OR period = day_key)
            ORDER BY accepted_at DESC, id DESC LIMIT 1 FOR UPDATE;
            IF FOUND THEN
                prior_state := private.mission_state(attempt, clock_timestamp());
                IF prior_state <> 'accepted' THEN
                    IF entry.kind <> 'recurring' OR prior_state IN ('in_progress','awaiting_review')
                        THEN RETURN '{"status":"unavailable"}'; END IF;
                    attempt.id := NULL;
                END IF;
            END IF;
        END IF;
        IF attempt.id IS NULL THEN
            cutoff := entry.deadline;
            IF day_key IS NOT NULL THEN cutoff := LEAST(cutoff, ((day_key + 1)::TIMESTAMP AT TIME ZONE 'UTC')); END IF;
            INSERT INTO private.mission_runs(mission_id,game_system_id,objectives,deadline,period,accepted_at)
            VALUES (p_mission,p_system,entry.objectives,cutoff,day_key,clock_timestamp())
            RETURNING * INTO attempt;
        ELSE
            UPDATE private.mission_runs SET revision=revision+1 WHERE id=attempt.id RETURNING * INTO attempt;
        END IF;
        INSERT INTO private.mission_participants(run_id,game_system_id,character_id) VALUES (attempt.id,p_system,p_character);
    ELSE
        IF p_run IS NULL OR p_character IS NOT NULL OR p_revision IS NULL OR p_revision < 1 THEN RETURN '{"status":"invalid_input"}'; END IF;
        SELECT * INTO attempt FROM private.mission_runs WHERE mission_id = p_mission AND id = p_run FOR UPDATE;
        IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
        prior_state := private.mission_state(attempt, clock_timestamp());
        IF attempt.revision <> p_revision THEN RETURN '{"status":"conflict"}'; END IF;
        IF prior_state NOT IN ('accepted','in_progress','awaiting_review') OR (p_action = 'complete' AND prior_state <> 'awaiting_review')
            THEN RETURN '{"status":"unavailable"}'; END IF;
        next_state := CASE p_action WHEN 'complete' THEN 'completed' WHEN 'fail' THEN 'failed' ELSE 'cancelled' END;
        UPDATE private.mission_runs SET state=next_state, revision=revision+1, resolved_at=clock_timestamp()
        WHERE id=p_run RETURNING * INTO attempt;
        PERFORM private.write_system_audit(p_system,'resolve_mission','mission_run',attempt.id,
            jsonb_build_object('state',prior_state,'revision',p_revision),
            jsonb_build_object('state',attempt.state,'revision',attempt.revision));
    END IF;
    RETURN jsonb_build_object('status','ok','run_id',attempt.id,'revision',attempt.revision,'state',attempt.state);
END;
$$;

CREATE FUNCTION private.progress_mission_runs(p_character UUID, p_source TEXT, p_key TEXT,
    p_request UUID, p_stamp TIMESTAMPTZ, p_targeted BOOLEAN) RETURNS VOID
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    attempt private.mission_runs;
    objective JSONB;
    position INTEGER;
    current_count INTEGER;
    subject public.characters;
BEGIN
    IF NOT EXISTS (SELECT FROM private.mission_participants WHERE character_id = p_character AND joined_at <= p_stamp) THEN RETURN; END IF;
    SELECT * INTO subject FROM public.characters WHERE id = p_character AND status = 'active';
    IF NOT FOUND OR NOT private.mission_member(subject.game_system_id, subject.user_id) THEN RETURN; END IF;

    FOR attempt IN
        SELECT r.* FROM private.mission_runs r JOIN private.mission_participants p ON p.run_id = r.id
        WHERE p.character_id = p_character AND p.joined_at <= p_stamp
            AND r.game_system_id = subject.game_system_id AND r.state IN ('accepted','in_progress')
            AND (r.deadline IS NULL OR p_stamp < r.deadline)
        ORDER BY r.id FOR UPDATE OF r
    LOOP
        SELECT o.value, o.ordinality, (SELECT count(*) FROM private.mission_credits c WHERE c.run_id=attempt.id AND c.objective=o.ordinality)
        INTO objective, position, current_count
        FROM jsonb_array_elements(attempt.objectives) WITH ORDINALITY o(value,ordinality)
        WHERE (SELECT count(*) FROM private.mission_credits c WHERE c.run_id=attempt.id AND c.objective=o.ordinality)
            < (o.value->>'required')::INTEGER
        ORDER BY o.ordinality LIMIT 1;
        IF NOT FOUND OR objective->>'source' <> p_source OR lower(objective->>'key') <> p_key
            OR ((objective->>'targeted')::BOOLEAN AND NOT p_targeted)
            OR EXISTS (SELECT FROM private.mission_credits c
                WHERE c.run_id=attempt.id AND c.objective<position AND c.occurred_at>p_stamp)
            THEN CONTINUE; END IF;
        INSERT INTO private.mission_credits(run_id,mission_id,objective,source,character_id,request_id,occurred_at)
        VALUES (attempt.id,attempt.mission_id,position,p_source,p_character,p_request,p_stamp)
        ON CONFLICT DO NOTHING;
        IF NOT FOUND THEN CONTINUE; END IF;
        UPDATE private.mission_runs
        SET state = CASE WHEN position = jsonb_array_length(attempt.objectives)
                         AND current_count + 1 = (objective->>'required')::INTEGER
                    THEN 'awaiting_review' ELSE 'in_progress' END,
            revision = revision + 1
        WHERE id = attempt.id;
    END LOOP;
END;
$$;

CREATE FUNCTION private.apply_mission_source() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    execution private.character_sheet_action_executions;
BEGIN
    IF TG_TABLE_NAME = 'character_rule_events' THEN
        PERFORM private.progress_mission_runs(NEW.character_id,'rule_event',NEW.event_key,NEW.request_id,NEW.occurred_at,false);
    ELSIF TG_TABLE_NAME = 'character_sheet_action_executions' THEN
        -- The public action sets the validated target on its execution after the initial INSERT.
        SELECT * INTO execution FROM private.character_sheet_action_executions
        WHERE character_id=NEW.character_id AND request_id=NEW.request_id;
        IF FOUND THEN
            PERFORM private.progress_mission_runs(execution.character_id,'action',execution.action_key,
                execution.request_id,execution.executed_at,execution.target IS NOT NULL);
        END IF;
    ELSIF NEW.status = 'registered' AND NEW.attendance = 'present'
        AND (TG_OP = 'INSERT' OR OLD.status <> NEW.status OR OLD.attendance <> NEW.attendance) THEN
        IF EXISTS (SELECT FROM public.characters WHERE id = NEW.character_id AND game_system_id = NEW.game_system_id AND user_id = NEW.user_id) THEN
            PERFORM private.progress_mission_runs(NEW.character_id,'attendance',NEW.event_id::TEXT,NEW.event_id,NEW.updated_at,false);
        END IF;
    END IF;
    RETURN NULL;
END;
$$;
CREATE TRIGGER mission_rule_event_credit AFTER INSERT ON private.character_rule_events
FOR EACH ROW EXECUTE FUNCTION private.apply_mission_source();
CREATE CONSTRAINT TRIGGER mission_action_credit AFTER INSERT ON private.character_sheet_action_executions
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.apply_mission_source();
CREATE TRIGGER mission_attendance_credit AFTER INSERT OR UPDATE OF status,attendance ON private.system_event_registrations
FOR EACH ROW EXECUTE FUNCTION private.apply_mission_source();

CREATE FUNCTION public.read_system_missions(p_system UUID, p_character UUID DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    managing BOOLEAN := p_character IS NULL;
    stamp TIMESTAMPTZ := statement_timestamp();
    entries JSONB;
    runs JSONB;
    options JSONB := '{}'::JSONB;
BEGIN
    IF NOT private.mission_member(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF managing THEN
        IF NOT EXISTS (SELECT FROM public.game_systems WHERE id = p_system AND owner_user_id = actor)
            THEN RETURN '{"status":"forbidden"}'; END IF;
    ELSIF NOT EXISTS (
        SELECT FROM public.characters WHERE id = p_character AND user_id = actor
            AND game_system_id = p_system AND status = 'active'
    ) THEN RETURN '{"status":"not_found"}'; END IF;

    SELECT COALESCE(jsonb_agg(
        (to_jsonb(m) - 'game_system_id') || jsonb_build_object(
            'location_name', CASE WHEN managing OR private.chat_permission(m.location_id,'view') THEN room.name END,
            'location_id', CASE WHEN managing OR private.chat_permission(m.location_id,'view') THEN m.location_id END,
            'npc_name', CASE WHEN managing OR npc.visibility = 'members' AND NOT npc.archived THEN npc.name END,
            'npc_id', CASE WHEN managing OR npc.visibility = 'members' AND NOT npc.archived THEN m.npc_id END,
            'dependencies', CASE WHEN managing THEN to_jsonb(m.dependencies) ELSE '[]'::JSONB END
        ) ORDER BY m.title,m.id
    ), '[]') INTO entries
    FROM private.missions m LEFT JOIN public.chats room ON room.id = m.location_id
    LEFT JOIN private.entity_templates npc ON npc.id = m.npc_id
    WHERE m.game_system_id = p_system AND (managing OR
        (m.active AND m.visibility = 'members' AND (m.deadline IS NULL OR m.deadline > stamp))
        OR EXISTS (
            SELECT FROM private.mission_runs r JOIN private.mission_participants p ON p.run_id = r.id
            WHERE r.mission_id = m.id AND p.character_id = p_character
        ));

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',r.id,'mission_id',r.mission_id,'state',private.mission_state(r,stamp),'revision',r.revision,
        'deadline',r.deadline,'accepted_at',r.accepted_at,'period',r.period,
        'participants', CASE WHEN managing THEN COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.character_name) ORDER BY c.character_name,c.id)
            FROM private.mission_participants p JOIN public.characters c ON c.id=p.character_id WHERE p.run_id=r.id
        ),'[]'::JSONB) ELSE '[]'::JSONB END,
        'objectives', (
            SELECT jsonb_agg(o.value || jsonb_build_object('progress',(
                SELECT count(*) FROM private.mission_credits c WHERE c.run_id=r.id AND c.objective=o.ordinality
            )) ORDER BY o.ordinality) FROM jsonb_array_elements(r.objectives) WITH ORDINALITY o(value,ordinality)
        )
    ) ORDER BY r.accepted_at DESC,r.id), '[]') INTO runs
    FROM private.mission_runs r WHERE r.game_system_id=p_system AND (managing OR EXISTS (
        SELECT FROM private.mission_participants p WHERE p.run_id=r.id AND p.character_id=p_character
    ));

    IF managing THEN
        SELECT jsonb_build_object(
            'characters',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'name',character_name) ORDER BY character_name,id)
                FROM public.characters c WHERE c.game_system_id=p_system AND c.status='active' AND private.mission_member(p_system,c.user_id)),'[]'),
            'locations',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name,id)
                FROM public.chats WHERE game_system_id=p_system AND status='active'),'[]'),
            'npcs',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name) ORDER BY name,id)
                FROM private.entity_templates WHERE game_system_id=p_system AND kind='npc' AND NOT archived),'[]'),
            'events',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'name',title) ORDER BY starts_at DESC,id)
                FROM public.game_system_events WHERE game_system_id=p_system AND status<>'cancelled'),'[]'),
            'actions',COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.key) FROM (
                SELECT DISTINCT ON (a->>'key') a->>'key' AS key, a->>'label' AS label,
                    COALESCE((a->>'requires_target')::BOOLEAN,false) AS targeted
                FROM private.sheet_publications s CROSS JOIN LATERAL jsonb_array_elements(s.definition->'actions') a
                WHERE s.game_system_id=p_system ORDER BY a->>'key',s.revision DESC
            ) d),'[]'),
            'rule_events',COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.key) FROM (
                SELECT DISTINCT ON (a->>'key') a->>'key' AS key, a->>'label' AS label
                FROM private.sheet_publications s CROSS JOIN LATERAL jsonb_array_elements(s.definition->'rule_events') a
                WHERE s.game_system_id=p_system ORDER BY a->>'key',s.revision DESC
            ) d),'[]')
        ) INTO options;
    END IF;
    RETURN jsonb_build_object('status','ok','missions',entries,'runs',runs,'options',options);
END;
$$;

REVOKE ALL ON FUNCTION private.mission_member(UUID,UUID), private.mission_state(private.mission_runs,TIMESTAMPTZ),
    private.mission_objectives(UUID,JSONB), private.progress_mission_runs(UUID,TEXT,TEXT,UUID,TIMESTAMPTZ,BOOLEAN),
    private.apply_mission_source() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_system_mission(UUID,JSONB), public.transition_system_mission(UUID,TEXT,UUID,UUID,UUID,INTEGER),
    public.read_system_missions(UUID,UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_system_mission(UUID,JSONB), public.transition_system_mission(UUID,TEXT,UUID,UUID,UUID,INTEGER),
    public.read_system_missions(UUID,UUID) TO authenticated;

COMMIT;
