BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;


CREATE TEMP TABLE poll_saved AS SELECT public.manage_community_participation('save_poll','f4200000-0000-4000-8000-000000000001',NULL,'{"title":"Editorial","options":["A","B"],"expected_revision":1}') result;
CREATE TEMP TABLE poll_id AS SELECT(result#>>'{data,poll,id}')::uuid id FROM poll_saved;
SELECT pg_temp.require(public.manage_community_participation('open_poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"expected_revision":1}')->>'status'='ok','open');
SELECT pg_temp.require(public.manage_community_participation('vote','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"option":0,"expected_revision":2,"expected_vote_revision":0,"idempotency_key":"f4400000-0000-4000-8000-000000000001"}')->>'status'='ok','owner votes');
CREATE TEMP TABLE closed AS SELECT public.manage_community_participation('close_poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"expected_revision":2}') result;
SELECT pg_temp.require((SELECT result#>>'{data,poll,own_choice}'='0' AND result#>>'{data,poll,total_votes}'='1' FROM closed),'response preserves personal choice and aggregate');
RESET ROLE;
SELECT pg_temp.require((SELECT NOT snapshot ?| ARRAY['own_choice','own_vote_revision'] AND snapshot->>'state'='closed' AND snapshot->>'total_votes'='1' AND snapshot#>>'{options,0,count}'='1' FROM private.community_participation_history WHERE resource_id=(SELECT id FROM poll_id) AND action='close_poll'),'editorial snapshot omits individual vote');
SELECT pg_temp.require((SELECT bool_and(NOT snapshot ?| ARRAY['own_choice','own_vote_revision']) FROM private.community_participation_history WHERE resource_id=(SELECT id FROM poll_id)),'all editorial snapshots omit vote fields');
ROLLBACK;
