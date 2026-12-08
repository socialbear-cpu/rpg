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
SELECT pg_temp.require(public.manage_character_sheet('publish','e5200000-0000-4000-8000-000000000001',NULL,'{"expected_revision":2}')->>'status'='ok','publish label rename');
SELECT pg_temp.require(public.get_character_sheet_version('e5200000-0000-4000-8000-000000000001','e5300000-0000-4000-8000-000000000001')->'definition'->'steps'->0->'components'->0->>'label'='Strength','bound character keeps initial version');
SELECT pg_temp.require(public.manage_character_sheet('save_draft','e5200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('expected_revision',3,'definition',(SELECT jsonb_set(value->'definition','{steps,0,components}','[]') FROM p3_sheet)))->>'status'='ok','save incompatible draft without touching publication');
SELECT pg_temp.require(public.manage_character_sheet('publish','e5200000-0000-4000-8000-000000000001',NULL,'{"expected_revision":4}')->>'status'='incompatible','used field removal blocked');
SELECT set_config('request.jwt.claim.sub','e5100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_character_sheet('draft','e5200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','player cannot edit');
RESET ROLE;ROLLBACK;SELECT 'SHEET_VERSIONS_PASSED_ROLLED_BACK' verification;
