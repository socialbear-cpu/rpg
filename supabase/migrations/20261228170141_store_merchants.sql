CREATE TABLE private.store_merchants(
 store uuid PRIMARY KEY REFERENCES private.storefronts ON DELETE CASCADE,
 npc uuid NOT NULL REFERENCES private.entity_templates ON DELETE CASCADE
);
REVOKE ALL ON private.store_merchants FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE write_sql text:=pg_get_functiondef('public.configure_system_storefront(uuid,text,jsonb)'::regprocedure);
 read_sql text:=pg_get_functiondef('public.read_system_storefronts(uuid,uuid,integer)'::regprocedure);
BEGIN
 IF strpos(write_sql,'shop_id UUID;')=0 OR strpos(write_sql,'IF room_id IS NOT NULL AND room_id')=0
 OR strpos(write_sql,'ELSIF p_action = ''offer''')=0 OR strpos(read_sql,'SELECT s.*, c.name AS location_name')=0
 THEN RAISE EXCEPTION 'Missing store extension hooks'; END IF;
 write_sql:=replace(write_sql,'shop_id UUID;','shop_id UUID; merchant_id uuid;');
 write_sql:=replace(write_sql,'p_input - ARRAY[''id'',''name''','p_input - ARRAY[''merchant'',''id'',''name''');
 write_sql:=replace(write_sql,'IF room_id IS NOT NULL AND room_id',$body$
    IF coalesce(btrim(p_input->>'merchant'),'')<>'' THEN
     IF NOT private.system_module_enabled(p_system,'npcs') THEN RETURN '{"status":"invalid_input"}'; END IF;
     BEGIN
      SELECT e.id INTO STRICT merchant_id FROM private.entity_templates e WHERE e.game_system_id=p_system AND e.kind='npc'
       AND e.visibility='members' AND NOT e.archived AND (e.locality_id IS NULL OR e.locality_id=room_id)
       AND lower(e.name)=lower(btrim(p_input->>'merchant')) FOR SHARE;
     EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN '{"status":"invalid_input"}'; END;
    END IF;
    IF room_id IS NOT NULL AND room_id$body$);
 EXECUTE replace(write_sql,'ELSIF p_action = ''offer''',$body$
    IF p_input ? 'merchant' THEN
     DELETE FROM private.store_merchants WHERE store=target;
     IF merchant_id IS NOT NULL THEN INSERT INTO private.store_merchants VALUES(target,merchant_id); END IF;
    END IF;
   ELSIF p_action = 'offer'$body$);
 EXECUTE replace(read_sql,'SELECT s.*, c.name AS location_name',$body$
    SELECT s.*, c.name AS location_name,
     (SELECT e.name FROM private.store_merchants sm JOIN private.entity_templates e ON e.id=sm.npc
      WHERE sm.store=s.id AND e.game_system_id=p_system AND e.kind='npc' AND e.visibility='members'
      AND NOT e.archived AND private.system_module_enabled(p_system,'npcs')
      AND (e.locality_id IS NULL OR e.locality_id=s.location_id)) AS merchant$body$);
END $migration$;
