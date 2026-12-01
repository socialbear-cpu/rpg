BEGIN;

-- Never let a table endpoint bypass the lifecycle RPC's recent-email check.
REVOKE DELETE ON TABLE public.game_systems FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.active_user_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT account.id FROM public.users account
  WHERE account.id = (SELECT auth.uid()) AND account.is_active;
$$;
REVOKE ALL ON FUNCTION private.active_user_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.active_user_id() TO authenticated;

-- Apply the same identity boundary to existing privileged RPCs and helpers,
-- including functions that bypass RLS. Preserve only the explicit recovery API.
-- This additive rewrite follows the existing migration pattern for evolving
-- function definitions without changing their signatures, defaults or grants.
DO $migration$
DECLARE f RECORD; v_definition TEXT;
BEGIN
  FOR f IN
    SELECT p.oid FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
    JOIN pg_catalog.pg_language l ON l.oid=p.prolang
    WHERE n.nspname IN ('public','private') AND l.lanname IN ('sql','plpgsql')
      AND p.prokind='f'
      AND p.proname NOT IN ('active_user_id','get_my_account_status',
        'set_my_account_active','delete_my_account','_has_recent_email_sign_in')
  LOOP
    v_definition := pg_catalog.pg_get_functiondef(f.oid);
    IF v_definition ~ '\mauth\.uid\(\)' THEN
      EXECUTE pg_catalog.regexp_replace(v_definition,
        '\mauth\.uid\(\)', 'private.active_user_id()', 'g');
    END IF;
  END LOOP;
END;
$migration$;

-- Restrictive policies also protect direct table access and Realtime.
DO $migration$
DECLARE t RECORD;
BEGIN
  FOR t IN SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname='public' LOOP
    EXECUTE pg_catalog.format(
      'CREATE POLICY account_must_be_active ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT private.active_user_id()) IS NOT NULL) WITH CHECK ((SELECT private.active_user_id()) IS NOT NULL)',
      t.tablename);
  END LOOP;
END;
$migration$;
CREATE POLICY cover_account_must_be_active ON storage.objects
AS RESTRICTIVE FOR ALL TO authenticated
USING (bucket_id <> 'game-system-covers' OR (SELECT private.active_user_id()) IS NOT NULL)
WITH CHECK (bucket_id <> 'game-system-covers' OR (SELECT private.active_user_id()) IS NOT NULL);

-- Remove both table-level and historical column-level UPDATE grants. Only
-- username uses a direct table update; other fields go through the guarded RPC.
REVOKE UPDATE ON TABLE public.user_profiles FROM PUBLIC, anon, authenticated;
DO $migration$
DECLARE v_columns TEXT;
BEGIN
  SELECT pg_catalog.string_agg(pg_catalog.quote_ident(attname), ', ')
  INTO v_columns FROM pg_catalog.pg_attribute
  WHERE attrelid='public.user_profiles'::regclass AND attnum>0 AND NOT attisdropped;
  EXECUTE 'REVOKE UPDATE (' || v_columns || ') ON public.user_profiles FROM PUBLIC, anon, authenticated';
END;
$migration$;
GRANT UPDATE (username) ON public.user_profiles TO authenticated;

CREATE FUNCTION private.is_valid_profile_patch(p_patch JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE k TEXT; v JSONB; s TEXT;
BEGIN
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' OR p_patch='{}'::jsonb THEN RETURN false; END IF;
  FOR k,v IN SELECT * FROM jsonb_each(p_patch) LOOP
    IF k NOT IN ('display_name','avatar_url','banner_url','bio','status','interests','phone') THEN RETURN false; END IF;
    IF k='interests' THEN
      IF jsonb_typeof(v)<>'array' THEN RETURN false; END IF;
      IF jsonb_array_length(v)>12 OR EXISTS(
        SELECT 1 FROM jsonb_array_elements(v) item
        WHERE jsonb_typeof(item)<>'string' OR length(btrim(item #>> '{}')) NOT BETWEEN 1 AND 40
      ) THEN RETURN false; END IF;
      CONTINUE;
    END IF;
    IF v='null'::jsonb THEN
      IF k='display_name' THEN RETURN false; END IF;
      CONTINUE;
    END IF;
    IF jsonb_typeof(v)<>'string' THEN RETURN false; END IF;
    s := v #>> '{}';
    IF k='display_name' AND length(btrim(s)) NOT BETWEEN 1 AND 80 THEN RETURN false; END IF;
    IF k='bio' AND length(s)>500 THEN RETURN false; END IF;
    IF k='status' AND length(btrim(s))>120 THEN RETURN false; END IF;
    IF k='phone' AND (length(btrim(s))>32 OR btrim(s) !~ '^[+0-9().[:space:]-]*$') THEN RETURN false; END IF;
    IF k IN ('avatar_url','banner_url') AND (
      length(s)>2048 OR s !~* '^https://[^[:space:]/?#]+([/?#][^[:space:]]*)?$'
    ) THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION private.is_valid_profile_patch(JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_my_account_profile(p_patch JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_user UUID := (SELECT private.active_user_id()); v_profile public.user_profiles%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RETURN jsonb_build_object('status','unauthorized'); END IF;
  IF NOT private.is_valid_profile_patch(p_patch) THEN RETURN jsonb_build_object('status','invalid_patch'); END IF;
  IF p_patch ? 'phone' AND NOT private._has_recent_email_sign_in() THEN
    RETURN jsonb_build_object('status','email_confirmation_required');
  END IF;
  UPDATE public.user_profiles profile SET
    display_name=CASE WHEN p_patch ? 'display_name' THEN btrim(p_patch->>'display_name') ELSE profile.display_name END,
    phone=CASE WHEN p_patch ? 'phone' THEN btrim(p_patch->>'phone') ELSE profile.phone END,
    avatar_url=CASE WHEN p_patch ? 'avatar_url' THEN p_patch->>'avatar_url' ELSE profile.avatar_url END,
    banner_url=CASE WHEN p_patch ? 'banner_url' THEN p_patch->>'banner_url' ELSE profile.banner_url END,
    bio=CASE WHEN p_patch ? 'bio' THEN p_patch->>'bio' ELSE profile.bio END,
    status=CASE WHEN p_patch ? 'status' THEN btrim(p_patch->>'status') ELSE profile.status END,
    interests=CASE WHEN p_patch ? 'interests' THEN ARRAY(SELECT btrim(value) FROM jsonb_array_elements_text(p_patch->'interests')) ELSE profile.interests END,
    updated_at=now()
  WHERE profile.user_id=v_user RETURNING * INTO v_profile;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
  RETURN jsonb_build_object('status','updated','profile',jsonb_build_object(
    'user_id',v_profile.user_id,'username',v_profile.username,
    'username_change_used',v_profile.username_change_used,
    'display_name',v_profile.display_name,'phone',v_profile.phone,
    'avatar_url',v_profile.avatar_url,'banner_url',v_profile.banner_url,
    'bio',v_profile.bio,'status',v_profile.status,'interests',to_jsonb(v_profile.interests)));
END;
$$;
REVOKE ALL ON FUNCTION public.update_my_account_profile(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_account_profile(JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.sync_auth_user_to_app_user() FROM PUBLIC, anon, authenticated;
COMMIT;
