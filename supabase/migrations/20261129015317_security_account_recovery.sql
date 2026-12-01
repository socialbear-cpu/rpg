BEGIN;
-- Preserve the active-account implementation and its original RPG rules.
ALTER FUNCTION public.get_my_account_settings() SET SCHEMA private;
ALTER FUNCTION private.get_my_account_settings() RENAME TO get_active_account_settings;
REVOKE ALL ON FUNCTION private.get_active_account_settings() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.get_my_account_settings()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_user UUID := (SELECT auth.uid()); v_active BOOLEAN;
BEGIN
 IF v_user IS NULL OR (SELECT auth.jwt())->>'aal' IS DISTINCT FROM 'aal2' THEN RETURN NULL; END IF;
 SELECT is_active INTO v_active FROM public.users WHERE id=v_user;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF v_active THEN RETURN private.get_active_account_settings(); END IF;
 -- A disabled account needs a recovery screen, not access to game/profile data.
 RETURN jsonb_build_object('user_id',v_user,'email',(SELECT auth.jwt())->>'email',
  'is_active',false,'profile',jsonb_build_object('username',NULL,'display_name','Conta desativada','phone',NULL),
  'owned_systems','[]'::jsonb,'incoming_transfers','[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_account_settings() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_account_settings() TO authenticated;
COMMIT;
