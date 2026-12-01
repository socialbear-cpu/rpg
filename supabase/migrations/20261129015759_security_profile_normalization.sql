BEGIN;
CREATE FUNCTION private.trim_profile_text(p_value TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT pg_catalog.btrim(p_value,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
$$;
REVOKE ALL ON FUNCTION private.trim_profile_text(TEXT) FROM PUBLIC,anon,authenticated;
DO $migration$
DECLARE f REGPROCEDURE; v_definition TEXT;
BEGIN
 FOREACH f IN ARRAY ARRAY['private.is_valid_profile_patch(jsonb)'::regprocedure,'public.update_my_account_profile(jsonb)'::regprocedure] LOOP
  v_definition:=pg_catalog.pg_get_functiondef(f);
  EXECUTE pg_catalog.regexp_replace(v_definition,'\mbtrim\(','private.trim_profile_text(','g');
 END LOOP;
END;
$migration$;

CREATE OR REPLACE FUNCTION public.sync_auth_user_to_app_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_name TEXT; v_full_name TEXT;
BEGIN
 IF jsonb_typeof(NEW.raw_user_meta_data->'display_name')='string' THEN
  v_name:=private.trim_profile_text(NEW.raw_user_meta_data->>'display_name');
 END IF;
 IF jsonb_typeof(NEW.raw_user_meta_data->'full_name')='string' THEN
  v_full_name:=private.trim_profile_text(NEW.raw_user_meta_data->>'full_name');
 END IF;
 IF length(v_name) NOT BETWEEN 1 AND 80 THEN v_name:=NULL; END IF;
 IF length(v_full_name) NOT BETWEEN 1 AND 80 THEN v_full_name:=NULL; END IF;
 v_name:=coalesce(v_name,v_full_name,NULLIF(left(private.trim_profile_text(NEW.email),80),''),NULLIF(left(private.trim_profile_text(NEW.phone),80),''),'Player');
 INSERT INTO public.users(id,email) VALUES(NEW.id,NEW.email) ON CONFLICT(id) DO UPDATE SET email=excluded.email;
 INSERT INTO public.user_profiles(user_id,display_name) VALUES(NEW.id,v_name) ON CONFLICT(user_id) DO NOTHING;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_auth_user_to_app_user() FROM PUBLIC,anon,authenticated;
COMMIT;
