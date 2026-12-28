CREATE TABLE private.chat_presentation(
 chat_id uuid PRIMARY KEY REFERENCES public.chats ON DELETE CASCADE,
 theme text NOT NULL CHECK(theme IN ('night','forest','ember')),
 rules text NOT NULL CHECK(length(rules)<=1000),
 notice text NOT NULL CHECK(length(notice)<=500)
);
REVOKE ALL ON private.chat_presentation FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE
 feed text:=pg_get_functiondef('private.lobby_feed(uuid,uuid)'::regprocedure);
 master text:=pg_get_functiondef('private.master_lobby(uuid,jsonb)'::regprocedure);
BEGIN
 IF strpos(feed,'''participants'',coalesce')=0 OR strpos(master,'result:=private.lobby_feed(selected,null);')=0 THEN
  RAISE EXCEPTION 'Missing chat presentation hooks';
 END IF;
 EXECUTE replace(feed,'''participants'',coalesce',$body$'presentation',coalesce((SELECT to_jsonb(p)-'chat_id'
  FROM private.chat_presentation p WHERE p.chat_id=p_chat),'{"theme":"night","rules":"","notice":""}'),
  'participants',coalesce$body$);
 EXECUTE replace(master,'result:=private.lobby_feed(selected,null);',$body$
 IF action='presentation' THEN
  IF NOT private.chat_permission(selected,'write') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  PERFORM private.system_lobby_consume_quota('mutations');
  INSERT INTO private.chat_presentation VALUES(selected,p_input->>'theme',btrim(p_input->>'rules'),btrim(p_input->>'notice'))
  ON CONFLICT(chat_id) DO UPDATE SET theme=excluded.theme,rules=excluded.rules,notice=excluded.notice;
 END IF;
 result:=private.lobby_feed(selected,null);$body$);
END $migration$;
