BEGIN;
CREATE FUNCTION private.consume_transaction_quota(p_bucket TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_setting TEXT;
BEGIN
 IF p_bucket NOT IN ('messages','mutations') OR p_bucket IS NULL THEN RAISE EXCEPTION 'Invalid operation bucket' USING ERRCODE='22023'; END IF;
 v_setting:='rpg.quota_'||p_bucket;
 IF current_setting(v_setting,true)='consumed' THEN RETURN; END IF;
 PERFORM private.consume_write_quota(p_bucket);
 PERFORM set_config(v_setting,'consumed',true);
END;
$$;
REVOKE ALL ON FUNCTION private.consume_transaction_quota(TEXT) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.consume_transaction_quota(TEXT) TO authenticated;

CREATE FUNCTION private.meter_application_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 -- Operators/fixtures without a user JWT are not client traffic. RLS and the
 -- identity boundary reject unauthorized clients independently of metering.
 IF (SELECT auth.jwt())->>'role'='authenticated' AND (SELECT private.active_user_id()) IS NOT NULL THEN
  PERFORM private.consume_transaction_quota(CASE WHEN TG_TABLE_NAME IN ('messages','direct_messages','profile_comments','social_group_messages') THEN 'messages' ELSE 'mutations' END);
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.meter_application_write() FROM PUBLIC,anon,authenticated;

DO $migration$
DECLARE f REGPROCEDURE; v_definition TEXT; t RECORD;
BEGIN
 -- Share one transaction allowance between the gateway, RPC and table effects.
 FOREACH f IN ARRAY ARRAY[
  'public.enforce_security_request()'::regprocedure,
  'public.room_operation(text,uuid,uuid,jsonb)'::regprocedure,
  'public.social_groups_action(text,uuid,jsonb)'::regprocedure
 ] LOOP
  v_definition:=pg_catalog.pg_get_functiondef(f);
  v_definition:=pg_catalog.replace(v_definition,'private.consume_write_quota(','private.consume_transaction_quota(');
  IF f='public.enforce_security_request()'::regprocedure THEN
   v_definition:=pg_catalog.replace(v_definition,'^(create_|','^(request_|create_|');
  END IF;
  EXECUTE v_definition;
 END LOOP;
 -- Statement effects cover GraphQL and future RPC names without depending on
 -- PostgREST's pre-request hook. No trigger runs for SELECT or polling.
 FOR t IN SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname='public' LOOP
  EXECUTE pg_catalog.format('CREATE TRIGGER meter_application_write AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION private.meter_application_write()',t.tablename);
 END LOOP;
END;
$migration$;
CREATE TRIGGER meter_application_write AFTER INSERT OR UPDATE OR DELETE ON storage.objects
FOR EACH STATEMENT EXECUTE FUNCTION private.meter_application_write();
COMMIT;
