CREATE OR REPLACE FUNCTION private.lobby_feed(p_chat uuid,p_character uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 result:=private.room_operation('messages',p_chat,p_character,'{}');
 IF result->>'status' IS DISTINCT FROM 'ok' THEN RETURN result; END IF;
 RETURN jsonb_build_object('status','ok','participants',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.character_name,'role',m.role) ORDER BY c.character_name,c.id)
   FROM public.chat_members cm JOIN public.characters c ON c.id=cm.character_id
   JOIN public.chats r ON r.id=cm.chat_id AND r.game_system_id=c.game_system_id
   JOIN public.game_system_memberships m ON m.game_system_id=c.game_system_id AND m.user_id=c.user_id
   WHERE cm.chat_id=p_chat AND c.status='active' AND m.status='active'),'[]'::jsonb),
  'commands',coalesce((SELECT jsonb_agg(jsonb_build_object('name',cmd.name,'effect',cmd.effect) ORDER BY cmd.name)
   FROM private.chat_commands cmd LEFT JOIN private.lobby_room_settings l ON l.chat_id=cmd.chat_id
   WHERE cmd.chat_id=p_chat AND coalesce(l.kind,'locality')='locality' AND NOT EXISTS(SELECT FROM public.voice_tables WHERE chat_id=p_chat)),'[]'::jsonb),
  'messages',coalesce((
  SELECT jsonb_agg(row_data ORDER BY stamp,mid) FROM (
   SELECT (m || jsonb_build_object('author_name',coalesce(c.character_name,'Personagem'))) row_data,
    (m->>'created_at')::timestamptz stamp,m->>'id' mid
   FROM jsonb_array_elements(result->'messages') m LEFT JOIN public.characters c ON c.id=(m->>'character_id')::uuid
   UNION ALL
   SELECT jsonb_build_object('id',id,'chat_id',chat_id,'character_id',null,'author_name','Mestre','content',content,'created_at',created_at),created_at,id::text
   FROM private.master_notes WHERE chat_id=p_chat
  ) feed),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION private.expand_chat_command() RETURNS trigger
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
   arena_title:=private.open_duel(NEW.chat_id,NEW.character_id,regexp_replace(args,'^@',''),command.spectators);
  END IF;
  NEW.content:=left(token || ' · ' || replace(command.response,'{alvo}',args),CASE WHEN arena_title IS NULL THEN 2000 ELSE 1900 END)
   || coalesce(' → ' || arena_title,'');
 END IF;
 RETURN NEW;
END $$;
