BEGIN;
-- Every business function and restrictive policy uses this identity boundary.
-- JWT assurance is verified by Supabase before reaching PostgreSQL.
CREATE OR REPLACE FUNCTION private.active_user_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT account.id FROM public.users account
 WHERE account.id=(SELECT auth.uid()) AND account.is_active
   AND (SELECT auth.jwt())->>'aal'='aal2';
$$;

CREATE FUNCTION public.get_my_security_status()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
   'is_active',COALESCE((SELECT is_active FROM public.users WHERE id=(SELECT auth.uid())),false),
   'aal',COALESCE((SELECT auth.jwt())->>'aal','aal1'));
$$;
REVOKE ALL ON FUNCTION public.get_my_security_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_security_status() TO authenticated;

-- Inactive accounts may recover/reactivate, but still need their second factor.
DO $migration$
DECLARE f REGPROCEDURE; v_definition TEXT;
BEGIN
 FOREACH f IN ARRAY ARRAY['public.set_my_account_active(boolean)'::regprocedure,'public.delete_my_account()'::regprocedure] LOOP
  v_definition:=pg_catalog.pg_get_functiondef(f);
  v_definition:=pg_catalog.regexp_replace(v_definition,'\mBEGIN\M',
   $guard$BEGIN
    IF (SELECT auth.jwt())->>'aal' IS DISTINCT FROM 'aal2' THEN
      RETURN jsonb_build_object('status','unauthorized');
    END IF;$guard$,'i');
  EXECUTE v_definition;
 END LOOP;
END;
$migration$;
COMMIT;
