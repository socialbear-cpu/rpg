BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;



RESET ROLE;INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','audit-invite@test.invalid','{}');INSERT INTO public.friend_requests(requester_user_id,recipient_user_id,status) VALUES('f4100000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000003','accepted');SET LOCAL ROLE authenticated;
SELECT public.manage_system_settings('invite','f4200000-0000-4000-8000-000000000001',NULL,'{"user_id":"f4100000-0000-4000-8000-000000000003","valid_for_hours":48}');
RESET ROLE;
SELECT pg_temp.require((SELECT changes#>>'{after,invitee_user_id}'='f4100000-0000-4000-8000-000000000003' AND changes#>>'{after,status}'='pending_recipient' FROM private.system_administration_events WHERE action='invite' ORDER BY id DESC LIMIT 1),'consolidated creation keeps recipient and state');
SELECT set_config('request.jwt.claim.sub','',true);INSERT INTO public.rpg_invitations(inviter_user_id,invitee_user_id,game_system_id,status) VALUES('f4100000-0000-4000-8000-000000000002','f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','pending_owner_approval');SELECT set_config('test.approval_id',(SELECT id::text FROM public.rpg_invitations WHERE invitee_user_id='f4100000-0000-4000-8000-000000000001'),true);
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
SELECT public.respond_rpg_invitation(current_setting('test.approval_id')::uuid,'approve',NULL);
RESET ROLE;SELECT pg_temp.require(EXISTS(SELECT 1 FROM private.system_administration_events WHERE action='approve_invite' AND resource_id=current_setting('test.approval_id')::uuid),'approval is not cancellation');
ROLLBACK;
