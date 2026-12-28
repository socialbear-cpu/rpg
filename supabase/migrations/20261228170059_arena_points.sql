-- Non-transferable outside duels. No exchange with the store or real currency.
CREATE TABLE private.arena_points(
 hero uuid PRIMARY KEY REFERENCES public.characters ON DELETE CASCADE,
 balance bigint NOT NULL DEFAULT 100 CHECK(balance>=0)
);
ALTER TABLE private.arena_matches ADD COLUMN stake integer NOT NULL DEFAULT 0,
 ADD COLUMN offered_by uuid, ADD COLUMN offer integer, ADD COLUMN shield uuid;
REVOKE ALL ON private.arena_points FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.arena_stake(pair private.duel_arenas,m private.arena_matches,hero uuid,amount text)
RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE affected int; points int; funds bigint;
BEGIN
 IF hero NOT IN (pair.first_character,pair.second_character) OR m.finished IS NOT NULL THEN RAISE EXCEPTION 'room_forbidden'; END IF;
 INSERT INTO private.arena_points(hero) VALUES(hero) ON CONFLICT DO NOTHING;
 SELECT balance INTO funds FROM private.arena_points p WHERE p.hero=$3;
 IF amount='' THEN RETURN '/apostar · '||funds||' pontos virtuais disponíveis. Aposta confirmada por jogador — '||m.stake||'.'; END IF;
 IF m.stake<>0 OR least(m.hp_first,m.hp_second)<30 OR amount !~ '^([1-9][0-9]?|100)$' THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 points:=amount::int;
 IF funds<points THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 IF m.offer=points AND m.offered_by<>hero THEN
  PERFORM FROM private.arena_points p WHERE p.hero IN (pair.first_character,pair.second_character) ORDER BY p.hero FOR UPDATE;
  UPDATE private.arena_points p SET balance=balance-points WHERE p.hero IN (pair.first_character,pair.second_character) AND balance>=points;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected<>2 THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  UPDATE private.arena_matches SET stake=points,offer=null,offered_by=null WHERE arena=m.arena;
  RETURN '/apostar · Ambos confirmaram '||points||' pontos virtuais. Prêmio de '||(2*points)||'.';
 END IF;
 UPDATE private.arena_matches SET offer=points,offered_by=hero WHERE arena=m.arena;
 RETURN '/apostar · Proposta de '||points||' pontos virtuais. O adversário confirma com /apostar '||points||' antes do primeiro ataque.';
END $$;
REVOKE ALL ON FUNCTION private.arena_stake(private.duel_arenas,private.arena_matches,uuid,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.resolve_arena_points() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.winner IS NULL THEN
  UPDATE private.arena_points p SET balance=balance+OLD.stake FROM private.duel_arenas d
   WHERE d.arena=OLD.arena AND p.hero IN (d.first_character,d.second_character);
 ELSE
  UPDATE private.arena_points SET balance=balance+OLD.stake*2 WHERE hero=NEW.winner;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.resolve_arena_points() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER settle_match AFTER UPDATE OF finished ON private.arena_matches
FOR EACH ROW WHEN (OLD.finished IS NULL AND NEW.finished IS NOT NULL AND OLD.stake>0)
EXECUTE FUNCTION private.resolve_arena_points();

DO $migration$
DECLARE body text:=pg_get_functiondef('private.arena_action()'::regprocedure);
BEGIN
 IF strpos(body,'IF token NOT IN (''/atacar''')=0 OR strpos(body,'damage:=4+')=0 THEN RAISE EXCEPTION 'Missing combat rules'; END IF;
 body:=replace(body,'IF token NOT IN (''/atacar''',$body$IF token='/apostar' THEN
   NEW.content:=private.arena_stake(pair,match,hero,target_name);
   RETURN NEW;
  END IF;
  IF token NOT IN ('/defender','/atacar'$body$);
 body:=replace(body,'damage:=4+floor(random()*6)::int+mana;',$body$
   IF token='/defender' THEN
    match.shield:=hero;
    damage:=0;
   ELSE
    damage:=4+floor(random()*6)::int+mana;
    IF match.shield=rival THEN damage:=damage/2; match.shield:=null; END IF;
   END IF;$body$);
 body:=replace(body,'SET turn_id=match.turn_id','SET shield=match.shield,turn_id=match.turn_id');
 body:=replace(body,'NEW.content:=token||coalesce','IF match.shield IS NOT NULL THEN label:=label||'' · Escudo de ''||(SELECT character_name FROM public.characters WHERE id=match.shield); END IF;
  NEW.content:=token||coalesce');
 EXECUTE replace(body,'/atacar, /magia, /placar ou /desistir','/atacar, /magia, /defender, /placar ou /desistir · /apostar 1 a 100 pontos virtuais');
END $migration$;
