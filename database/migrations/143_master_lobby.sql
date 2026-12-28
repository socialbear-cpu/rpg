CREATE TABLE private.master_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 chat_id uuid NOT NULL REFERENCES public.chats ON DELETE CASCADE,
 author uuid NOT NULL, content text NOT NULL CHECK(length(content) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX master_notes_chat ON private.master_notes(chat_id,created_at);
CREATE TABLE private.chat_sessions (
 chat_id uuid PRIMARY KEY REFERENCES public.chats ON DELETE CASCADE,
 phase text NOT NULL CHECK(phase IN ('playing','paused','ended'))
);
REVOKE ALL ON private.master_notes,private.chat_sessions FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.master_session_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM private.chat_sessions WHERE chat_id=NEW.chat_id AND phase<>'playing') THEN
  RAISE EXCEPTION USING ERRCODE='P0143',MESSAGE='session_closed';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.master_session_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER check_master_session BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION private.master_session_guard();

CREATE FUNCTION private.lobby_feed(p_chat uuid,p_character uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 result:=private.room_operation('messages',p_chat,p_character,'{}');
 IF result->>'status' IS DISTINCT FROM 'ok' THEN RETURN result; END IF;
 RETURN jsonb_build_object('status','ok','messages',coalesce((
  SELECT jsonb_agg(row_data ORDER BY stamp,mid) FROM (
   SELECT (m || jsonb_build_object('author_name',coalesce(c.character_name,'Personagem'))) row_data,
    (m->>'created_at')::timestamptz stamp,m->>'id' mid
   FROM jsonb_array_elements(result->'messages') m LEFT JOIN public.characters c ON c.id=(m->>'character_id')::uuid
   UNION ALL
   SELECT jsonb_build_object('id',id,'chat_id',chat_id,'character_id',null,'author_name','Mestre','content',content,'created_at',created_at),created_at,id::text
   FROM private.master_notes WHERE chat_id=p_chat
  ) feed),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION private.lobby_feed(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.lobby_feed(uuid,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.room_operation(p_action text,p_chat uuid,p_character uuid DEFAULT NULL,p_payload jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_action='messages' THEN RETURN private.lobby_feed(p_chat,p_character); END IF;
 RETURN private.room_operation(p_action,p_chat,p_character,p_payload);
EXCEPTION WHEN SQLSTATE 'P0143' THEN RETURN jsonb_build_object('status','session_closed');
END $$;

CREATE FUNCTION private.master_lobby(p_system uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=private.system_lobby_user_id(); selected uuid:=(p_input->>'chat')::uuid;
 action text:=p_input->>'action'; rooms jsonb; note text; result jsonb; title text;
BEGIN
 SELECT s.name INTO title FROM public.game_systems s JOIN public.game_system_memberships m ON m.game_system_id=s.id
 WHERE s.id=p_system AND s.is_active AND m.user_id=actor AND m.role='owner' AND m.status='active';
 IF NOT FOUND THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) ORDER BY c.name,c.id),'[]') INTO rooms
 FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
 WHERE c.game_system_id=p_system AND c.status='active' AND coalesce(l.kind,'locality')='locality'
 AND NOT coalesce(l.is_archived,false) AND NOT EXISTS(SELECT FROM public.voice_tables v WHERE v.chat_id=c.id)
 AND NOT EXISTS(SELECT FROM private.duel_arenas d WHERE d.arena=c.id) AND private.chat_permission(c.id,'view');
 IF action='read' THEN selected:=coalesce(selected,(rooms#>>'{0,id}')::uuid); END IF;
 IF selected IS NULL AND action='read' THEN
  RETURN jsonb_build_object('status','ok','title',title,'rooms',rooms,'chat',null,'members','[]'::jsonb,'messages','[]'::jsonb,'phase','idle');
 END IF;
 IF selected IS NULL OR NOT rooms @> jsonb_build_array(jsonb_build_object('id',selected)) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 PERFORM FROM public.chats WHERE id=selected FOR UPDATE;
 IF action IN ('playing','paused','ended','send') THEN
  IF NOT private.chat_permission(selected,'write') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  PERFORM private.system_lobby_consume_quota('mutations');
  IF action='send' THEN
   note:=btrim(p_input->>'content');
   IF note IS NULL OR length(note) NOT BETWEEN 1 AND 2000 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  ELSE
   INSERT INTO private.chat_sessions VALUES(selected,action) ON CONFLICT(chat_id) DO UPDATE SET phase=excluded.phase;
   note:=CASE action WHEN 'playing' THEN 'Sessão em andamento.' WHEN 'paused' THEN 'Sessão pausada.' ELSE 'Sessão encerrada.' END;
  END IF;
  INSERT INTO private.master_notes(chat_id,author,content) VALUES(selected,actor,note);
 END IF;
 result:=private.lobby_feed(selected,null);
 RETURN result || jsonb_build_object('title',title,'rooms',rooms,'chat',selected,
  'phase',coalesce((SELECT phase FROM private.chat_sessions WHERE chat_id=selected),'idle'),
  'members',coalesce((SELECT jsonb_agg(c.character_name ORDER BY c.character_name)
   FROM public.chat_members cm JOIN public.characters c ON c.id=cm.character_id
   WHERE cm.chat_id=selected AND c.status='active' AND c.game_system_id=p_system),'[]'::jsonb));
END $$;
CREATE FUNCTION public.master_lobby(p_system uuid,p_input jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.master_lobby(p_system,p_input) $$;
REVOKE ALL ON FUNCTION private.master_lobby(uuid,jsonb),public.master_lobby(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.master_lobby(uuid,jsonb),public.master_lobby(uuid,jsonb) TO authenticated;
