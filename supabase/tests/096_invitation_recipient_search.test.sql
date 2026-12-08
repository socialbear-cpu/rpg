BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;




RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','p5-followup@test.invalid','{}');
UPDATE public.user_profiles SET display_name='Ana Sol',username='ana_sol_test' WHERE user_id='f4100000-0000-4000-8000-000000000003';
INSERT INTO public.friend_requests(requester_user_id,recipient_user_id,status) VALUES('f4100000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000003','accepted');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE first_invite AS SELECT public.manage_system_settings('invite','f4200000-0000-4000-8000-000000000001',NULL,'{"user_id":"f4100000-0000-4000-8000-000000000003"}') result;

SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":"ANA"}')#>>'{data,total}'='1','case insensitive recipient search');
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":"sol_test"}')#>>'{data,total}'='1','search includes username');
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":"%"}')#>>'{data,total}'='0','wildcard is literal');
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":{}}')->>'status'='invalid_input','rejects nontext search');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":"Ana"}')->>'status'='forbidden','member cannot search administration recipients');
ROLLBACK;
