BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');


INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','p4-mod@test.invalid','{}'),('f4100000-0000-4000-8000-000000000004','p4-admin@test.invalid','{}'),('f4100000-0000-4000-8000-000000000005','p4-outsider@test.invalid','{}'),('f4100000-0000-4000-8000-000000000006','p4-inactive@test.invalid','{}');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000003','f4200000-0000-4000-8000-000000000001','mod'),('f4100000-0000-4000-8000-000000000006','f4200000-0000-4000-8000-000000000001','user');
INSERT INTO private.platform_admins(user_id) VALUES('f4100000-0000-4000-8000-000000000004');UPDATE public.users SET is_active=false WHERE id='f4100000-0000-4000-8000-000000000006';
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000002','foreign-security','Foreign','f4100000-0000-4000-8000-000000000005');
INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,registration_enabled,capacity) VALUES('f4800000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','Scoped event','2050-01-01T19:00Z','2050-01-01T21:00Z',true,2),('f4800000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000002','Foreign event','2050-01-01T19:00Z','2050-01-01T21:00Z',false,NULL);
DO $$ DECLARE name TEXT;BEGIN FOREACH name IN ARRAY ARRAY['manage_system_event','manage_event_participation','manage_event_rewards','manage_system_publications','manage_community_participation','manage_system_admission'] LOOP PERFORM pg_temp.require(NOT has_function_privilege('anon','public.'||name||'(text,uuid,uuid,jsonb)','EXECUTE'),'anonymous RPC denied '||name);END LOOP;FOREACH name IN ARRAY ARRAY['system_event_series','system_event_registrations','system_event_registration_requests','system_event_reward_plans','system_event_reward_grants','system_community_posts','system_community_revisions','community_polls','community_votes','community_suggestions','community_participation_history','system_admission_requests','system_admission_history'] LOOP PERFORM pg_temp.require(NOT has_table_privilege('authenticated','private.'||name,'SELECT,INSERT,UPDATE,DELETE'),'private table inaccessible '||name);END LOOP;END $$;
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_event('start','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{"expected_revision":1}')->>'status'='forbidden','Mod cannot start event');
SELECT pg_temp.require(public.manage_event_rewards('get','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{}')->>'status'='forbidden','Mod cannot configure financial plan');
SELECT pg_temp.require(public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','Mod has no editorial powers');
SELECT pg_temp.require(public.manage_community_participation('save_poll','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','Mod cannot publish polls');
SELECT pg_temp.require(public.manage_system_admission('decide','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','Mod cannot approve entry');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_event('details','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000002','{}')->>'status'='not_found','foreign event ID cannot cross selected system');
SELECT pg_temp.require(public.manage_system_publications('list','f4200000-0000-4000-8000-000000000002',NULL,'{}')->>'status'='forbidden','member cannot read foreign community');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000005',true);
SELECT pg_temp.require(public.manage_community_participation('polls','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','outsider cannot read polls');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000006',true);
SELECT pg_temp.require(public.manage_system_event('details','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{}')->>'status'='forbidden','inactive account cannot read events');
SELECT pg_temp.require(public.manage_system_admission('list','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','inactive account cannot request entry');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000004',true);
SELECT pg_temp.require(public.manage_system_event('start','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{"expected_revision":1}')->>'status'='forbidden','global admin cannot manage without campaign role');
RESET ROLE;UPDATE public.game_system_memberships SET status='suspended' WHERE game_system_id='f4200000-0000-4000-8000-000000000001' AND user_id='f4100000-0000-4000-8000-000000000002';SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_publications('list','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','suspended member cannot read posts');
SELECT pg_temp.require(public.manage_community_participation('polls','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','suspended member cannot read polls');
RESET ROLE;ROLLBACK;SELECT 'PHASE4_SECURITY_PASSED_ROLLED_BACK' verification;
