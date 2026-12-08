BEGIN;
-- Administrative entry point: no character identity; retain existing participant RPCs.
CREATE FUNCTION private.manage_system_localities(p_action TEXT, p_system UUID, p_room UUID, p_payload JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := (SELECT private.system_lobby_user_id());
  v_owner BOOLEAN; v_text BOOLEAN; v_id UUID; v_kind TEXT; v_max INTEGER;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.game_systems s JOIN public.game_system_memberships m ON m.game_system_id = s.id
    WHERE s.id = p_system AND s.is_active AND m.user_id = v_user
  ) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
  SELECT m.role = 'owner', 'text' = ANY(s.play_mode) INTO v_owner, v_text
    FROM public.game_system_memberships m JOIN public.game_systems s ON s.id = m.game_system_id
    WHERE m.game_system_id = p_system AND m.user_id = v_user FOR SHARE OF m, s;

  IF v_owner IS NOT TRUE OR v_text IS NOT TRUE THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
  IF p_action = 'list' THEN
    RETURN jsonb_build_object('status', 'ok', 'can_manage', v_owner,
      'rooms', COALESCE((SELECT jsonb_agg(private.system_lobby_room(c.id, NULL)
        ORDER BY COALESCE(l.featured, false) DESC, c.name, c.id)
        FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id = c.id
        WHERE c.game_system_id = p_system AND c.status = 'active'
        AND NOT EXISTS (SELECT 1 FROM public.voice_tables v WHERE v.chat_id = c.id)
        AND (private.chat_permission(c.id, 'view') OR private.can_manage_chat(c.id))), '[]'::jsonb),
      'messages', '[]'::jsonb);
  END IF;

  IF p_action NOT IN ('create', 'configure') OR p_action IS NULL THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
  v_kind := p_payload->>'kind';
  IF v_kind IS NULL OR v_kind NOT IN ('locality', 'arena', 'table') OR jsonb_typeof(p_payload->'featured') IS DISTINCT FROM 'boolean'
  THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
  PERFORM private.system_lobby_consume_quota('mutations');

  IF p_action = 'create' THEN
    IF jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 80
      OR jsonb_typeof(p_payload->'description') IS DISTINCT FROM 'string' OR length(p_payload->>'description') > 2000
      OR jsonb_typeof(p_payload->'open_to_members') IS DISTINCT FROM 'boolean'
      OR (p_payload->'max_players' IS NOT NULL AND p_payload->'max_players' <> 'null'::jsonb
        AND (jsonb_typeof(p_payload->'max_players') <> 'number' OR (p_payload->>'max_players') !~ '^[0-9]+$'))
    THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
    IF p_payload->>'max_players' IS NOT NULL THEN
      IF (p_payload->>'max_players')::numeric NOT BETWEEN 1 AND 30 THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
      v_max := (p_payload->>'max_players')::integer;
    END IF;
    INSERT INTO public.chats(game_system_id, owner_user_id, name, description, max_players)
      VALUES(p_system, v_user, btrim(p_payload->>'name'), NULLIF(btrim(p_payload->>'description'), ''), v_max) RETURNING id INTO v_id;
    INSERT INTO public.chat_role_permissions(chat_id, role, can_view, can_enter, can_write)
      VALUES(v_id, 'owner', true, true, true);
    IF (p_payload->>'open_to_members')::boolean THEN
      INSERT INTO public.chat_role_permissions(chat_id, role, can_view, can_enter, can_write)
        SELECT v_id, r, true, true, true FROM unnest(ARRAY['mod', 'user']) r;
    END IF;
  ELSE
    SELECT c.id INTO v_id FROM public.chats c WHERE c.id = p_room AND c.game_system_id = p_system
      AND NOT EXISTS (SELECT 1 FROM public.voice_tables v WHERE v.chat_id = c.id) FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
  END IF;
  INSERT INTO private.lobby_room_settings(chat_id, kind, featured)
    VALUES(v_id, v_kind, (p_payload->>'featured')::boolean)
    ON CONFLICT(chat_id) DO UPDATE SET kind = excluded.kind, featured = excluded.featured;
  RETURN jsonb_build_object('status', 'ok', 'room', private.system_lobby_room(v_id, NULL));
END;
$$;

REVOKE ALL ON FUNCTION private.manage_system_localities(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.manage_system_localities(TEXT,UUID,UUID,JSONB) TO authenticated;
CREATE FUNCTION public.manage_system_localities(p_action TEXT,p_system UUID,p_room UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}') RETURNS JSONB
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
 SELECT private.manage_system_localities(p_action,p_system,p_room,p_payload);
$$;
REVOKE ALL ON FUNCTION public.manage_system_localities(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_system_localities(TEXT,UUID,UUID,JSONB) TO authenticated;
COMMIT;
