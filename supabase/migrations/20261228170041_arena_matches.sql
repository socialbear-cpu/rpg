CREATE TABLE private.arena_invites(
 source_chat uuid REFERENCES public.chats ON DELETE CASCADE,
 challenger uuid REFERENCES public.characters ON DELETE CASCADE,
 target uuid REFERENCES public.characters ON DELETE CASCADE,
 spectators boolean NOT NULL, turns boolean NOT NULL, ranked boolean NOT NULL,
 expires timestamptz NOT NULL, PRIMARY KEY(source_chat,challenger,target)
);
CREATE TABLE private.arena_matches(
 arena uuid PRIMARY KEY REFERENCES private.duel_arenas ON DELETE CASCADE,
 turn_id uuid, ranked boolean NOT NULL,
 hp_first int DEFAULT 30, hp_second int DEFAULT 30,
 mp_first int DEFAULT 10, mp_second int DEFAULT 10,
 winner uuid, finished timestamptz
);
REVOKE ALL ON private.arena_matches,private.arena_invites FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.arena_action() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 token text:=lower(split_part(NEW.content,' ',1));
 target_name text:=regexp_replace(btrim(substr(NEW.content,length(token)+1)),'^@','');
 hero uuid:=NEW.character_id; rival uuid; first_side boolean; title text;
 proposal private.arena_invites; match private.arena_matches; pair private.duel_arenas;
 damage int; mana int; label text;
BEGIN
 SELECT * INTO pair FROM private.duel_arenas WHERE arena=NEW.chat_id;
 IF FOUND THEN
  SELECT * INTO match FROM private.arena_matches WHERE arena=NEW.chat_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF match.finished IS NOT NULL THEN RAISE EXCEPTION 'match_closed'; END IF;
  IF token NOT IN ('/atacar','/magia','/desistir','/placar') THEN RETURN NEW; END IF;
  first_side:=hero=pair.first_character;
  rival:=CASE WHEN first_side THEN pair.second_character ELSE pair.first_character END;
  IF token='/desistir' THEN match.winner:=rival;
  ELSIF token<>'/placar' THEN
   IF match.turn_id IS NOT NULL AND match.turn_id<>hero THEN RAISE EXCEPTION 'wait_turn'; END IF;
   mana:=CASE WHEN token='/magia' THEN 5 ELSE 0 END;
   IF (CASE WHEN first_side THEN match.mp_first ELSE match.mp_second END)<mana THEN RAISE EXCEPTION 'command_unavailable'; END IF;
   damage:=4+floor(random()*6)::int+mana;
   IF first_side THEN
    match.hp_second:=greatest(0,match.hp_second-damage);
    match.mp_first:=match.mp_first-mana;
   ELSE
    match.hp_first:=greatest(0,match.hp_first-damage);
    match.mp_second:=match.mp_second-mana;
   END IF;
   IF least(match.hp_first,match.hp_second)=0 THEN match.winner:=hero; END IF;
   IF match.turn_id IS NOT NULL THEN match.turn_id:=rival; END IF;
  END IF;
  SELECT a.character_name||' '||match.hp_first||' PV / '||match.mp_first||' PM · '||
   b.character_name||' '||match.hp_second||' PV / '||match.mp_second||' PM' INTO label
   FROM public.characters a,public.characters b WHERE a.id=pair.first_character AND b.id=pair.second_character;
  IF match.winner IS NOT NULL THEN
   match.finished:=clock_timestamp();
   UPDATE private.lobby_room_settings SET is_archived=true,is_visible=false WHERE chat_id=NEW.chat_id;
   label:=label||' · Vitória de '||(SELECT character_name FROM public.characters WHERE id=match.winner);
  ELSIF match.turn_id IS NOT NULL THEN
   label:=label||' · Vez de '||(SELECT character_name FROM public.characters WHERE id=match.turn_id);
  END IF;
  UPDATE private.arena_matches SET turn_id=match.turn_id,hp_first=match.hp_first,hp_second=match.hp_second,
   mp_first=match.mp_first,mp_second=match.mp_second,winner=match.winner,finished=match.finished WHERE arena=NEW.chat_id;
  NEW.content:=token||coalesce(' · '||damage||' de dano','')||' · '||label;
  RETURN NEW;
 END IF;
 IF token='/ranking' AND EXISTS(SELECT FROM private.arena_matches m JOIN private.duel_arenas d ON d.arena=m.arena WHERE d.source_chat=NEW.chat_id AND m.ranked) THEN
  SELECT string_agg(name||' '||wins||'V/'||losses||'D',' · ' ORDER BY wins DESC,losses,name) INTO label FROM (
    SELECT c.character_name AS name,count(*) FILTER(WHERE m.winner=c.id) wins,count(*) FILTER(WHERE m.winner<>c.id) losses
    FROM private.arena_matches m JOIN private.duel_arenas d ON d.arena=m.arena JOIN public.characters c ON c.id IN (d.first_character,d.second_character)
    WHERE d.source_chat=NEW.chat_id AND m.ranked AND m.winner IS NOT NULL GROUP BY c.id ORDER BY wins DESC,losses,c.id LIMIT 10
  ) ranking;
  NEW.content:='/ranking · '||coalesce(label,'Nenhum resultado.');
 ELSIF token IN ('/aceitar','/recusar') AND EXISTS(SELECT FROM private.arena_invites WHERE source_chat=NEW.chat_id AND target=hero) THEN
  BEGIN
   SELECT i.* INTO STRICT proposal FROM private.arena_invites i JOIN public.characters c ON c.id=i.challenger
    WHERE i.source_chat=NEW.chat_id AND i.target=hero AND i.expires>clock_timestamp()
    AND (target_name='' OR lower(c.character_name)=lower(target_name)) FOR UPDATE OF i;
  EXCEPTION WHEN no_data_found OR too_many_rows THEN RAISE EXCEPTION 'invalid_opponent'; END;
  DELETE FROM private.arena_invites WHERE source_chat=NEW.chat_id AND target=hero AND challenger=proposal.challenger;
  IF token='/recusar' THEN NEW.content:='/recusar · Desafio recusado.'; RETURN NEW; END IF;
  SELECT character_name INTO target_name FROM public.characters WHERE id=proposal.challenger;
  title:=private.open_duel(NEW.chat_id,hero,target_name,proposal.spectators);
  SELECT d.* INTO STRICT pair FROM private.duel_arenas d JOIN public.chats c ON c.id=d.arena
   WHERE d.source_chat=NEW.chat_id AND c.name=title AND d.first_character=least(hero,proposal.challenger) AND d.second_character=greatest(hero,proposal.challenger);
  INSERT INTO private.arena_matches(arena,turn_id,ranked) VALUES(pair.arena,CASE WHEN proposal.turns THEN proposal.challenger END,proposal.ranked)
   ON CONFLICT DO NOTHING;
  NEW.content:='/aceitar · /atacar, /magia, /placar ou /desistir'||CASE WHEN proposal.turns THEN ' · Começa '||target_name ELSE ' · Ações livres' END||' → '||title;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.arena_action() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER arena_action BEFORE INSERT ON public.messages FOR EACH ROW WHEN (NEW.content LIKE '/%') EXECUTE FUNCTION private.arena_action();
