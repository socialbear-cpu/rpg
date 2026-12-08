BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;

CREATE TEMP TABLE poll_input AS SELECT '{"title":"Próxima sessão","description":null,"options":["Sábado","Domingo"],"expected_revision":1}'::jsonb value;
CREATE TEMP TABLE poll_saved AS SELECT public.manage_community_participation('save_poll','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM poll_input)) result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM poll_saved),'create poll draft');
CREATE TEMP TABLE poll_id AS SELECT(result#>>'{data,poll,id}')::uuid id FROM poll_saved;
SELECT pg_temp.require(public.manage_community_participation('open_poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"expected_revision":1}')->>'status'='ok','open poll');
SELECT pg_temp.require(public.manage_community_participation('save_poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),(SELECT value||'{"expected_revision":2}'::jsonb FROM poll_input))->>'status'='conflict','options frozen after open');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
CREATE TEMP TABLE vote_response AS SELECT public.manage_community_participation('vote','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"option":0,"expected_revision":2,"expected_vote_revision":0,"idempotency_key":"f4400000-0000-4000-8000-000000000001"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' AND result#>'{data,poll,total_votes}'='null'::jsonb FROM vote_response),'open vote hides aggregate');
SELECT pg_temp.require(public.manage_community_participation('vote','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"option":1,"expected_revision":2,"expected_vote_revision":1,"idempotency_key":"f4400000-0000-4000-8000-000000000002"}')->>'status'='ok','choice can change while open');
SELECT pg_temp.require(public.manage_community_participation('vote','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"option":0,"expected_revision":2,"expected_vote_revision":1,"idempotency_key":"f4400000-0000-4000-8000-000000000003"}')->>'status'='conflict','stale own vote conflicts');
CREATE TEMP TABLE suggestion AS SELECT public.manage_community_participation('save_suggestion','f4200000-0000-4000-8000-000000000001',NULL,'{"title":"Ideia","body":"Uma missão","expected_revision":1,"idempotency_key":"f4400000-0000-4000-8000-000000000004"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM suggestion),'member submits own suggestion');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_community_participation('close_poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"expected_revision":2}')->>'status'='ok','owner closes poll');
SELECT pg_temp.require(public.manage_community_participation('respond_suggestion','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,suggestion,id}')::uuid FROM suggestion),'{"expected_revision":1,"status":"accepted","response":"Vamos usar"}')->>'status'='ok','owner responds to suggestion');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_community_participation('poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{}')#>>'{data,poll,total_votes}'='1','closed aggregate counts one vote');
SELECT pg_temp.require(public.manage_community_participation('poll','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{}')#>>'{data,poll,options,1,count}'='1','latest choice counted');
SELECT pg_temp.require(public.manage_community_participation('vote','f4200000-0000-4000-8000-000000000001',(SELECT id FROM poll_id),'{"option":0,"expected_revision":3,"expected_vote_revision":2,"idempotency_key":"f4400000-0000-4000-8000-000000000005"}')->>'status'='conflict','closed vote cannot change');
RESET ROLE;
SELECT pg_temp.require(NOT has_table_privilege('authenticated','private.community_votes','SELECT'),'voter identities denied by table grants');
SELECT pg_temp.require((SELECT count(*)=1 FROM private.community_votes WHERE poll_id=(SELECT id FROM poll_id)),'one choice per user and poll');
ROLLBACK;SELECT 'COMMUNITY_PARTICIPATION_PASSED_ROLLED_BACK' verification;
