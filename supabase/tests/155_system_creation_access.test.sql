BEGIN;
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ('27000000-0000-4000-8000-000000000142','test142@example.invalid','{}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','27000000-0000-4000-8000-000000000142',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
DO $$
DECLARE mode text; doc jsonb; fields jsonb := '{"version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}]}';
BEGIN
 FOREACH mode IN ARRAY ARRAY['invite_only','approval','password'] LOOP
  doc:=public.create_system_with_access('Test '||mode,NULL,fields,ARRAY['text'],ARRAY[]::text[],
    jsonb_build_object('access_mode',mode)||CASE WHEN mode='password' THEN '{"password":"synthetic-test"}' ELSE '{}' END::jsonb);
  IF doc#>>'{system,is_public}' IS DISTINCT FROM 'false' OR NOT EXISTS(
   SELECT FROM public.game_systems WHERE id=(doc#>>'{system,id}')::uuid AND access_mode=mode AND NOT is_public
  ) THEN RAISE EXCEPTION 'Access not persisted %', mode; END IF;
 END LOOP;
 BEGIN
  PERFORM public.create_system_with_access('Rollback test',NULL,fields,ARRAY['text'],ARRAY[]::text[],'{"access_mode":"password"}');
  RAISE EXCEPTION 'Missing password accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL;
 END;
 IF EXISTS(SELECT FROM public.game_systems WHERE name='Rollback test') THEN RAISE EXCEPTION 'Public fallback'; END IF;
END $$;
ROLLBACK;