CREATE OR REPLACE FUNCTION private.valid_chat_rules(r jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE k text; v jsonb;
BEGIN
 IF jsonb_typeof(r) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(r) LOOP
  IF k IN ('consent','turns','ranked') THEN
   IF v::text NOT IN ('0','1') THEN RETURN false; END IF;
  ELSIF k IN ('chance','cooldown','sides','difficulty','cost','coins','level','spend','recover') THEN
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
CREATE OR REPLACE FUNCTION private.expand_chat_command() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 token text := split_part(NEW.content,' ',1);
 args text := btrim(substr(NEW.content,length(token)+1));
 command private.chat_commands;
 arena_title text; outcome jsonb; rival uuid;
BEGIN
 SELECT d.* INTO command FROM private.chat_commands d
 LEFT JOIN private.lobby_room_settings l ON l.chat_id=d.chat_id
 WHERE d.chat_id=NEW.chat_id AND d.name=lower(token) AND coalesce(l.kind,'locality')='locality'
 AND NOT EXISTS(SELECT FROM public.voice_tables v WHERE v.chat_id=d.chat_id);
 IF FOUND THEN
  IF token IN ('/aceitar','/recusar','/ranking') AND NEW.content LIKE '% · %' THEN RETURN NEW; END IF;
  IF command.rules<>'{}' THEN
   outcome:=private.run_chat_rules(command,NEW.character_id);
   IF NOT (outcome->>'success')::boolean THEN
    command.response:=coalesce(nullif(command.rules->>'failure',''),'Tentativa sem sucesso.');
    command.effect:='message';
   END IF;
   command.response:=replace(replace(command.response,'{dado}',outcome->>'roll'),'{personagem}',outcome->>'name');
  END IF;
  IF command.effect='duel' THEN
   IF command.rules->>'consent'='1' THEN
    BEGIN
     SELECT c.id INTO STRICT rival FROM public.characters c JOIN public.chat_members cm ON cm.character_id=c.id
     JOIN public.chats room ON room.id=cm.chat_id AND room.game_system_id=c.game_system_id
     WHERE cm.chat_id=NEW.chat_id AND c.status='active' AND c.user_id<>auth.uid()
      AND lower(c.character_name)=lower(regexp_replace(args,'^@',''))
      AND private.chat_permission_for_actor(NEW.chat_id,'view',c.user_id)
      AND private.chat_permission_for_actor(NEW.chat_id,'write',c.user_id);
    EXCEPTION WHEN no_data_found OR too_many_rows THEN RAISE EXCEPTION 'invalid_opponent'; END;
    DELETE FROM private.arena_invites WHERE source_chat=NEW.chat_id AND expires<=clock_timestamp();
    INSERT INTO private.arena_invites VALUES(NEW.chat_id,NEW.character_id,rival,command.spectators,
     coalesce(command.rules->>'turns','0')='1',coalesce(command.rules->>'ranked','0')='1',clock_timestamp()+interval '5 minutes')
    ON CONFLICT(source_chat,challenger,target) DO UPDATE SET spectators=excluded.spectators,turns=excluded.turns,ranked=excluded.ranked,expires=excluded.expires;
    NEW.content:=token||' · '||left(replace(command.response,'{alvo}',args),1500)||' · /aceitar @'||(outcome->>'name')||' ou /recusar em 5 minutos.';
    RETURN NEW;
   END IF;
   arena_title:=private.open_duel(NEW.chat_id,NEW.character_id,regexp_replace(args,'^@',''),command.spectators);
  END IF;
  NEW.content:=left(token || ' · ' || replace(command.response,'{alvo}',args),CASE WHEN arena_title IS NULL THEN 2000 ELSE 1900 END)
   || coalesce(' → ' || arena_title,'');
 END IF;
 RETURN NEW;
END $$;
