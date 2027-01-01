BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Store administration: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('e5100000-0000-4000-8000-000000000001','p3-store-owner@test.invalid','{}'),('e5100000-0000-4000-8000-000000000002','p3-store-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('e5200000-0000-4000-8000-000000000001','p3-store','P3 Store','e5100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('e5100000-0000-4000-8000-000000000001','e5200000-0000-4000-8000-000000000001','owner'),('e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES('e5200000-0000-4000-8000-000000000001','{"version":1,"layout_mode":"step_by_step","steps":[{"key":"main","label":"Main","position":0,"components":[{"key":"strength","label":"Strength","type":"number","required":false,"position":0,"width":"full","show_on_card":false}]}]}') ON CONFLICT(game_system_id) DO UPDATE SET definition=excluded.definition;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('e5300000-0000-4000-8000-000000000001','e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','P3 Buyer');


UPDATE public.characters SET attributes='{"strength":7}' WHERE id='e5300000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','e5100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE p3_sheet AS SELECT public.manage_character_sheet('draft','e5200000-0000-4000-8000-000000000001',NULL,'{}')->'data' value;
SELECT pg_temp.require((SELECT value->>'revision'='1' FROM p3_sheet),'initial editorial revision');
SELECT pg_temp.require(public.manage_character_sheet('save_draft','e5200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('expected_revision',1,'definition',(SELECT jsonb_set(value->'definition','{steps,0,components,0,label}','"Power"') FROM p3_sheet)))->>'status'='ok','save compatible draft');
SELECT pg_temp.require(public.manage_character_sheet('publish','e5200000-0000-4000-8000-000000000001',NULL,'{"expected_revision":1}')->>'status'='conflict','stale editor rejected');
SELECT pg_temp.require(public.manage_character_sheet('save_draft','e5200000-0000-4000-8000-000000000001',NULL,
  jsonb_build_object('expected_revision',1,'definition',value->'definition'))->>'status'='conflict','stale save rejected') FROM p3_sheet;
SELECT pg_temp.require(public.manage_character_sheet('restore','e5200000-0000-4000-8000-000000000001',
  (value->>'published_id')::uuid,'{"expected_revision":1}')->>'status'='conflict','stale restore rejected') FROM p3_sheet;
SELECT pg_temp.require(public.manage_character_sheet('draft','e5200000-0000-4000-8000-000000000001',NULL,'{}')#>'{data}' =
  jsonb_set(jsonb_set(value,'{revision}','2'),'{definition,steps,0,components,0,label}','"Power"'),
  'stale requests preserve the latest draft, revision and publication') FROM p3_sheet;
SELECT pg_temp.require(public.manage_character_sheet('publish','e5200000-0000-4000-8000-000000000001',NULL,'{"expected_revision":2}')->>'status'='ok','publish label rename');
SELECT pg_temp.require(public.get_character_sheet_version('e5200000-0000-4000-8000-000000000001','e5300000-0000-4000-8000-000000000001')->'definition'->'steps'->0->'components'->0->>'label'='Strength','bound character keeps initial version');
SELECT pg_temp.require(public.manage_character_sheet('save_draft','e5200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('expected_revision',3,'definition',(SELECT jsonb_set(value->'definition','{steps,0,components}','[]') FROM p3_sheet)))->>'status'='ok','save incompatible draft without touching publication');
SELECT pg_temp.require(public.manage_character_sheet('publish','e5200000-0000-4000-8000-000000000001',NULL,'{"expected_revision":4}')#>>'{impact,issues,0,reason}'='used_field_removed','used field removal blocked');
SELECT pg_temp.require(public.manage_character_sheet('impact','e5200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('definition',(SELECT jsonb_set(value->'definition','{steps,0,components,0,type}','"short_text"') FROM p3_sheet)))#>>'{data,issues,0,reason}'='used_type_changed','answered field type change is incompatible');
SELECT pg_temp.require(public.manage_character_sheet('impact','e5200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('definition',(SELECT jsonb_insert(value->'definition','{steps,0,components,1}','{"key":"origin","label":"Origin","type":"short_text","required":true,"position":1,"width":"full","show_on_card":false}') FROM p3_sheet)))#>>'{data,issues,0,reason}'='required_without_default','new required field without a default is incompatible');

RESET ROLE;
INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES
 ('e5300000-0000-4000-8000-000000000002','e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','P3 New Buyer','{"strength":11}');
CREATE TEMP TABLE p3_bindings AS SELECT id, sheet_publication_id, attributes FROM public.characters
 WHERE game_system_id='e5200000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.get_character_sheet_version('e5200000-0000-4000-8000-000000000001','e5300000-0000-4000-8000-000000000002')#>>'{definition,steps,0,components,0,label}'='Power','new character links to the published rename');
SELECT pg_temp.require(public.manage_character_sheet('restore','e5200000-0000-4000-8000-000000000001',(SELECT (value->>'published_id')::uuid FROM p3_sheet),'{"expected_revision":4}')#>>'{data,definition,steps,0,components,0,label}'='Strength','restore publishes the initial definition');
SELECT pg_temp.require(public.manage_character_sheet('versions','e5200000-0000-4000-8000-000000000001',NULL,'{}')#>'{data,versions,0}' @> '{"active":true,"revision":3}','restore creates a new active publication');
SELECT set_config('request.jwt.claim.sub','e5100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_character_sheet('draft','e5200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','player cannot edit');
RESET ROLE;
SELECT pg_temp.require(count(*)=2 AND bool_and(c.sheet_publication_id=b.sheet_publication_id AND c.attributes=b.attributes),'restore preserves both character bindings and answers')
 FROM p3_bindings b JOIN public.characters c USING(id);
ROLLBACK;SELECT 'SHEET_VERSIONS_PASSED_ROLLED_BACK' verification;
