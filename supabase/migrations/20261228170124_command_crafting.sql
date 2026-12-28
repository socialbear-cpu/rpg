CREATE FUNCTION private.command_material(world uuid,hero uuid,slug_value text,tool boolean)
RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE stack public.character_inventory; durability int; label text;
BEGIN
 IF NOT private.system_module_enabled(world,'inventory') THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 SELECT s.* INTO stack FROM public.character_inventory s JOIN public.items i ON i.id=s.item_id
 WHERE s.character_id=hero AND i.game_system_id=world AND i.slug=slug_value AND NOT i.is_archived
  AND (s.metadata='{}' OR (tool AND s.metadata-'remaining_durability'='{}'))
  AND NOT EXISTS(SELECT FROM private.character_equipped_items e WHERE e.stack_id=s.id)
 ORDER BY s.metadata ? 'remaining_durability' DESC,s.acquired_at,s.id LIMIT 1 FOR UPDATE OF s;
 IF NOT FOUND THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 IF tool THEN
  SELECT coalesce((stack.metadata->>'remaining_durability')::int,(i.item_rules#>>'{properties,durability}')::int),i.name
   INTO durability,label FROM public.items i WHERE i.id=stack.item_id;
  IF durability IS NULL OR durability<=0 THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  IF durability>1 THEN
   UPDATE public.character_inventory SET metadata=jsonb_build_object('remaining_durability',durability-1) WHERE id=stack.id;
   RETURN label||' · Durabilidade '||(durability-1)||' · ';
  END IF;
 END IF;
 IF stack.quantity=1 THEN DELETE FROM public.character_inventory WHERE id=stack.id;
 ELSE UPDATE public.character_inventory SET quantity=quantity-1,metadata='{}' WHERE id=stack.id; END IF;
 RETURN CASE WHEN tool THEN label||' quebrou · ' ELSE '' END;
END $$;
REVOKE ALL ON FUNCTION private.command_material(uuid,uuid,text,boolean) FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE validator text:=pg_get_functiondef('private.valid_command_sequence(text)'::regprocedure);
 sequence text:=pg_get_functiondef('private.command_sequence(private.chat_commands,uuid,text)'::regprocedure);
BEGIN
 IF strpos(validator,'viajar|item|missao|npc')=0 OR strpos(sequence,'ELSIF op=''viajar''')=0 THEN RAISE EXCEPTION 'Missing crafting hooks'; END IF;
 EXECUTE replace(validator,'viajar|item|missao|npc','viajar|item|missao|npc|material|ferramenta|evento');
 EXECUTE replace(sequence,'ELSIF op=''viajar''',$body$ELSIF op IN ('material','ferramenta') THEN
   reply:=reply||private.command_material(world,hero,parameter,op='ferramenta');
  ELSIF op='evento' THEN
   SELECT reply||btrim(event)||' · ' INTO reply FROM unnest(string_to_array(parameter,'|')) event
    WHERE btrim(event)<>'' ORDER BY random() LIMIT 1;
   IF NOT FOUND THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  ELSIF op='viajar'$body$);
END $migration$;

CREATE FUNCTION private.notify_arena_invite() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.notifications(recipient_user_id,game_system_id,type,payload,deduplication_key)
 SELECT target.user_id,c.game_system_id,'arena_invite',jsonb_build_object('challenger',sender.character_name,
   'room',c.name,'expires',NEW.expires),'arena:'||NEW.source_chat||':'||sender.id||':'||target.id||':'||floor(extract(epoch FROM NEW.expires)/300)
 FROM public.characters target,public.characters sender,public.chats c
 WHERE c.id=NEW.source_chat AND target.id=NEW.target AND sender.id=NEW.challenger
 ON CONFLICT(recipient_user_id,deduplication_key) WHERE deduplication_key IS NOT NULL DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.notify_arena_invite() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER arena_notification AFTER INSERT OR UPDATE ON private.arena_invites FOR EACH ROW EXECUTE FUNCTION private.notify_arena_invite();
