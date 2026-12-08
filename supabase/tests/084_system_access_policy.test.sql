BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;

CREATE TEMP TABLE access_before AS SELECT public.manage_system_settings('access_read','f4200000-0000-4000-8000-000000000001',NULL,'{}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' AND result#>>'{data,access_mode}'='public' AND result#>>'{data,revision}'='1' FROM access_before),'initial legacy public policy');
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"approval","expected_revision":1,"confirm_cancel_pending":false}')->>'status'='ok','owner changes to approval');
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"public","expected_revision":1,"confirm_cancel_pending":false}')->>'status'='conflict','stale revision rejected');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.join_game_system_with_password('f4200000-0000-4000-8000-000000000001',NULL)->>'status'='ok','existing member retained');
RESET ROLE;INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','p5-outside@test.invalid','{}');SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.join_game_system_with_password('f4200000-0000-4000-8000-000000000001',NULL)->>'status'='approval_required','outsider needs approval');
DO $$ BEGIN BEGIN INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000003','f4100000-0000-4000-8000-000000000003','f4200000-0000-4000-8000-000000000001','Bypass');RAISE EXCEPTION 'Character insertion bypassed policy';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
CREATE TEMP TABLE admission_result AS SELECT public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,'{"message":"Join","idempotency_key":"f4600000-0000-4000-8000-000000000001"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM admission_result),'approval mode accepts request');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"public","expected_revision":2,"confirm_cancel_pending":false}')->>'status'='conflict','mode change requires pending cancellation confirmation');
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"public","expected_revision":2,"confirm_cancel_pending":true}')->>'status'='ok','confirmed mode change');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.manage_system_admission('list','f4200000-0000-4000-8000-000000000001',NULL,'{}')#>>'{data,requests,0,status}'='cancelled','pending cancelled without admission');
SELECT pg_temp.require(public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,'{"message":"Join","idempotency_key":"f4600000-0000-4000-8000-000000000002"}')->>'status'='conflict','no new requests outside approval');
RESET ROLE;ROLLBACK;SELECT 'SYSTEM_ACCESS_POLICY_PASSED_ROLLED_BACK' verification;
