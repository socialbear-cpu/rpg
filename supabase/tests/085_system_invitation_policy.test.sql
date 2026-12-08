BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;


RESET ROLE;INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','p5-invite@test.invalid','{}');INSERT INTO public.friend_requests(requester_user_id,recipient_user_id,status) VALUES('f4100000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000003','accepted');SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"invite_only","expected_revision":1,"confirm_cancel_pending":false}')->>'status'='ok','invite only mode');
CREATE TEMP TABLE invitation_one AS SELECT public.manage_system_settings('invite','f4200000-0000-4000-8000-000000000001',NULL,'{"user_id":"f4100000-0000-4000-8000-000000000003"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' AND result#>>'{data,invitation,status}'='pending_recipient' AND(result#>>'{data,invitation,expires_at}')::timestamptz BETWEEN now()+interval '6 days' AND now()+interval '8 days' FROM invitation_one),'nominal invitation has default finite expiry');
SELECT pg_temp.require(public.manage_system_settings('revoke_invite','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,invitation,id}')::uuid FROM invitation_one),jsonb_build_object('expected_revision',(SELECT result#>'{data,invitation,revision}' FROM invitation_one)))->>'status'='ok','owner revokes');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result#>>'{data,invitation,id}')::uuid FROM invitation_one),'accept',NULL)->>'status'='conflict','revoked invitation cannot admit');
SELECT pg_temp.require((SELECT count(*) FROM public.game_systems WHERE id='f4200000-0000-4000-8000-000000000001')=0,'outsider cannot discover revoked invite only system');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
CREATE TEMP TABLE invitation_two AS SELECT public.manage_system_settings('invite','f4200000-0000-4000-8000-000000000001',NULL,'{"user_id":"f4100000-0000-4000-8000-000000000003"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM invitation_two),'resend creates fresh invitation');
RESET ROLE;UPDATE public.rpg_invitations SET expires_at=clock_timestamp()-interval '1 second' WHERE id=(SELECT(result#>>'{data,invitation,id}')::uuid FROM invitation_two);SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result#>>'{data,invitation,id}')::uuid FROM invitation_two),'accept',NULL)->>'status'='conflict','expired invitation cannot admit');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
CREATE TEMP TABLE invitation_three AS SELECT public.manage_system_settings('invite','f4200000-0000-4000-8000-000000000001',NULL,'{"user_id":"f4100000-0000-4000-8000-000000000003"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM invitation_three),'expired invitation frees unique slot');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require((SELECT count(*) FROM public.game_systems WHERE id='f4200000-0000-4000-8000-000000000001')=1,'nominal recipient may discover metadata');
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result#>>'{data,invitation,id}')::uuid FROM invitation_three),'accept',NULL)->>'status'='accepted','valid invitation admits');
SELECT pg_temp.require((SELECT role='user' AND status='active' FROM public.game_system_memberships WHERE user_id='f4100000-0000-4000-8000-000000000003' AND game_system_id='f4200000-0000-4000-8000-000000000001'),'only User membership created');
DO $$ BEGIN BEGIN PERFORM private.admit_system_user('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000003');RAISE EXCEPTION 'Private admission callable';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000004','p5-admin@test.invalid','{}'),('f4100000-0000-4000-8000-000000000005','p5-adminfriend@test.invalid','{}');INSERT INTO private.platform_admins(user_id) VALUES('f4100000-0000-4000-8000-000000000004');INSERT INTO public.friend_requests(requester_user_id,recipient_user_id,status) VALUES('f4100000-0000-4000-8000-000000000004','f4100000-0000-4000-8000-000000000005','accepted');SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000004',true);
SELECT pg_temp.require(public.manage_system_settings('invite','f4200000-0000-4000-8000-000000000001',NULL,'{"user_id":"f4100000-0000-4000-8000-000000000005","valid_for_hours":1}')#>>'{data,invitation,status}'='pending_recipient','Admin explicitly approves nominal invitation and one hour validity');
RESET ROLE;SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM private.system_entry_grants),'temporary private entry grant removed');ROLLBACK;SELECT 'SYSTEM_INVITATION_POLICY_PASSED_ROLLED_BACK' verification;
