BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;



RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);UPDATE public.game_systems SET owner_user_id=NULL WHERE id='f4200000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000001','email','owner@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.request_my_system_owner_transfer('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002')->>'status'='not_owner','orphan system cannot be claimed');

RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);SELECT set_config('request.jwt.claims','{}',true);
INSERT INTO public.system_owner_transfer_requests(id,game_system_id,requested_by,target_user_id) VALUES('f4800000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000001','email','owner@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.cancel_system_owner_transfer('f4800000-0000-4000-8000-000000000001')->>'status'='not_found','ownerless cancel cannot assume titular power');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000002','email','target@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);
SELECT pg_temp.require(public.accept_system_owner_transfer('f4800000-0000-4000-8000-000000000001')->>'status'='not_found','ownerless acceptance cannot assume ownership');
ROLLBACK;
