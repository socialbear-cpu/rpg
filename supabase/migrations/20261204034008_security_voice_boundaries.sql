BEGIN;
-- Integrate voice tables created after the original hardening. Requires 043-050.
DO $preflight$
BEGIN
 IF to_regprocedure('private.active_user_id()') IS NULL
 OR to_regprocedure('private.mfa_satisfied()') IS NULL
 OR to_regprocedure('private.consume_transaction_quota(text)') IS NULL THEN
  RAISE EXCEPTION 'Apply the reconciled optional-MFA hardening before voice boundaries';
 END IF;
 IF to_regprocedure('private.voice_lobby_consume_quota(text)') IS NULL
 OR position('private.voice_lobby_consume_quota(' IN coalesce(pg_get_functiondef(to_regprocedure('private.voice_lobby(text,uuid,uuid,uuid,jsonb)')),''))=0 THEN
  RAISE EXCEPTION 'Install voice compatibility 053 before voice boundaries';
 END IF;
END;
$preflight$;

CREATE OR REPLACE FUNCTION private.voice_lobby_consume_quota(p_bucket TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $quota$
BEGIN
 PERFORM private.consume_transaction_quota(p_bucket);
END;
$quota$;
REVOKE ALL ON FUNCTION private.voice_lobby_consume_quota(TEXT) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.meter_application_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $meter$
BEGIN
 IF (SELECT auth.jwt())->>'role'='authenticated' AND (SELECT private.active_user_id()) IS NOT NULL THEN
  PERFORM private.consume_transaction_quota(CASE WHEN TG_TABLE_NAME IN
   ('messages','direct_messages','profile_comments','social_group_messages','system_lobby_messages')
   THEN 'messages' ELSE 'mutations' END);
 END IF;
 RETURN NULL;
END;
$meter$;
REVOKE ALL ON FUNCTION private.meter_application_write() FROM PUBLIC,anon,authenticated;

DO $voice$
DECLARE v_table TEXT;
BEGIN
 FOREACH v_table IN ARRAY ARRAY['voice_tables','voice_table_tokens','system_lobby_messages'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',v_table);
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=v_table AND policyname='account_must_be_active') THEN
   EXECUTE format('CREATE POLICY account_must_be_active ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT private.active_user_id()) IS NOT NULL) WITH CHECK ((SELECT private.active_user_id()) IS NOT NULL)',v_table);
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=format('public.%I',v_table)::regclass AND tgname='meter_application_write' AND NOT tgisinternal) THEN
   EXECUTE format('CREATE TRIGGER meter_application_write AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION private.meter_application_write()',v_table);
  END IF;
 END LOOP;
END;
$voice$;
COMMIT;
