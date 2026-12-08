BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;



RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','room-outsider@test.invalid','{}');
INSERT INTO public.friend_requests(requester_user_id,recipient_user_id,status) VALUES('f4100000-0000-4000-8000-000000000002','f4100000-0000-4000-8000-000000000003','accepted');
INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES('f4400000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','Former owner room');
INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write) VALUES('f4400000-0000-4000-8000-000000000001','user',true,true,true);
UPDATE public.game_systems SET access_mode='invite_only' WHERE id='f4200000-0000-4000-8000-000000000001';

INSERT INTO public.rpg_invitations(id,game_system_id,chat_id,inviter_user_id,invitee_user_id,status) VALUES('f4900000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','f4400000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4100000-0000-4000-8000-000000000003','pending_recipient');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.respond_rpg_invitation('f4900000-0000-4000-8000-000000000001','accept',NULL)->>'status'='conflict','pending legacy invitation without proof cannot admit outsider');
RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);DELETE FROM public.rpg_invitations WHERE id='f4900000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE proposed AS SELECT public.create_rpg_invitation('f4100000-0000-4000-8000-000000000003','f4200000-0000-4000-8000-000000000001','f4400000-0000-4000-8000-000000000001') result;
SELECT pg_temp.require((SELECT result->>'status'='pending_owner_approval' FROM proposed),'room owner does not authorize system admission');
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result->>'invitation_id')::uuid FROM proposed),'approve',NULL)->>'status'='forbidden','room owner cannot approve outsider');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result->>'invitation_id')::uuid FROM proposed),'accept',NULL)->>'status'='conflict','outsider cannot accept unapproved room invitation');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.list_my_social_invitations()::text LIKE '%pending_owner_approval%','system owner can see approval');
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result->>'invitation_id')::uuid FROM proposed),'approve',NULL)->>'status'='pending_recipient','system owner approves admission');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.respond_rpg_invitation((SELECT(result->>'invitation_id')::uuid FROM proposed),'accept',NULL)->>'status'='accepted','explicit system approval admits without extra room permissions');
ROLLBACK;
