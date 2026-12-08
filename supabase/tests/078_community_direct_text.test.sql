BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_community_participation('save_suggestion','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('title',chr(9)||chr(10),'body','Valid','expected_revision',1,'idempotency_key',gen_random_uuid()))->>'status'='invalid_input','whitespace-only title rejected by direct RPC');
SELECT pg_temp.require(public.manage_community_participation('save_suggestion','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('title',repeat(chr(128578),61),'body','Valid','expected_revision',1,'idempotency_key',gen_random_uuid()))->>'status'='invalid_input','UTF16 title bound aligns with HTTP');
RESET ROLE;ROLLBACK;SELECT 'DIRECT_TEXT_VALIDATION_PASSED_ROLLED_BACK' verification;
