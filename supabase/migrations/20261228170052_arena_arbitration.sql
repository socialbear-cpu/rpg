-- Only expose the contestants already announced in the source chat, not their private messages.
CREATE FUNCTION private.master_matches(source_id uuid,choice jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE duel private.duel_arenas; winner_id uuid; result text;
BEGIN
 IF choice->>'action'='arbitrate' THEN
  IF NOT private.chat_permission(source_id,'write') THEN RAISE EXCEPTION 'room_forbidden'; END IF;
  SELECT * INTO STRICT duel FROM private.duel_arenas WHERE source_chat=source_id AND arena=(choice->>'arena')::uuid;
  IF choice->>'decision'='first' THEN winner_id:=duel.first_character;
  ELSIF choice->>'decision'='second' THEN winner_id:=duel.second_character;
  ELSIF choice->>'decision' IS DISTINCT FROM 'cancel' THEN RAISE EXCEPTION 'invalid_input'; END IF;
  PERFORM private.system_lobby_consume_quota('mutations');
  PERFORM FROM public.chats WHERE id=duel.arena FOR UPDATE;
  UPDATE private.arena_matches SET winner=winner_id,finished=clock_timestamp() WHERE arena=duel.arena AND finished IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'match_closed'; END IF;
  UPDATE private.lobby_room_settings SET is_archived=true,is_visible=false WHERE chat_id=duel.arena;
  SELECT CASE WHEN winner_id IS NULL THEN 'Duelo interrompido' ELSE 'Vitória de '||w.character_name END||
    ' · '||a.character_name||' × '||b.character_name INTO result
   FROM public.characters a CROSS JOIN public.characters b LEFT JOIN public.characters w ON w.id=winner_id
   WHERE a.id=duel.first_character AND b.id=duel.second_character;
  INSERT INTO private.master_notes(chat_id,author,content) VALUES(source_id,auth.uid(),result);
 END IF;
 RETURN coalesce((SELECT jsonb_agg(t) FROM (
  SELECT d.arena,a.character_name AS first,b.character_name AS second,
    CASE WHEN m.finished IS NULL THEN 'active' WHEN m.winner IS NULL THEN 'cancel'
    WHEN m.winner=d.first_character THEN 'first' ELSE 'second' END AS decision
  FROM private.duel_arenas d JOIN private.arena_matches m ON d.arena=m.arena
  JOIN public.characters a ON a.id=d.first_character JOIN public.characters b ON b.id=d.second_character
  WHERE d.source_chat=source_id ORDER BY m.finished DESC NULLS FIRST,d.arena LIMIT 50
 ) t),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION private.master_matches(uuid,jsonb) FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE master text:=pg_get_functiondef('private.master_lobby(uuid,jsonb)'::regprocedure);
BEGIN
 IF strpos(master,'result:=private.lobby_feed(selected,null);')=0 THEN RAISE EXCEPTION 'Missing master feed'; END IF;
 master:=replace(master,'title text;','title text; matches jsonb;');
 EXECUTE replace(master,'result:=private.lobby_feed(selected,null);',$body$
  BEGIN
   matches:=private.master_matches(selected,p_input);
  EXCEPTION WHEN no_data_found OR invalid_text_representation THEN RETURN jsonb_build_object('status','invalid_input');
   WHEN raise_exception THEN RETURN jsonb_build_object('status',CASE SQLERRM WHEN 'match_closed' THEN 'match_closed' ELSE 'forbidden' END);
  END;
  result:=private.lobby_feed(selected,null)||jsonb_build_object('matches',matches);$body$);
END $migration$;
