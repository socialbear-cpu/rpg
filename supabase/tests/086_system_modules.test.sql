BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;


CREATE TEMP TABLE module_before AS SELECT public.manage_system_modules('read','f4200000-0000-4000-8000-000000000001','{}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' AND result#>>'{data,modules,inventory}'='true' AND result#>>'{data,revision}'='1' FROM module_before),'defaults preserve enabled modules');
CREATE TEMP TABLE module_change AS SELECT(result#>'{data,modules}')||'{"inventory":false}'::jsonb modules FROM module_before;
SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',(SELECT jsonb_build_object('modules',modules,'expected_revision',1) FROM module_change))->>'status'='conflict','cannot disable inventory under store and trading');
UPDATE module_change SET modules=modules||'{"store":false,"trading":false,"daily_rewards":false,"events":false}'::jsonb;
SELECT pg_temp.require(public.manage_system_modules('preview','f4200000-0000-4000-8000-000000000001',(SELECT jsonb_build_object('modules',modules,'expected_revision',1) FROM module_change))#>>'{data,blocked}'='false','explicit valid set preview');
SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',(SELECT jsonb_build_object('modules',modules,'expected_revision',1) FROM module_change))->>'status'='ok','explicit valid set saves');
SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',(SELECT jsonb_build_object('modules',modules,'expected_revision',1) FROM module_change))->>'status'='conflict','stale module revision rejected');
SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',(SELECT jsonb_build_object('modules',modules||'{"localities":false}'::jsonb,'expected_revision',2) FROM module_change))->>'status'='invalid_input','essential localities cannot be disabled');
SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',(SELECT jsonb_build_object('modules',result#>'{data,modules}','expected_revision',2) FROM module_before))->>'status'='ok','reactivation succeeds');
RESET ROLE;SELECT pg_temp.require((SELECT count(*) FROM public.characters WHERE game_system_id='f4200000-0000-4000-8000-000000000001')=1,'character retained');SELECT pg_temp.require((SELECT balance FROM public.character_wallets WHERE character_id='f4300000-0000-4000-8000-000000000001')=0,'balance unchanged');ROLLBACK;SELECT 'SYSTEM_MODULES_PASSED_ROLLED_BACK' verification;
