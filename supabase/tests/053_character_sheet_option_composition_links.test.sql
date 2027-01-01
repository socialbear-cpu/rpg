BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

SET LOCAL ROLE authenticated;

SELECT ok(
  private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"city_art","label":"Arte urbana","type":"visual_composition","composition_key":"city_art","required":false,"position":0,"width":"full","show_on_card":false},{"key":"field_art","label":"Arte rural","type":"visual_composition","composition_key":"field_art","required":false,"position":1,"width":"full","show_on_card":false},{"key":"origin","label":"Origem","type":"single_select","required":true,"position":2,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city","composition_key":"city_art"},{"label":"Campo","value":"field","composition_key":"field_art"}]}]}]}'::jsonb
  ),
  'accepts option links to compositions regardless of component ordering'
);

SELECT ok(
  NOT private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"origin","label":"Origem","type":"single_select","required":true,"position":0,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city","composition_key":"missing_art"}]}]}]}'::jsonb
  ),
  'rejects links to compositions that do not exist in the same step'
);

SELECT ok(
  NOT private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"city_art","label":"Arte urbana","type":"visual_composition","composition_key":"city_art","required":false,"position":0,"width":"full","show_on_card":false},{"key":"origin","label":"Origem","type":"single_select","required":true,"position":1,"width":"full","show_on_card":false,"presentation":"canvas","options":[{"label":"Cidade","value":"city","composition_key":"city_art","x":5,"y":5,"width":30,"height":30,"rotation":0}]}]}]}'::jsonb
  ),
  'rejects general composition links on canvas options'
);

SELECT ok(
  private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"origin","label":"Origem","type":"single_select","required":true,"position":0,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city"}]}]}]}'::jsonb
  ),
  'continues accepting existing definitions without composition links'
);

RESET ROLE;
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
  ('e5100000-0000-4000-8000-000000000001','links-owner@test.invalid','{}'),
  ('e5100000-0000-4000-8000-000000000002','links-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id)
VALUES ('e5200000-0000-4000-8000-000000000001','links-test','Links','e5100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
  ('e5100000-0000-4000-8000-000000000001','e5200000-0000-4000-8000-000000000001','owner'),
  ('e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','user')
ON CONFLICT DO NOTHING;
INSERT INTO public.game_system_character_sheets(game_system_id,definition)
VALUES ('e5200000-0000-4000-8000-000000000001','{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[
  {"key":"origin","label":"Origem","type":"single_select","required":false,"position":0,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city","composition_key":"map"}]},
  {"key":"map","label":"Mapa","type":"visual_composition","composition_key":"map","required":false,"position":1,"width":"full","show_on_card":false},
  {"key":"district","label":"Bairro","type":"single_select","presentation":"canvas","composition_key":"map","required":false,"position":2,"width":"full","show_on_card":false,"options":[{"label":"Centro","value":"center","x":10,"y":10,"width":40,"height":35,"rotation":0}]},
  {"key":"port","label":"Porto","type":"visual_composition","composition_key":"port","required":false,"position":3,"width":"full","show_on_card":false}
]}]}') ON CONFLICT(game_system_id) DO UPDATE SET definition=excluded.definition;

CREATE FUNCTION pg_temp.add_hero(hero uuid, hero_name text, answers jsonb) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
  VALUES (hero,'e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001',hero_name,answers)
$$;
CREATE FUNCTION pg_temp.publish_sheet(sheet jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  sys uuid := 'e5200000-0000-4000-8000-000000000001';
  revision int := (public.manage_character_sheet('draft',sys,NULL,'{}')#>>'{data,revision}')::int;
  saved jsonb;
BEGIN
  saved := public.manage_character_sheet('save_draft',sys,NULL,jsonb_build_object('expected_revision',revision,'definition',sheet));
  IF saved->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'Unexpected draft result %',saved; END IF;
  RETURN public.manage_character_sheet('publish',sys,NULL,jsonb_build_object('expected_revision',revision+1));
END $$;

SELECT pg_temp.add_hero('e5300000-0000-4000-8000-000000000001','Lia','{"origin":"city","district":"center"}');
SELECT set_config('request.jwt.claim.sub','e5100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
CREATE TEMP TABLE links AS SELECT public.manage_character_sheet('draft','e5200000-0000-4000-8000-000000000001',NULL,'{}')#>'{data,definition}' AS sheet;
UPDATE links SET sheet=jsonb_set(sheet,'{steps,0,components,0,options,0,composition_key}','"port"');
SELECT is(pg_temp.publish_sheet(sheet)->>'status','ok','publish replacement composition') FROM links;
RESET ROLE;
SELECT pg_temp.add_hero('e5300000-0000-4000-8000-000000000002','Ivo','{"origin":"city"}');
SET LOCAL ROLE authenticated;
UPDATE links SET sheet=sheet #- '{steps,0,components,0,options,0,composition_key}' #- '{steps,0,components,3}';
SELECT is(pg_temp.publish_sheet(sheet)->>'status','ok','unlink and remove the second composition') FROM links;
SELECT is(pg_temp.publish_sheet(sheet #- '{steps,0,components,2}' #- '{steps,0,components,1}')#>>'{impact,issues,0,reason}',
  'used_field_removed','an answer in the first publication still protects its field') FROM links;
RESET ROLE;
SELECT pg_temp.add_hero('e5300000-0000-4000-8000-000000000003','Eva','{"origin":"city"}');
SELECT is((SELECT attributes FROM public.characters WHERE id='e5300000-0000-4000-8000-000000000001'),
  '{"origin":"city","district":"center"}'::jsonb,'original answers remain intact');
SELECT set_config('request.jwt.claim.sub','e5100000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
SELECT is(public.get_character_sheet_version('e5200000-0000-4000-8000-000000000001',hero)
  #>'{definition,steps,0,components,0,options,0}', expected, message)
FROM (VALUES
  ('e5300000-0000-4000-8000-000000000001'::uuid,'{"label":"Cidade","value":"city","composition_key":"map"}'::jsonb,'original character keeps the map'),
  ('e5300000-0000-4000-8000-000000000002','{"label":"Cidade","value":"city","composition_key":"port"}','second character keeps the port'),
  ('e5300000-0000-4000-8000-000000000003','{"label":"Cidade","value":"city"}','new character uses the unlinked option')
) AS versions(hero,expected,message);

SELECT * FROM finish();
ROLLBACK;
