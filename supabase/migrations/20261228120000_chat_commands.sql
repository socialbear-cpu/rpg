BEGIN;

-- Keep the chat id, permissions, participants and message history intact.
UPDATE private.lobby_room_settings l SET kind='locality'
WHERE kind='table' AND NOT EXISTS (SELECT FROM public.voice_tables v WHERE v.chat_id=l.chat_id);

CREATE FUNCTION private.normalize_chat_kind() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.kind='table' AND NOT EXISTS (SELECT FROM public.voice_tables v WHERE v.chat_id=NEW.chat_id) THEN
  NEW.kind:='locality';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.normalize_chat_kind() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER normalize_chat_kind BEFORE INSERT OR UPDATE OF kind ON private.lobby_room_settings
FOR EACH ROW EXECUTE FUNCTION private.normalize_chat_kind();

CREATE TABLE private.chat_commands (
 chat_id uuid REFERENCES public.chats(id) ON DELETE CASCADE,
 name text CHECK(name ~ '^/[a-z0-9_-]{1,32}$'),
 response text NOT NULL CHECK(length(btrim(response)) BETWEEN 1 AND 1000),
 effect text NOT NULL DEFAULT 'message' CHECK(effect IN ('message','duel')),
 spectators boolean NOT NULL DEFAULT false,
 PRIMARY KEY(chat_id,name)
);
REVOKE ALL ON private.chat_commands FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.manage_chat_commands(p_chat uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 actor uuid := private.system_lobby_user_id();
 action text := p_input->>'action';
 cmd text := lower(p_input->>'name');
 body text := btrim(p_input->>'response');
BEGIN
 IF NOT EXISTS (
  SELECT FROM public.chats c JOIN public.game_systems s ON s.id=c.game_system_id
  JOIN public.game_system_memberships m ON m.game_system_id=s.id
  LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
  WHERE c.id=p_chat AND s.is_active AND m.user_id=actor AND m.role='owner' AND m.status='active'
  AND c.status='active' AND coalesce(l.kind,'locality')='locality'
  AND NOT EXISTS(SELECT FROM public.voice_tables v WHERE v.chat_id=c.id)
  FOR UPDATE OF c
 ) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF action IN ('save','remove') THEN
  IF cmd IS NULL OR cmd !~ '^/[a-z0-9_-]{1,32}$' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  PERFORM private.system_lobby_consume_quota('mutations');
  IF action='remove' THEN
   DELETE FROM private.chat_commands WHERE chat_id=p_chat AND name=cmd;
  ELSE
   IF body IS NULL OR length(body) NOT BETWEEN 1 AND 1000 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   IF coalesce(p_input->>'effect','message') NOT IN ('message','duel') OR
      (p_input ? 'spectators' AND jsonb_typeof(p_input->'spectators') <> 'boolean')
   THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   INSERT INTO private.chat_commands VALUES(p_chat,cmd,body,coalesce(p_input->>'effect','message'),coalesce((p_input->>'spectators')::boolean,false))
   ON CONFLICT(chat_id,name) DO UPDATE SET response=excluded.response,effect=excluded.effect,spectators=excluded.spectators;
  END IF;
 ELSIF action IS DISTINCT FROM 'list' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 RETURN jsonb_build_object('status','ok','commands',coalesce((
  SELECT jsonb_agg(jsonb_build_object('name',name,'response',response,'effect',effect,'spectators',spectators) ORDER BY name)
  FROM private.chat_commands WHERE chat_id=p_chat
 ),'[]'::jsonb));
END $$;
CREATE FUNCTION public.manage_chat_commands(p_chat uuid,p_input jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.manage_chat_commands(p_chat,p_input) $$;
REVOKE ALL ON FUNCTION private.manage_chat_commands(uuid,jsonb),public.manage_chat_commands(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.manage_chat_commands(uuid,jsonb),public.manage_chat_commands(uuid,jsonb) TO authenticated;

-- Keep the original pair even if a character is later deleted or a seat is vacated.
CREATE TABLE private.duel_arenas (
 arena uuid PRIMARY KEY REFERENCES public.chats(id) ON DELETE CASCADE,
 source_chat uuid REFERENCES public.chats(id) ON DELETE SET NULL,
 first_character uuid NOT NULL,
 second_character uuid NOT NULL,
 spectators boolean NOT NULL,
 CHECK(first_character < second_character)
);
CREATE INDEX duel_pair ON private.duel_arenas(source_chat,first_character,second_character);
REVOKE ALL ON private.duel_arenas FROM PUBLIC,anon,authenticated;

-- User permissions alone cannot distinguish two characters on the same account.
CREATE FUNCTION private.guard_duel_pair() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS (SELECT FROM private.duel_arenas d WHERE d.arena=NEW.chat_id
            AND NEW.character_id IS DISTINCT FROM d.first_character
            AND NEW.character_id IS DISTINCT FROM d.second_character) THEN
  RAISE EXCEPTION 'room_forbidden' USING ERRCODE='P0001';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_duel_pair() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER enforce_duel_pair BEFORE INSERT OR UPDATE OF chat_id,character_id ON public.chat_members
FOR EACH ROW EXECUTE FUNCTION private.guard_duel_pair();
CREATE TRIGGER enforce_duel_pair BEFORE INSERT OR UPDATE OF chat_id,character_id ON public.messages
FOR EACH ROW EXECUTE FUNCTION private.guard_duel_pair();

CREATE FUNCTION private.open_duel(p_source uuid,p_sender uuid,p_target text,p_spectators boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 src public.chats;
 sender public.characters;
 opponent public.characters;
 arena_id uuid;
 title text;
BEGIN
 -- room_operation holds this lock during sends, serializing repeated challenges.
 SELECT * INTO STRICT src FROM public.chats WHERE id=p_source FOR UPDATE;
 SELECT * INTO sender FROM public.characters WHERE id=p_sender AND game_system_id=src.game_system_id
  AND user_id=private.system_lobby_user_id() AND status='active';
 IF NOT FOUND OR NOT private.chat_permission(p_source,'write') OR NOT EXISTS (
  SELECT FROM public.chat_members WHERE chat_id=p_source AND character_id=p_sender
 ) THEN RAISE EXCEPTION 'room_forbidden' USING ERRCODE='P0001'; END IF;
 BEGIN
  SELECT ch.* INTO STRICT opponent FROM public.chat_members cm
  JOIN public.characters ch ON ch.id=cm.character_id
  JOIN public.users u ON u.id=ch.user_id AND u.is_active
  WHERE cm.chat_id=p_source AND ch.game_system_id=src.game_system_id AND ch.status='active'
    AND lower(ch.character_name)=lower(p_target)
    AND private.chat_permission_for_actor(p_source,'view',ch.user_id)
    AND private.chat_permission_for_actor(p_source,'write',ch.user_id);
 EXCEPTION WHEN no_data_found OR too_many_rows THEN
  RAISE EXCEPTION 'invalid_opponent' USING ERRCODE='P0001';
 END;
 IF opponent.user_id=sender.user_id THEN RAISE EXCEPTION 'invalid_opponent' USING ERRCODE='P0001'; END IF;

 SELECT c.name INTO title FROM private.duel_arenas d JOIN public.chats c ON c.id=d.arena
 WHERE d.source_chat=p_source AND d.first_character=least(p_sender,opponent.id)
  AND d.second_character=greatest(p_sender,opponent.id) AND d.spectators=p_spectators
  AND c.status='active' AND EXISTS (SELECT FROM private.lobby_room_settings l WHERE l.chat_id=c.id AND l.kind='arena' AND NOT l.is_archived AND l.is_visible)
 ORDER BY c.created_at DESC LIMIT 1;
 IF FOUND THEN RETURN title; END IF;
 PERFORM private.system_lobby_consume_quota('mutations');
 arena_id:=gen_random_uuid();
 title:='Arena · ' || left(sender.character_name,28) || ' × ' || left(opponent.character_name,28) || ' · ' || left(arena_id::text,8);
 INSERT INTO public.chats(id,game_system_id,owner_user_id,name,description,max_players)
 VALUES(arena_id,src.game_system_id,src.owner_user_id,title,'Duelo 1×1. Somente os dois personagens desafiantes podem escrever.',2);
 INSERT INTO private.lobby_room_settings(chat_id,kind,featured) VALUES(arena_id,'arena',false);
 INSERT INTO private.duel_arenas VALUES(arena_id,p_source,least(p_sender,opponent.id),greatest(p_sender,opponent.id),p_spectators);
 INSERT INTO public.chat_user_permissions(chat_id,user_id,can_view,can_enter,can_write)
 VALUES(arena_id,sender.user_id,true,true,true),(arena_id,opponent.user_id,true,true,true);
 IF p_spectators THEN
  INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
  SELECT arena_id,r,true,false,false FROM unnest(ARRAY['owner','mod','user']) r;
 END IF;
 RETURN title;
END $$;
REVOKE ALL ON FUNCTION private.open_duel(uuid,uuid,text,boolean) FROM PUBLIC,anon,authenticated;

-- Expand only after the existing room operation has checked character and write access.
CREATE FUNCTION private.expand_chat_command() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 token text := split_part(NEW.content,' ',1);
 args text := btrim(substr(NEW.content,length(token)+1));
 command private.chat_commands;
 arena_title text;
BEGIN
 SELECT d.* INTO command FROM private.chat_commands d
 LEFT JOIN private.lobby_room_settings l ON l.chat_id=d.chat_id
 WHERE d.chat_id=NEW.chat_id AND d.name=lower(token) AND coalesce(l.kind,'locality')='locality'
 AND NOT EXISTS(SELECT FROM public.voice_tables v WHERE v.chat_id=d.chat_id);
 IF FOUND THEN
  IF command.effect='duel' THEN
   arena_title:=private.open_duel(NEW.chat_id,NEW.character_id,args,command.spectators);
  END IF;
  NEW.content:=left(token || ' · ' || replace(command.response,'{alvo}',args),CASE WHEN arena_title IS NULL THEN 2000 ELSE 1900 END)
   || coalesce(' → ' || arena_title,'');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.expand_chat_command() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER expand_chat_command BEFORE INSERT ON public.messages
FOR EACH ROW WHEN (NEW.content LIKE '/%') EXECUTE FUNCTION private.expand_chat_command();
COMMIT;
