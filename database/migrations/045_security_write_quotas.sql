BEGIN;
CREATE TABLE private.request_quotas (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL CHECK(bucket IN ('messages','mutations')),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_count INTEGER NOT NULL CHECK(request_count>0),
  PRIMARY KEY(user_id,bucket)
);
REVOKE ALL ON private.request_quotas FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.consume_write_quota(p_bucket TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_user UUID := (SELECT private.active_user_id()); v_limit INTEGER; v_count INTEGER;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authenticated second factor required' USING ERRCODE='42501'; END IF;
  IF p_bucket NOT IN ('messages','mutations') OR p_bucket IS NULL THEN
    RAISE EXCEPTION 'Invalid operation bucket' USING ERRCODE='22023';
  END IF;
  v_limit := CASE WHEN p_bucket='messages' THEN 30 ELSE 120 END;
  INSERT INTO private.request_quotas(user_id,bucket,request_count) VALUES(v_user,p_bucket,1)
  ON CONFLICT(user_id,bucket) DO UPDATE SET
    request_count=CASE WHEN request_quotas.window_started_at<=now()-interval '1 minute' THEN 1 ELSE request_quotas.request_count+1 END,
    window_started_at=CASE WHEN request_quotas.window_started_at<=now()-interval '1 minute' THEN now() ELSE request_quotas.window_started_at END
  WHERE request_quotas.window_started_at<=now()-interval '1 minute' OR request_quotas.request_count<v_limit
  RETURNING request_count INTO v_count;
  IF v_count IS NULL THEN
    PERFORM set_config('response.headers','[{"Retry-After":"60"}]',true);
    RAISE EXCEPTION 'Too many operations. Try again shortly.' USING ERRCODE='PT429';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.consume_write_quota(TEXT) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.consume_write_quota(TEXT) TO authenticated;

CREATE FUNCTION public.enforce_security_request()
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_path TEXT := ltrim(current_setting('request.path',true),'/'); v_method TEXT := current_setting('request.method',true); v_name TEXT;
BEGIN
  IF (SELECT auth.jwt())->>'role' IS DISTINCT FROM 'authenticated' THEN RETURN; END IF;
  IF v_method IS NULL OR v_method NOT IN ('POST','PUT','PATCH','DELETE') THEN RETURN; END IF;
  IF v_path LIKE 'rpc/%' THEN
    v_name := split_part(v_path,'/',2);
    -- Multiplexed RPCs meter their mutating actions below; their read/polling
    -- actions must remain read-only and consume no write quota.
    IF v_name IN ('room_operation','social_groups_action') THEN RETURN; END IF;
    IF v_name !~ '^(create_|update_|set_|delete_|send_|respond_|accept_|cancel_|remove_|mark_|join_|claim_|take_|purchase_|replace_|manage_|counter_|heartbeat_)' THEN RETURN; END IF;
    -- Inactive accounts need the separately email+MFA guarded recovery API.
    IF v_name IN ('set_my_account_active','delete_my_account') THEN RETURN; END IF;
    PERFORM private.consume_write_quota(CASE WHEN v_name IN ('send_direct_message','create_profile_comment') THEN 'messages' ELSE 'mutations' END);
  ELSE
    PERFORM private.consume_write_quota('mutations');
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_security_request() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_security_request() TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.room_operation(p_action TEXT,p_chat UUID,p_character UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}')
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_action NOT IN ('messages','settings') THEN
   PERFORM private.consume_write_quota(CASE WHEN p_action='send' THEN 'messages' ELSE 'mutations' END);
 END IF;
 RETURN private.room_operation(p_action,p_chat,p_character,p_payload);
END;
$$;
CREATE OR REPLACE FUNCTION public.social_groups_action(p_action TEXT,p_group UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}')
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_action NOT IN ('list','read') THEN
   PERFORM private.consume_write_quota(CASE WHEN p_action='send' THEN 'messages' ELSE 'mutations' END);
 END IF;
 RETURN private.social_groups_action(p_action,p_group,p_payload);
END;
$$;

-- Serialize the existing password-attempt decision for one account/system.
-- A transaction advisory lock also handles a counter row that does not exist yet.
DO $migration$
DECLARE v_definition TEXT;
BEGIN
 v_definition:=pg_catalog.pg_get_functiondef('private._join_game_system_with_password(uuid,text)'::regprocedure);
 v_definition:=pg_catalog.replace(v_definition,
  'SELECT * INTO v_attempt FROM private.system_password_attempts',
  'PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text || p_system_id::text, 0));
    SELECT * INTO v_attempt FROM private.system_password_attempts');
 EXECUTE v_definition;
END;
$migration$;

-- Refuse to replace an unrelated deployment hook silently.
DO $migration$
DECLARE v_existing TEXT;
BEGIN
 SELECT split_part(setting,'=',2) INTO v_existing
 FROM pg_catalog.pg_db_role_setting s JOIN pg_catalog.pg_roles r ON r.oid=s.setrole,
 LATERAL unnest(s.setconfig) setting
 WHERE r.rolname='authenticator' AND setting LIKE 'pgrst.db_pre_request=%' LIMIT 1;
 IF v_existing IS NOT NULL AND v_existing NOT IN ('','public.enforce_security_request') THEN
  RAISE EXCEPTION 'Existing PostgREST pre-request hook requires explicit composition';
 END IF;
END;
$migration$;
ALTER ROLE authenticator SET pgrst.db_pre_request='public.enforce_security_request';
NOTIFY pgrst,'reload config';
COMMIT;
