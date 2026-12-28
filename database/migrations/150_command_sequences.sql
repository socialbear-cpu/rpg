-- A bounded vocabulary only. No evaluation of user-supplied SQL or nested commands.
CREATE FUNCTION private.valid_command_sequence(script text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT length(script)<=800 AND cardinality(string_to_array(script,E'\n'))<=8 AND NOT EXISTS(
  SELECT FROM unnest(string_to_array(script,E'\n')) line
  WHERE btrim(line) !~ '^(restaurar|curar) [a-z][a-z0-9_]{0,39} [1-9][0-9]{0,5}$'
    AND btrim(line) !~ '^(viajar|item|missao|npc) [^[:cntrl:]]{1,80}$'
 )
$$;
REVOKE ALL ON FUNCTION private.valid_command_sequence(text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.command_sequence(cmd private.chat_commands,hero uuid,args text) RETURNS text
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE line text; op text; subject uuid; parameter text; world uuid; destination uuid; reply text:=''; speaker text;
BEGIN
 SELECT game_system_id INTO STRICT world FROM public.chats WHERE id=cmd.chat_id;
 FOREACH line IN ARRAY string_to_array(cmd.rules->>'sequence',E'\n') LOOP
  line:=btrim(line);
  op:=split_part(line,' ',1);
  parameter:=substr(line,length(op)+2);
  IF op IN ('restaurar','curar') THEN
   subject:=hero;
   IF op='curar' THEN
    SELECT c.id INTO STRICT subject FROM public.chat_members m JOIN public.characters c ON c.id=m.character_id
     WHERE m.chat_id=cmd.chat_id AND c.game_system_id=world AND c.status='active'
     AND lower(c.character_name)=lower(regexp_replace(args,'^@','')) AND private.chat_permission_for_actor(cmd.chat_id,'view',c.user_id);
   END IF;
   PERFORM private.command_resource(subject,split_part(parameter,' ',1),split_part(parameter,' ',2)::int);
  ELSIF op='viajar' THEN
   SELECT id INTO STRICT destination FROM public.chats WHERE game_system_id=world AND status='active' AND lower(name)=lower(parameter)
    AND private.locality_text_room(world,id);
   IF public.move_character_locality(world,hero,destination)->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  ELSIF op IN ('item','missao','npc') THEN
   speaker:=private.command_campaign(world,hero,cmd.chat_id,jsonb_build_object(CASE WHEN op='missao' THEN 'mission' ELSE op END,parameter));
   IF speaker IS NOT NULL THEN reply:=reply||speaker||' · '; END IF;
  ELSE RAISE EXCEPTION 'command_unavailable';
  END IF;
 END LOOP;
 RETURN reply;
EXCEPTION WHEN no_data_found OR too_many_rows THEN RAISE EXCEPTION 'command_unavailable';
END $$;
REVOKE ALL ON FUNCTION private.command_sequence(private.chat_commands,uuid,text) FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE
 validator text:=pg_get_functiondef('private.valid_chat_rules(jsonb)'::regprocedure);
 expansion text:=pg_get_functiondef('private.expand_chat_command()'::regprocedure);
BEGIN
 IF strpos(validator,'IF k IN (''consent''')=0 OR strpos(expansion,'IF outcome->>''npc''')=0 THEN RAISE EXCEPTION 'Missing sequence hooks'; END IF;
 EXECUTE replace(validator,'IF k IN (''consent''',$body$IF k='sequence' THEN
   IF jsonb_typeof(v)<>'string' OR NOT private.valid_command_sequence(r->>k) THEN RETURN false; END IF;
  ELSIF k IN ('consent'$body$);
 EXECUTE replace(expansion,'IF outcome->>''npc''',$body$IF (outcome->>'success')::boolean AND command.rules ? 'sequence' THEN
    command.response:=private.command_sequence(command,NEW.character_id,args)||command.response;
   END IF;
   IF outcome->>'npc'$body$);
END $migration$;
