ALTER TABLE private.chat_commands ADD COLUMN rules jsonb NOT NULL DEFAULT '{}';
CREATE TABLE private.command_use (
 chat_id uuid, name text, character_id uuid REFERENCES public.characters ON DELETE CASCADE,
 used_at timestamptz NOT NULL, PRIMARY KEY(chat_id,name,character_id),
 FOREIGN KEY(chat_id,name) REFERENCES private.chat_commands ON DELETE CASCADE
);
REVOKE ALL ON private.command_use FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.valid_chat_rules(r jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE k text; v jsonb;
BEGIN
 IF jsonb_typeof(r) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(r) LOOP
  IF k IN ('chance','cooldown','sides','difficulty','cost','coins','level','spend','recover') THEN
   IF jsonb_typeof(v)<>'number' OR v::text !~ '^[0-9]{1,7}$' OR v::text::int >
    (CASE k WHEN 'chance' THEN 100 WHEN 'sides' THEN 1000 WHEN 'difficulty' THEN 1000 WHEN 'cooldown' THEN 604800 ELSE 1000000 END)
   THEN RETURN false; END IF;
  ELSIF k IN ('role','class','resource','xp','failure','restore') THEN
   IF jsonb_typeof(v)<>'string' OR length(r->>k)>(CASE WHEN k='failure' THEN 500 ELSE 80 END) THEN RETURN false; END IF;
  ELSE RETURN false; END IF;
 END LOOP;
 RETURN coalesce(r->>'role','') IN ('','owner','mod','user')
 AND coalesce((r->>'difficulty')::int,0)<=coalesce((r->>'sides')::int,0)
 AND (coalesce((r->>'spend')::int,0)=0 OR coalesce(r->>'resource','') ~ '^[a-z][a-z0-9_]{0,39}$')
 AND (coalesce((r->>'recover')::int,0)=0 OR coalesce(r->>'restore','') ~ '^[a-z][a-z0-9_]{0,39}$');
END $$;
REVOKE ALL ON FUNCTION private.valid_chat_rules(jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.command_resource(hero uuid,key_name text,delta int) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE row_data private.character_resources; next_value int;
BEGIN
 IF delta=0 THEN RETURN; END IF;
 SELECT * INTO row_data FROM private.character_resources WHERE character_id=hero AND resource_key=key_name FOR UPDATE;
 IF NOT FOUND OR row_data.current_value+delta<row_data.minimum THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 next_value:=least(row_data.maximum,row_data.current_value+delta);
 IF next_value<>row_data.current_value THEN
  UPDATE private.character_resources SET current_value=next_value,revision=revision+1 WHERE character_id=hero AND resource_key=key_name;
  INSERT INTO private.character_resource_history(character_id,resource_key,revision,previous_value,current_value,actor_user_id)
  VALUES(hero,key_name,row_data.revision+1,row_data.current_value,next_value,auth.uid());
 END IF;
END $$;
REVOKE ALL ON FUNCTION private.command_resource(uuid,text,int) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.run_chat_rules(cmd private.chat_commands,hero uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r jsonb:=cmd.rules; ch public.characters; roll int:=0; passed boolean; xp_id uuid;
 sides int:=coalesce((r->>'sides')::int,0); price int:=coalesce((r->>'cost')::int,0);
 reward int:=coalesce((r->>'coins')::int,0); funds numeric; delta int; lvl int;
BEGIN
 SELECT c.* INTO ch FROM public.characters c JOIN public.chats t ON t.game_system_id=c.game_system_id
 WHERE c.id=hero AND c.user_id=private.system_lobby_user_id() AND c.status='active' AND t.id=cmd.chat_id FOR UPDATE OF c;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.game_system_memberships WHERE game_system_id=ch.game_system_id AND user_id=ch.user_id
  AND status='active' AND (coalesce(r->>'role','')='' OR role::text=r->>'role')) THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 IF coalesce(r->>'class','')<>'' AND lower(coalesce(ch.attributes->>'classe',ch.attributes->>'class',''))<>lower(r->>'class')
 THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 IF (r->>'level')::int>1 THEN
  SELECT (private.progression_values(v.rule,coalesce((SELECT sum(amount) FROM public.character_xp_ledger WHERE character_id=hero),0)::bigint)->>'level')::int
   INTO lvl FROM private.progression_versions v WHERE id=ch.progression_version_id;
  IF lvl IS NULL OR lvl<(r->>'level')::int THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 END IF;
 IF EXISTS(SELECT FROM private.command_use WHERE chat_id=cmd.chat_id AND name=cmd.name AND character_id=hero
  AND used_at + make_interval(secs=>(r->>'cooldown')::int)>clock_timestamp()) THEN RAISE EXCEPTION 'command_cooldown'; END IF;
 IF price+reward>0 THEN
  IF NOT private.system_module_enabled(ch.game_system_id,'economy') THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  INSERT INTO public.character_wallets(character_id,game_system_id) VALUES(hero,ch.game_system_id) ON CONFLICT DO NOTHING;
  SELECT balance INTO funds FROM public.character_wallets WHERE character_id=hero FOR UPDATE;
  IF funds<price THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 END IF;
 PERFORM private.command_resource(hero,r->>'resource',-coalesce((r->>'spend')::int,0));
 IF sides>0 THEN roll:=1+floor(random()*sides)::int; END IF;
 passed:=roll>=coalesce((r->>'difficulty')::int,0) AND random()*100<coalesce((r->>'chance')::int,100);
 IF passed THEN
  PERFORM private.command_resource(hero,r->>'restore',coalesce((r->>'recover')::int,0));
  IF coalesce(r->>'xp','')<>'' THEN
   SELECT id INTO xp_id FROM public.game_system_xp_sources WHERE game_system_id=ch.game_system_id AND source_type='custom'
    AND lower(name)=lower(r->>'xp') AND is_enabled FOR SHARE;
   IF xp_id IS NULL OR NOT private.system_module_enabled(ch.game_system_id,'experience') THEN RAISE EXCEPTION 'command_unavailable'; END IF;
   IF coalesce(private.grant_character_xp(hero,xp_id,'command:'||gen_random_uuid()),0)<=0 THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  END IF;
 END IF;
 delta:=CASE WHEN passed THEN reward ELSE 0 END-price;
 IF delta<>0 THEN
  UPDATE public.character_wallets SET balance=balance+delta WHERE character_id=hero RETURNING balance INTO funds;
  INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,currency_name_snapshot)
   SELECT hero,ch.game_system_id,delta,funds,'chat_command',gen_random_uuid(),currency_name FROM public.game_systems WHERE id=ch.game_system_id;
 END IF;
 INSERT INTO private.command_use VALUES(cmd.chat_id,cmd.name,hero,clock_timestamp())
 ON CONFLICT(chat_id,name,character_id) DO UPDATE SET used_at=excluded.used_at;
 RETURN jsonb_build_object('success',passed,'roll',roll,'name',ch.character_name);
END $$;
REVOKE ALL ON FUNCTION private.run_chat_rules(private.chat_commands,uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION private.manage_chat_commands(p_chat uuid,p_input jsonb) RETURNS jsonb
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
   IF NOT private.valid_chat_rules(coalesce(p_input->'rules','{}')) OR body IS NULL OR length(body) NOT BETWEEN 1 AND 1000 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   IF coalesce(p_input->>'effect','message') NOT IN ('message','duel') OR
      (p_input ? 'spectators' AND jsonb_typeof(p_input->'spectators') <> 'boolean')
   THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   INSERT INTO private.chat_commands VALUES(p_chat,cmd,body,coalesce(p_input->>'effect','message'),coalesce((p_input->>'spectators')::boolean,false),coalesce(p_input->'rules','{}'))
   ON CONFLICT(chat_id,name) DO UPDATE SET response=excluded.response,effect=excluded.effect,spectators=excluded.spectators,rules=excluded.rules;
  END IF;
 ELSIF action IS DISTINCT FROM 'list' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 RETURN jsonb_build_object('status','ok','commands',coalesce((
  SELECT jsonb_agg(jsonb_build_object('name',name,'response',response,'effect',effect,'spectators',spectators,'rules',rules) ORDER BY name)
  FROM private.chat_commands WHERE chat_id=p_chat
 ),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION private.expand_chat_command() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 token text := split_part(NEW.content,' ',1);
 args text := btrim(substr(NEW.content,length(token)+1));
 command private.chat_commands;
 arena_title text; outcome jsonb;
BEGIN
 SELECT d.* INTO command FROM private.chat_commands d
 LEFT JOIN private.lobby_room_settings l ON l.chat_id=d.chat_id
 WHERE d.chat_id=NEW.chat_id AND d.name=lower(token) AND coalesce(l.kind,'locality')='locality'
 AND NOT EXISTS(SELECT FROM public.voice_tables v WHERE v.chat_id=d.chat_id);
 IF FOUND THEN
  IF command.rules<>'{}' THEN
   outcome:=private.run_chat_rules(command,NEW.character_id);
   IF NOT (outcome->>'success')::boolean THEN
    command.response:=coalesce(nullif(command.rules->>'failure',''),'Tentativa sem sucesso.');
    command.effect:='message';
   END IF;
   command.response:=replace(replace(command.response,'{dado}',outcome->>'roll'),'{personagem}',outcome->>'name');
  END IF;
  IF command.effect='duel' THEN
   arena_title:=private.open_duel(NEW.chat_id,NEW.character_id,regexp_replace(args,'^@',''),command.spectators);
  END IF;
  NEW.content:=left(token || ' · ' || replace(command.response,'{alvo}',args),CASE WHEN arena_title IS NULL THEN 2000 ELSE 1900 END)
   || coalesce(' → ' || arena_title,'');
 END IF;
 RETURN NEW;
END $$;
