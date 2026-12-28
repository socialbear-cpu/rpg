CREATE TABLE private.chat_presence(
 room uuid REFERENCES public.chats ON DELETE CASCADE,
 hero uuid REFERENCES public.characters ON DELETE CASCADE,
 seen timestamptz NOT NULL,
 PRIMARY KEY(room,hero)
);
REVOKE ALL ON private.chat_presence FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE feed text:=pg_get_functiondef('private.lobby_feed(uuid,uuid)'::regprocedure);
 validator text:=pg_get_functiondef('private.valid_command_sequence(text)'::regprocedure);
 sequence text:=pg_get_functiondef('private.command_sequence(private.chat_commands,uuid,text)'::regprocedure);
BEGIN
 IF strpos(feed,'''role'',m.role')=0 OR strpos(sequence,'ELSIF op=''viajar''')=0 OR strpos(validator,'viajar|item')=0 THEN
  RAISE EXCEPTION 'Missing directory hooks';
 END IF;
 feed:=replace(feed,' RETURN jsonb_build_object(''status'',''ok'',',$body$
 IF p_character IS NOT NULL AND EXISTS(SELECT FROM public.chat_members WHERE chat_id=p_chat AND character_id=p_character) THEN
  INSERT INTO private.chat_presence VALUES(p_chat,p_character,clock_timestamp())
  ON CONFLICT(room,hero) DO UPDATE SET seen=excluded.seen WHERE private.chat_presence.seen<excluded.seen-interval '30 seconds';
 END IF;
 RETURN jsonb_build_object('status','ok',$body$);
 EXECUTE replace(feed,'''role'',m.role',$body$'role',m.role,'online',EXISTS(SELECT FROM private.chat_presence
  WHERE hero=c.id AND room=p_chat AND seen>clock_timestamp()-interval '90 seconds')$body$);
 EXECUTE replace(validator,'viajar|item','revelar|viajar|item');
 EXECUTE replace(sequence,'ELSIF op=''viajar''',$body$ELSIF op='revelar' THEN
   -- Bind grants to an immutable destination ID. Never replace an individual denial.
   SELECT c.id INTO STRICT destination FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
    WHERE c.id::text=parameter AND c.game_system_id=world AND c.status='active'
     AND private.locality_text_room(world,c.id) AND coalesce(l.kind,'locality')='locality'
     AND NOT coalesce(l.is_archived,false) AND NOT EXISTS(SELECT FROM private.duel_arenas WHERE arena=c.id)
     AND NOT EXISTS(SELECT FROM private.team_arenas WHERE arena=c.id) FOR UPDATE OF c;
   INSERT INTO public.chat_user_permissions(chat_id,user_id,can_view,can_enter,can_write)
    VALUES(destination,auth.uid(),true,true,true) ON CONFLICT DO NOTHING;
   IF NOT private.chat_permission(destination,'view') OR NOT private.chat_permission(destination,'enter') THEN
    RAISE EXCEPTION 'command_unavailable';
   END IF;
  ELSIF op='viajar'$body$);
END $migration$;
