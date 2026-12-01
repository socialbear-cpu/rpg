BEGIN;
-- Verified provider factors are the opt-in state; editable user metadata is not authority.
CREATE FUNCTION private.mfa_satisfied()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND (
   COALESCE((SELECT auth.jwt())->>'aal','aal1')='aal2'
   OR NOT EXISTS(SELECT 1 FROM auth.mfa_factors
     WHERE user_id=(SELECT auth.uid()) AND status='verified'));
$$;
REVOKE ALL ON FUNCTION private.mfa_satisfied() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.mfa_satisfied() TO authenticated;

CREATE OR REPLACE FUNCTION private.active_user_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT account.id FROM public.users account
 WHERE account.id=(SELECT auth.uid()) AND account.is_active
   AND (SELECT private.mfa_satisfied());
$$;

CREATE OR REPLACE FUNCTION public.get_my_security_status()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
   'is_active',COALESCE((SELECT is_active FROM public.users WHERE id=(SELECT auth.uid())),false),
   'aal',COALESCE((SELECT auth.jwt())->>'aal','aal1'),
   'mfa_required',EXISTS(SELECT 1 FROM auth.mfa_factors WHERE user_id=(SELECT auth.uid()) AND status='verified'));
$$;

-- Recovery/deletion guards must follow the same per-account policy.
DO $migration$
DECLARE f REGPROCEDURE; v_before TEXT; v_after TEXT;
BEGIN
 FOREACH f IN ARRAY ARRAY[
   'public.set_my_account_active(boolean)'::regprocedure,
   'public.delete_my_account()'::regprocedure,
   'public.get_my_account_settings()'::regprocedure
 ] LOOP
  v_before:=pg_catalog.pg_get_functiondef(f);
  v_after:=replace(v_before, $old$(SELECT auth.jwt())->>'aal' IS DISTINCT FROM 'aal2'$old$,
                            $new$NOT private.mfa_satisfied()$new$);
  IF v_after=v_before THEN RAISE EXCEPTION 'Expected previous MFA guard in %',f; END IF;
  EXECUTE v_after;
 END LOOP;
END;
$migration$;
COMMIT;
