BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;




RESET ROLE;INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000004','p5-transfer-admin@test.invalid','{}');INSERT INTO private.platform_admins(user_id) VALUES('f4100000-0000-4000-8000-000000000004');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000004','email','admin@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.read_system_owner_transfer('f4200000-0000-4000-8000-000000000001')#>>'{data,is_owner}'='false','Admin inspects without titular power');
SELECT pg_temp.require(public.request_my_system_owner_transfer('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002')->>'status'='not_owner','Admin cannot take over');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000001','email','owner@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);
SELECT pg_temp.require(public.request_my_system_owner_transfer('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002')->>'status'='created','owner requests without changing ownership');
RESET ROLE;
SELECT set_config('test.transfer_id',(SELECT id::text FROM public.system_owner_transfer_requests LIMIT 1),true);
SELECT pg_temp.require((SELECT owner_user_id='f4100000-0000-4000-8000-000000000001' FROM public.game_systems WHERE id='f4200000-0000-4000-8000-000000000001'),'request retains owner');
SELECT set_config('request.jwt.claim.sub','',true);SELECT set_config('request.jwt.claims','{}',true);
UPDATE public.game_system_memberships SET status='suspended' WHERE user_id='f4100000-0000-4000-8000-000000000002';
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000002','email','player@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.accept_system_owner_transfer(current_setting('test.transfer_id')::uuid)->>'status'='invalid_member','sanctioned recipient cannot accept');

RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);SELECT set_config('request.jwt.claims','{}',true);
UPDATE public.game_system_memberships SET status='active' WHERE user_id='f4100000-0000-4000-8000-000000000002';
UPDATE public.users SET is_active=false WHERE id='f4100000-0000-4000-8000-000000000002';
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000001','email','owner@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.request_my_system_owner_transfer('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002')->>'status'='invalid_member','inactive recipient rejected');
RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);SELECT set_config('request.jwt.claims','{}',true);UPDATE public.users SET is_active=true WHERE id='f4100000-0000-4000-8000-000000000002';
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000002','email','player@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.accept_system_owner_transfer(current_setting('test.transfer_id')::uuid)->>'status'='accepted','eligible member accepts');
SELECT pg_temp.require(public.accept_system_owner_transfer(current_setting('test.transfer_id')::uuid)->>'status'='not_found','repeat accept cannot transfer again');
RESET ROLE;
SELECT pg_temp.require((SELECT count(*)=1 FROM public.game_system_memberships WHERE game_system_id='f4200000-0000-4000-8000-000000000001' AND role='owner'),'exactly one membership owner');
SELECT pg_temp.require((SELECT role='user' FROM public.game_system_memberships WHERE user_id='f4100000-0000-4000-8000-000000000001'),'previous owner becomes User');
SELECT 'SYSTEM_OWNER_TRANSFER_PASSED_ROLLED_BACK' AS verification;

SELECT set_config('request.jwt.claim.sub','',true);SELECT set_config('request.jwt.claims','{}',true);
UPDATE public.system_owner_transfer_requests SET status='pending' WHERE id=current_setting('test.transfer_id')::uuid;
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','f4100000-0000-4000-8000-000000000002','email','player@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.accept_system_owner_transfer(current_setting('test.transfer_id')::uuid)->>'status'='not_found','stale requested_by cannot replace current owner');
SELECT set_config('request.jwt.claims','{}',true);
SELECT pg_temp.require(public.request_my_system_owner_transfer('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001')->>'status'='email_confirmation_required','email confirmation remains mandatory');
SELECT 'SYSTEM_OWNER_TRANSFER_PASSED_ROLLED_BACK' AS verification;
ROLLBACK;
