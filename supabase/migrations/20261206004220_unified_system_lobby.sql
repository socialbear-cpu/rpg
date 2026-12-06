BEGIN;

-- Production's voice rollout has scoped compatibility guards; staging uses the
-- newer global guards. Reuse either contract without replaying security history.
DO $$ BEGIN
  IF to_regprocedure('private.active_user_id()') IS NULL AND to_regprocedure('private.voice_lobby_user_id()') IS NULL THEN
    RAISE EXCEPTION 'Missing active-account guard: apply the voice lobby prerequisites first';
  END IF;
  IF to_regprocedure('private.consume_transaction_quota(text)') IS NULL AND to_regprocedure('private.voice_lobby_consume_quota(text)') IS NULL THEN
    RAISE EXCEPTION 'Missing guarded write quota: apply the voice lobby prerequisites first';
  END IF;
END $$;

CREATE FUNCTION private.system_lobby_user_id() RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user UUID;
BEGIN
  IF to_regprocedure('private.active_user_id()') IS NOT NULL THEN
    EXECUTE 'SELECT private.active_user_id()' INTO v_user;
  ELSE
    EXECUTE 'SELECT private.voice_lobby_user_id()' INTO v_user;
  END IF;
  RETURN v_user;
END;
$$;
REVOKE ALL ON FUNCTION private.system_lobby_user_id() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.system_lobby_consume_quota(p_bucket TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF to_regprocedure('private.consume_transaction_quota(text)') IS NOT NULL THEN
    EXECUTE 'SELECT private.consume_transaction_quota($1)' USING p_bucket;
  ELSE
    EXECUTE 'SELECT private.voice_lobby_consume_quota($1)' USING p_bucket;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.system_lobby_consume_quota(TEXT) FROM PUBLIC, anon, authenticated;

-- Separate presentation metadata: existing chat authorization and messages stay unchanged.
CREATE TABLE private.lobby_room_settings (
  chat_id UUID PRIMARY KEY REFERENCES public.chats(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'locality' CHECK (kind IN ('locality', 'arena', 'table')),
  featured BOOLEAN NOT NULL DEFAULT false
);
ALTER TABLE private.lobby_room_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.lobby_room_settings FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.system_lobby_room(p_room UUID, p_character UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('chat', private.chat_info(c.id, p_character),
    'kind', COALESCE(l.kind, 'locality'), 'featured', COALESCE(l.featured, false),
    'host_name', COALESCE(p.display_name, p.username, 'Mestre'))
  FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id = c.id
  LEFT JOIN public.user_profiles p ON p.user_id = c.owner_user_id
  WHERE c.id = p_room;
$$;
REVOKE ALL ON FUNCTION private.system_lobby_room(UUID, UUID) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.system_lobby(p_action TEXT, p_system UUID, p_character UUID, p_room UUID, p_payload JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := (SELECT private.system_lobby_user_id());
  v_owner BOOLEAN; v_text BOOLEAN; v_id UUID; v_kind TEXT; v_max INTEGER;
  v_message public.system_lobby_messages%ROWTYPE;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.game_systems s JOIN public.game_system_memberships m ON m.game_system_id = s.id
    WHERE s.id = p_system AND s.is_active AND m.user_id = v_user
  ) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system AND user_id = v_user AND status = 'active')
  THEN RETURN jsonb_build_object('status', 'invalid_character'); END IF;
  SELECT m.role = 'owner', 'text' = ANY(s.play_mode) INTO v_owner, v_text
    FROM public.game_system_memberships m JOIN public.game_systems s ON s.id = m.game_system_id
    WHERE m.game_system_id = p_system AND m.user_id = v_user;

  IF p_action = 'lobby' THEN
    RETURN jsonb_build_object('status', 'ok', 'can_manage', v_owner,
      'rooms', COALESCE((SELECT jsonb_agg(private.system_lobby_room(c.id, p_character)
        ORDER BY COALESCE(l.featured, false) DESC, c.name, c.id)
        FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id = c.id
        WHERE c.game_system_id = p_system AND c.status = 'active'
        AND NOT EXISTS (SELECT 1 FROM public.voice_tables v WHERE v.chat_id = c.id)
        AND (private.chat_permission(c.id, 'view') OR private.can_manage_chat(c.id))), '[]'::jsonb),
      'messages', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'character_id', m.character_id,
        'character_name', ch.character_name, 'content', m.content, 'created_at', m.created_at) ORDER BY m.created_at, m.id)
        FROM (SELECT * FROM public.system_lobby_messages WHERE game_system_id = p_system ORDER BY created_at DESC, id DESC LIMIT 100) m
        JOIN public.characters ch ON ch.id = m.character_id), '[]'::jsonb));
  END IF;

  IF p_action = 'send' THEN
    IF jsonb_typeof(p_payload->'content') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'content')) NOT BETWEEN 1 AND 2000
    THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
    PERFORM private.system_lobby_consume_quota('messages');
    INSERT INTO public.system_lobby_messages(game_system_id, character_id, content)
      VALUES(p_system, p_character, btrim(p_payload->>'content')) RETURNING * INTO v_message;
    RETURN jsonb_build_object('status', 'ok', 'message', jsonb_build_object('id', v_message.id, 'character_id', p_character,
      'character_name', (SELECT character_name FROM public.characters WHERE id = p_character), 'content', v_message.content, 'created_at', v_message.created_at));
  END IF;

  IF p_action NOT IN ('create', 'configure') OR p_action IS NULL THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
  IF v_owner IS NOT TRUE OR v_text IS NOT TRUE THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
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
  RETURN jsonb_build_object('status', 'ok', 'room', private.system_lobby_room(v_id, p_character));
END;
$$;
REVOKE ALL ON FUNCTION private.system_lobby(TEXT, UUID, UUID, UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.system_lobby(TEXT, UUID, UUID, UUID, JSONB) TO authenticated;

CREATE FUNCTION public.system_lobby(p_action TEXT, p_system UUID, p_character UUID, p_room UUID DEFAULT NULL, p_payload JSONB DEFAULT '{}') RETURNS JSONB
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT private.system_lobby(p_action, p_system, p_character, p_room, p_payload);
$$;
REVOKE ALL ON FUNCTION public.system_lobby(TEXT, UUID, UUID, UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.system_lobby(TEXT, UUID, UUID, UUID, JSONB) TO authenticated;
COMMIT;
