CREATE FUNCTION private.command_campaign(system_id uuid,hero uuid,room_id uuid,r jsonb)
RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE entity text; item uuid; quest uuid; accepted jsonb;
BEGIN
 IF coalesce(r->>'npc','')<>'' THEN
  IF NOT private.system_module_enabled(system_id,'npcs') THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  SELECT name INTO STRICT entity FROM private.entity_templates
   WHERE game_system_id=system_id AND kind='npc' AND visibility='members' AND NOT archived
   AND (locality_id IS NULL OR locality_id=room_id) AND lower(name)=lower(r->>'npc') FOR SHARE;
 END IF;
 IF coalesce(r->>'mission','')<>'' THEN
  IF NOT private.system_module_enabled(system_id,'missions') THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  SELECT id INTO STRICT quest FROM private.missions WHERE game_system_id=system_id
   AND active AND visibility='members' AND lower(title)=lower(r->>'mission');
  accepted:=public.transition_system_mission(system_id,'accept',quest,hero);
  IF accepted->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'command_unavailable'; END IF;
 END IF;
 IF coalesce(r->>'item','')<>'' THEN
  IF NOT private.system_module_enabled(system_id,'inventory') THEN RAISE EXCEPTION 'command_unavailable'; END IF;
  SELECT id INTO STRICT item FROM public.items WHERE game_system_id=system_id
   AND NOT is_archived AND slug=r->>'item' FOR SHARE;
  PERFORM private.apply_frozen_campaign_reward(system_id,hero,jsonb_build_object(
   'item_id',item,'quantity',1,'currency_amount',0),gen_random_uuid(),'chat_command',null);
 END IF;
 RETURN entity;
EXCEPTION WHEN no_data_found OR too_many_rows THEN RAISE EXCEPTION 'command_unavailable';
END $$;
REVOKE ALL ON FUNCTION private.command_campaign(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE
 validator text:=pg_get_functiondef('private.valid_chat_rules(jsonb)'::regprocedure);
 engine text:=pg_get_functiondef('private.run_chat_rules(private.chat_commands,uuid)'::regprocedure);
 expansion text:=pg_get_functiondef('private.expand_chat_command()'::regprocedure);
BEGIN
 IF strpos(validator,'''failure'',''restore''')=0 OR strpos(engine,'IF passed THEN')=0
  OR strpos(expansion,'command.response:=replace(replace(')=0 THEN RAISE EXCEPTION 'Missing command hooks'; END IF;
 EXECUTE replace(validator,'''failure'',''restore''','''failure'',''restore'',''mission'',''npc'',''item''');
 engine:=replace(engine,'lvl int;','lvl int; npc_name text;');
 engine:=replace(engine,'IF passed THEN','IF passed THEN
   npc_name:=private.command_campaign(ch.game_system_id,hero,cmd.chat_id,r);');
 EXECUTE replace(engine,'''name'',ch.character_name','''name'',ch.character_name,''npc'',npc_name');
 EXECUTE replace(expansion,'command.response:=replace(replace(',
  'IF outcome->>''npc'' IS NOT NULL THEN command.response:=(outcome->>''npc'')||'' · ''||command.response; END IF;
   command.response:=replace(replace(');
END $migration$;
