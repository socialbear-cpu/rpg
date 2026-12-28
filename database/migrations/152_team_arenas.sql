CREATE TABLE private.team_arenas(
 arena uuid PRIMARY KEY REFERENCES public.chats ON DELETE CASCADE,
 source_chat uuid REFERENCES public.chats ON DELETE SET NULL,
 roster uuid[] NOT NULL CHECK(cardinality(roster) IN (4,6,8)),
 life int[] NOT NULL, winner int CHECK(winner IN (1,2))
);
REVOKE ALL ON private.team_arenas FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.team_challenge(cmd private.chat_commands,hero uuid,args text)
RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
<<team_challenge>>
DECLARE
 src public.chats; size int:=(cmd.rules->>'team')::int;
 roster uuid[]:=ARRAY[hero]; accounts uuid[]:=ARRAY[auth.uid()];
 candidate public.characters; label text; title text; room uuid:=gen_random_uuid();
 members text[]:=string_to_array(args,'|');
BEGIN
 IF cardinality(members)<>2*size-1 OR size NOT IN (2,3,4) THEN RAISE EXCEPTION 'invalid_opponent'; END IF;
 SELECT * INTO STRICT src FROM public.chats WHERE id=cmd.chat_id FOR UPDATE;
 FOREACH label IN ARRAY members LOOP
  SELECT c.* INTO STRICT candidate FROM public.characters c JOIN public.chat_members m ON m.character_id=c.id
   WHERE c.game_system_id=src.game_system_id AND c.status='active' AND m.chat_id=src.id
    AND lower(c.character_name)=lower(regexp_replace(btrim(label),'^@',''))
    AND private.chat_permission_for_actor(src.id,'view',c.user_id) AND private.chat_permission_for_actor(src.id,'write',c.user_id);
  IF candidate.user_id=ANY(accounts) THEN RAISE EXCEPTION 'invalid_opponent'; END IF;
  accounts:=array_append(accounts,candidate.user_id);
  roster:=array_append(roster,candidate.id);
 END LOOP;
 SELECT c.name INTO title FROM private.team_arenas t JOIN public.chats c ON c.id=t.arena
  WHERE t.source_chat=src.id AND t.roster=team_challenge.roster AND t.winner IS NULL AND c.status='active' LIMIT 1;
 IF FOUND THEN RETURN title; END IF;
 PERFORM private.system_lobby_consume_quota('mutations');
 title:='Arena '||size||'×'||size||' · '||left(room::text,8);
 SELECT string_agg(c.character_name,', ' ORDER BY x.pos) FILTER(WHERE x.pos<=size)||' × '||
  string_agg(c.character_name,', ' ORDER BY x.pos) FILTER(WHERE x.pos>size) INTO label
  FROM unnest(roster) WITH ORDINALITY x(id,pos) JOIN public.characters c ON c.id=x.id;
 INSERT INTO public.chats(id,game_system_id,owner_user_id,name,description,max_players)
 VALUES(room,src.game_system_id,src.owner_user_id,title,label||' · /atacar ou /placar. Cada equipe compartilha seus PV.',2*size);
 INSERT INTO private.lobby_room_settings(chat_id,kind,featured) VALUES(room,'arena',false);
 INSERT INTO private.team_arenas VALUES(room,src.id,roster,ARRAY[30*size,30*size],null);
 INSERT INTO public.chat_user_permissions(chat_id,user_id,can_view,can_enter,can_write)
  SELECT room,id,true,true,true FROM unnest(accounts) id;
 IF cmd.spectators THEN
  INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
   SELECT room,r,true,false,false FROM unnest(ARRAY['owner','mod','user']) r;
 END IF;
 RETURN title;
EXCEPTION WHEN no_data_found OR too_many_rows THEN RAISE EXCEPTION 'invalid_opponent';
END $$;
REVOKE ALL ON FUNCTION private.team_challenge(private.chat_commands,uuid,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.team_combat() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t private.team_arenas; side int;
BEGIN
 SELECT * INTO t FROM private.team_arenas WHERE arena=NEW.chat_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF NOT NEW.character_id=ANY(t.roster) THEN RAISE EXCEPTION 'room_forbidden'; END IF;
 IF t.winner IS NOT NULL THEN RAISE EXCEPTION 'match_closed'; END IF;
 IF TG_TABLE_NAME='messages' THEN
  IF NEW.content IN ('/atacar','/placar') THEN
   side:=CASE WHEN array_position(t.roster,NEW.character_id)<=cardinality(t.roster)/2 THEN 1 ELSE 2 END;
   IF NEW.content='/atacar' THEN
    t.life[3-side]:=greatest(0,t.life[3-side]-4-floor(random()*6)::int);
    IF t.life[3-side]=0 THEN
     t.winner:=side;
     UPDATE private.lobby_room_settings SET is_archived=true,is_visible=false WHERE chat_id=t.arena;
    END IF;
    UPDATE private.team_arenas SET life=t.life,winner=t.winner WHERE arena=t.arena;
   END IF;
   NEW.content:=NEW.content||' · Equipe 1 — '||t.life[1]||' PV · Equipe 2 — '||t.life[2]||' PV'||coalesce(' · Vitória da equipe '||t.winner,'');
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.team_combat() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER team_seat BEFORE INSERT OR UPDATE OF chat_id,character_id ON public.chat_members
 FOR EACH ROW EXECUTE FUNCTION private.team_combat();
CREATE TRIGGER team_write BEFORE INSERT OR UPDATE OF chat_id,character_id ON public.messages
 FOR EACH ROW EXECUTE FUNCTION private.team_combat();

DO $migration$
DECLARE validator text:=pg_get_functiondef('private.valid_chat_rules(jsonb)'::regprocedure);
 expansion text:=pg_get_functiondef('private.expand_chat_command()'::regprocedure);
 master text:=pg_get_functiondef('private.master_lobby(uuid,jsonb)'::regprocedure);
BEGIN
 IF strpos(validator,'IF k=''sequence''')=0 OR strpos(expansion,'IF command.rules->>''consent''')=0
  OR strpos(master,'AND NOT EXISTS(SELECT FROM private.duel_arenas')=0 THEN RAISE EXCEPTION 'Missing team hooks'; END IF;
 EXECUTE replace(validator,'IF k=''sequence''',$body$IF k='team' THEN
   IF v::text NOT IN ('1','2','3','4') THEN RETURN false; END IF;
  ELSIF k='sequence'$body$);
 EXECUTE replace(expansion,'IF command.rules->>''consent''',$body$IF (command.rules->>'team')::int>1 THEN
    arena_title:=private.team_challenge(command,NEW.character_id,args);
    NEW.content:=left(token||' · '||replace(command.response,'{alvo}',args),1800)||' → '||arena_title;
    RETURN NEW;
   END IF;
   IF command.rules->>'consent'$body$);
 EXECUTE replace(master,'AND NOT EXISTS(SELECT FROM private.duel_arenas','AND NOT EXISTS(SELECT FROM private.team_arenas ta WHERE ta.arena=c.id) AND NOT EXISTS(SELECT FROM private.duel_arenas');
END $migration$;
