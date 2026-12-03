BEGIN;
-- Standalone API compatibility: this intentionally has no dependency on migrations 043–050.
-- It exposes only the caller's account state, trusted JWT assurance and verified-factor presence.
CREATE OR REPLACE FUNCTION public.get_my_security_status()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
   'is_active',COALESCE((SELECT is_active FROM public.users WHERE id=(SELECT auth.uid())),false),
   'aal',COALESCE((SELECT auth.jwt())->>'aal','aal1'),
   'mfa_required',EXISTS(SELECT 1 FROM auth.mfa_factors
     WHERE user_id=(SELECT auth.uid()) AND status='verified'));
$$;
REVOKE ALL ON FUNCTION public.get_my_security_status() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_security_status() TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
