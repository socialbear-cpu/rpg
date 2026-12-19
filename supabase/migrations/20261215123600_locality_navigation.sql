BEGIN;

CREATE TABLE private.locality_navigation (
    room_id UUID PRIMARY KEY,
    game_system_id UUID NOT NULL,
    parent_id UUID,
    secret BOOLEAN NOT NULL,
    minimum_level INTEGER CHECK (minimum_level >= 1),
    entry_mode TEXT NOT NULL CHECK (entry_mode IN ('free','connected')),
    map_x INTEGER CHECK (map_x BETWEEN 0 AND 100),
    map_y INTEGER CHECK (map_y BETWEEN 0 AND 100),
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (parent_id IS DISTINCT FROM room_id),
    CHECK ((map_x IS NULL) = (map_y IS NULL)),
    FOREIGN KEY (room_id,game_system_id) REFERENCES public.chats(id,game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id,game_system_id) REFERENCES public.chats(id,game_system_id)
        ON DELETE SET NULL (parent_id)
);
CREATE INDEX locality_navigation_parent_idx ON private.locality_navigation(parent_id) WHERE parent_id IS NOT NULL;

CREATE TABLE private.locality_routes (
    game_system_id UUID NOT NULL,
    from_id UUID NOT NULL,
    to_id UUID NOT NULL,
    PRIMARY KEY (from_id,to_id),
    CHECK (from_id <> to_id),
    FOREIGN KEY (from_id,game_system_id) REFERENCES public.chats(id,game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (to_id,game_system_id) REFERENCES public.chats(id,game_system_id) ON DELETE CASCADE
);
CREATE INDEX locality_routes_destination_idx ON private.locality_routes(to_id);

CREATE TABLE private.character_locality_positions (
    character_id UUID PRIMARY KEY,
    game_system_id UUID NOT NULL,
    room_id UUID,
    FOREIGN KEY (character_id,game_system_id) REFERENCES public.characters(id,game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (room_id,game_system_id) REFERENCES public.chats(id,game_system_id) ON DELETE SET NULL (room_id)
);
ALTER TABLE private.locality_navigation ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.locality_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.character_locality_positions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.locality_navigation, private.locality_routes, private.character_locality_positions
    FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.locality_member(p_system UUID,p_actor UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT private.system_entry_allowed(p_system,p_actor) AND EXISTS (
        SELECT FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=p_actor AND status='active'
    );
$$;
CREATE FUNCTION private.locality_text_room(p_system UUID,p_room UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT EXISTS (SELECT FROM public.chats c WHERE c.id=p_room AND c.game_system_id=p_system)
       AND NOT EXISTS (SELECT FROM public.voice_tables v WHERE v.chat_id=p_room);
$$;

-- Apply secrecy at the existing permission boundary used by listings, chat, images and related content.
DO $$
DECLARE
    definition TEXT := pg_get_functiondef('private.chat_permission(uuid,text)'::regprocedure);
    anchor TEXT := ' AND (COALESCE(l.is_visible,true) OR m.role IN (''owner'',''mod''))';
BEGIN
    IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Could not extend locality visibility'; END IF;
    EXECUTE replace(definition,anchor,anchor || $guard$
 AND (m.role IN ('owner','mod') OR u.can_view IS TRUE OR NOT EXISTS (
     SELECT FROM private.locality_navigation secret_room WHERE secret_room.room_id=c.id AND secret_room.secret
 ))
$guard$);
END;
$$;

CREATE FUNCTION private.locality_invitation_visible(p_room UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
    SELECT NOT EXISTS (
        SELECT FROM private.locality_navigation n WHERE n.room_id=p_room AND n.secret
    ) OR private.chat_permission(p_room,'view');
$$;
REVOKE ALL ON FUNCTION private.locality_invitation_visible(UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.locality_invitation_visible(UUID) TO authenticated;

ALTER POLICY rpg_invitations_read_participant ON public.rpg_invitations TO authenticated USING (
    private.locality_invitation_visible(chat_id) AND (
        inviter_user_id=auth.uid() OR invitee_user_id=auth.uid()
        OR (status='pending_owner_approval' AND private.has_system_role(game_system_id,ARRAY['owner']))
    )
);

DO $$
DECLARE
    listing TEXT := pg_get_functiondef('public.list_my_social_invitations()'::regprocedure);
    response TEXT := pg_get_functiondef('private.respond_rpg_invitation(uuid,text,uuid)'::regprocedure);
    approvals TEXT := 'i.status = ''pending_owner_approval'' AND';
    invites TEXT := 'i.invitee_user_id = v_user_id AND (';
    lookup TEXT := 'SELECT * INTO v_invitation FROM public.rpg_invitations WHERE id = p_invitation_id FOR UPDATE;';
BEGIN
    IF strpos(listing,approvals)=0 OR strpos(listing,invites)=0 OR strpos(response,lookup)=0
        THEN RAISE EXCEPTION 'Could not bind locality invitation visibility'; END IF;
    listing := replace(listing,approvals,approvals || ' private.locality_invitation_visible(i.chat_id) AND');
    EXECUTE replace(listing,invites,'i.invitee_user_id = v_user_id AND private.locality_invitation_visible(i.chat_id) AND (');
    EXECUTE replace(response,lookup,replace(lookup,'WHERE id = p_invitation_id',
        'WHERE id = p_invitation_id AND private.locality_invitation_visible(chat_id)'));
END;
$$;

CREATE FUNCTION private.locality_entry_status(p_system UUID,p_character UUID,p_room UUID,p_current UUID) RETURNS TEXT
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
    place private.locality_navigation;
    level_value BIGINT;
BEGIN
    IF NOT private.chat_permission(p_room,'view') THEN RETURN 'not_found'; END IF;
    IF NOT private.chat_permission(p_room,'enter') THEN RETURN 'forbidden'; END IF;
    SELECT * INTO place FROM private.locality_navigation WHERE room_id=p_room AND game_system_id=p_system;
    IF place.minimum_level IS NOT NULL THEN
        SELECT (private.progression_values(v.rule,COALESCE((
            SELECT sum(x.amount) FROM public.character_xp_ledger x WHERE x.character_id=p_character AND x.game_system_id=p_system
        ),0))->>'level')::BIGINT INTO level_value
        FROM public.characters c JOIN private.progression_versions v ON v.id=c.progression_version_id
        WHERE c.id=p_character AND c.game_system_id=p_system AND v.game_system_id=p_system;
        IF COALESCE(level_value,0)<place.minimum_level THEN RETURN 'level_required'; END IF;
    END IF;
    IF place.entry_mode='connected' AND p_current IS DISTINCT FROM p_room AND (
        NOT private.chat_permission(p_current,'view') OR NOT EXISTS (
            SELECT FROM private.locality_routes route
            JOIN public.chats from_room ON from_room.id=route.from_id
            LEFT JOIN private.lobby_room_settings settings ON settings.chat_id=from_room.id
            WHERE route.game_system_id=p_system AND route.from_id=p_current AND route.to_id=p_room
              AND from_room.status='active' AND NOT COALESCE(settings.is_archived,false)
        )
    ) THEN RETURN 'route_required'; END IF;
    RETURN 'ok';
END;
$$;

CREATE FUNCTION private.record_locality_arrival(p_system UUID,p_character UUID,p_room UUID) RETURNS VOID
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
    previous_room UUID;
BEGIN
    IF NOT private.locality_text_room(p_system,p_room) THEN RETURN; END IF;
    -- Joins already lock their destination. Serialize the character across different destinations.
    INSERT INTO private.character_locality_positions(character_id,game_system_id)
    VALUES (p_character,p_system) ON CONFLICT (character_id) DO NOTHING;
    SELECT room_id INTO previous_room FROM private.character_locality_positions WHERE character_id=p_character FOR UPDATE;
    IF private.locality_entry_status(p_system,p_character,p_room,previous_room)<>'ok'
        THEN RAISE EXCEPTION 'room_forbidden' USING ERRCODE='P0001'; END IF;
    UPDATE private.character_locality_positions SET room_id=p_room WHERE character_id=p_character;
END;
$$;

-- This guard is shared by ordinary joins and invitation acceptance.
DO $$
DECLARE
    definition TEXT := pg_get_functiondef('private.guard_chat_admission()'::regprocedure);
    member_anchor TEXT := ' IF EXISTS(SELECT 1 FROM public.chat_members WHERE chat_id=NEW.chat_id AND character_id=NEW.character_id) THEN RETURN NULL; END IF;';
    finish_anchor TEXT := ' NEW.game_system_id := v_room.game_system_id;';
BEGIN
    IF strpos(definition,member_anchor)=0 OR strpos(definition,finish_anchor)=0
        THEN RAISE EXCEPTION 'Could not bind locality admission'; END IF;
    definition := replace(definition,member_anchor,$guard$
 IF EXISTS(SELECT 1 FROM public.chat_members WHERE chat_id=NEW.chat_id AND character_id=NEW.character_id) THEN
  IF EXISTS(SELECT FROM private.locality_navigation n WHERE n.room_id=NEW.chat_id AND
      (n.entry_mode='connected' OR n.minimum_level IS NOT NULL OR n.secret))
     OR (private.chat_permission(NEW.chat_id,'view') AND private.chat_permission(NEW.chat_id,'enter')) THEN
      PERFORM private.record_locality_arrival(v_room.game_system_id,NEW.character_id,NEW.chat_id);
  END IF;
  RETURN NULL;
 END IF;
$guard$);
    EXECUTE replace(definition,finish_anchor,$guard$
 PERFORM private.record_locality_arrival(v_room.game_system_id,NEW.character_id,NEW.chat_id);
$guard$ || finish_anchor);
END;
$$;

CREATE FUNCTION public.save_locality_navigation(p_system UUID,p_room UUID,p_input JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    entry private.locality_navigation;
    parent_value UUID;
    level_value INTEGER;
    x_value INTEGER;
    y_value INTEGER;
    destinations UUID[];
    expected INTEGER;
    result_revision INTEGER;
BEGIN
    IF NOT private.locality_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system AND owner_user_id=actor FOR NO KEY UPDATE;
    IF NOT FOUND OR NOT private.locality_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF NOT private.locality_text_room(p_system,p_room) THEN RETURN '{"status":"not_found"}'; END IF;
    IF jsonb_typeof(p_input) IS DISTINCT FROM 'object'
        OR NOT p_input ?& ARRAY['parent_id','secret','minimum_level','entry_mode','map_x','map_y','connections','expected_revision']
        OR p_input-ARRAY['parent_id','secret','minimum_level','entry_mode','map_x','map_y','connections','expected_revision'] <> '{}'::JSONB
        OR jsonb_typeof(p_input->'secret') IS DISTINCT FROM 'boolean'
        OR jsonb_typeof(p_input->'parent_id') NOT IN ('null','string')
        OR COALESCE(p_input->>'entry_mode','') NOT IN ('free','connected')
        OR jsonb_typeof(p_input->'expected_revision') IS DISTINCT FROM 'number'
        OR COALESCE(p_input->>'expected_revision','') !~ '^[0-9]{1,9}$'
        OR jsonb_typeof(p_input->'connections') IS DISTINCT FROM 'array'
        OR EXISTS (
            SELECT FROM jsonb_each(p_input) e WHERE e.key IN ('minimum_level','map_x','map_y')
            AND e.value <> 'null' AND (jsonb_typeof(e.value)<>'number' OR (e.value #>> '{}') !~ '^[0-9]{1,10}$')
        ) THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF jsonb_array_length(p_input->'connections')>50 THEN RETURN '{"status":"invalid_input"}'; END IF;

    SELECT * INTO entry FROM private.locality_navigation WHERE room_id=p_room AND game_system_id=p_system;
    expected := (p_input->>'expected_revision')::INTEGER;
    IF COALESCE(entry.revision,0)<>expected THEN RETURN '{"status":"conflict"}'; END IF;
    parent_value := (p_input->>'parent_id')::UUID;
    level_value := (p_input->>'minimum_level')::INTEGER;
    x_value := (p_input->>'map_x')::INTEGER;
    y_value := (p_input->>'map_y')::INTEGER;
    SELECT ARRAY(SELECT DISTINCT value::UUID FROM jsonb_array_elements_text(p_input->'connections')) INTO destinations;
    IF parent_value=p_room OR p_room=ANY(destinations) OR level_value=0 OR (x_value IS NULL)<>(y_value IS NULL)
        OR x_value NOT BETWEEN 0 AND 100 OR y_value NOT BETWEEN 0 AND 100
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF (parent_value IS NOT NULL AND NOT private.locality_text_room(p_system,parent_value)) OR EXISTS (
        SELECT FROM unnest(destinations) route(id) WHERE NOT private.locality_text_room(p_system,route.id)
    ) THEN RETURN '{"status":"not_found"}'; END IF;
    IF EXISTS (
        WITH RECURSIVE ancestry(id) AS (
            SELECT parent_value
            UNION SELECT n.parent_id FROM ancestry a JOIN private.locality_navigation n ON n.room_id=a.id
            WHERE n.game_system_id=p_system AND n.parent_id IS NOT NULL
        ) SELECT FROM ancestry WHERE id=p_room
    ) THEN RETURN '{"status":"cycle"}'; END IF;

    INSERT INTO private.locality_navigation AS n(room_id,game_system_id,parent_id,secret,minimum_level,entry_mode,map_x,map_y)
    VALUES (p_room,p_system,parent_value,(p_input->>'secret')::BOOLEAN,level_value,p_input->>'entry_mode',x_value,y_value)
    ON CONFLICT(room_id) DO UPDATE SET parent_id=EXCLUDED.parent_id,secret=EXCLUDED.secret,minimum_level=EXCLUDED.minimum_level,
        entry_mode=EXCLUDED.entry_mode,map_x=EXCLUDED.map_x,map_y=EXCLUDED.map_y,revision=n.revision+1
    RETURNING revision INTO result_revision;
    DELETE FROM private.locality_routes WHERE game_system_id=p_system AND from_id=p_room AND NOT (to_id=ANY(destinations));
    INSERT INTO private.locality_routes(game_system_id,from_id,to_id)
    SELECT p_system,p_room,id FROM unnest(destinations) route(id) ON CONFLICT DO NOTHING;
    PERFORM private.write_system_audit(p_system,'save_locality_navigation','locality',p_room,
        jsonb_build_object('revision',expected),jsonb_build_object('revision',result_revision));
    RETURN jsonb_build_object('status','ok','id',p_room,'revision',result_revision);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN '{"status":"invalid_input"}';
END;
$$;

CREATE FUNCTION public.read_locality_navigation(p_system UUID,p_character UUID DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    managing BOOLEAN := p_character IS NULL;
    current_room UUID;
    rooms JSONB;
BEGIN
    IF NOT private.locality_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF managing THEN
        IF NOT EXISTS (SELECT FROM public.game_systems WHERE id=p_system AND owner_user_id=actor)
            THEN RETURN '{"status":"forbidden"}'; END IF;
    ELSIF NOT EXISTS (SELECT FROM public.characters WHERE id=p_character AND game_system_id=p_system
        AND user_id=actor AND status='active') THEN RETURN '{"status":"not_found"}'; END IF;

    SELECT p.room_id INTO current_room FROM private.character_locality_positions p
    JOIN public.chats c ON c.id=p.room_id LEFT JOIN private.lobby_room_settings settings ON settings.chat_id=c.id
    WHERE p.character_id=p_character AND p.game_system_id=p_system AND c.status='active'
        AND NOT COALESCE(settings.is_archived,false) AND private.chat_permission(c.id,'view');

    WITH visible AS MATERIALIZED (
        SELECT c.id,c.name,n.parent_id,n.map_x,n.map_y,COALESCE(n.revision,0) revision,
            COALESCE(n.entry_mode,'free') entry_mode,n.minimum_level,COALESCE(n.secret,false) secret,
            COALESCE(settings.sort_order,0) sort_order,
            (c.status<>'active' OR COALESCE(settings.is_archived,false)) archived
        FROM public.chats c LEFT JOIN private.lobby_room_settings settings ON settings.chat_id=c.id
        LEFT JOIN private.locality_navigation n ON n.room_id=c.id
        WHERE c.game_system_id=p_system AND NOT EXISTS (SELECT FROM public.voice_tables v WHERE v.chat_id=c.id)
            AND (managing OR (c.status='active' AND NOT COALESCE(settings.is_archived,false) AND private.chat_permission(c.id,'view')))
    )
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',n.id,'name',n.name,'parent_id',parent.id,'map_x',n.map_x,'map_y',n.map_y,'revision',n.revision,
        'entry_mode',n.entry_mode,'minimum_level',n.minimum_level,'secret',CASE WHEN managing THEN n.secret END,'archived',n.archived,
        'entry_status',CASE WHEN NOT managing THEN private.locality_entry_status(p_system,p_character,n.id,current_room) END,
        'connections',COALESCE((
            SELECT jsonb_agg(dest.id ORDER BY dest.name,dest.id)
            FROM private.locality_routes r JOIN visible dest ON dest.id=r.to_id
            WHERE r.game_system_id=p_system AND r.from_id=n.id
        ),'[]'::JSONB)
    ) ORDER BY n.sort_order,n.name,n.id),'[]') INTO rooms
    FROM visible n LEFT JOIN visible parent ON parent.id=n.parent_id;
    RETURN jsonb_build_object('status','ok','rooms',rooms,'current_room_id',current_room);
END;
$$;

CREATE FUNCTION public.move_character_locality(p_system UUID,p_character UUID,p_room UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    current_room UUID;
    entry_status TEXT;
    joined JSONB;
BEGIN
    IF NOT private.locality_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF NOT private.locality_text_room(p_system,p_room) OR NOT EXISTS (
        SELECT FROM public.characters WHERE id=p_character AND game_system_id=p_system AND user_id=actor AND status='active'
    ) THEN RETURN '{"status":"not_found"}'; END IF;
    SELECT room_id INTO current_room FROM private.character_locality_positions WHERE character_id=p_character AND game_system_id=p_system;
    entry_status := private.locality_entry_status(p_system,p_character,p_room,current_room);
    IF entry_status<>'ok' THEN RETURN jsonb_build_object('status',entry_status); END IF;

    joined := public.room_operation('join',p_room,p_character,'{}');
    IF joined->>'status'='ok' THEN RETURN jsonb_build_object('status','ok','room_id',p_room); END IF;
    IF joined->>'status' IN ('forbidden','not_found','room_full')
        THEN RETURN jsonb_build_object('status',joined->>'status'); END IF;
    RETURN '{"status":"not_found"}';
END;
$$;

REVOKE ALL ON FUNCTION private.locality_member(UUID,UUID),private.locality_text_room(UUID,UUID),
    private.locality_entry_status(UUID,UUID,UUID,UUID),private.record_locality_arrival(UUID,UUID,UUID)
    FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.save_locality_navigation(UUID,UUID,JSONB),public.read_locality_navigation(UUID,UUID),
    public.move_character_locality(UUID,UUID,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_locality_navigation(UUID,UUID,JSONB),public.read_locality_navigation(UUID,UUID),
    public.move_character_locality(UUID,UUID,UUID) TO authenticated;

COMMIT;
