BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000002','foreign-journal','Outro sistema','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at) VALUES('f4800000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','Evento da campanha','2050-01-01T19:00Z','2050-01-01T21:00Z'),('f4800000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000002','Evento secreto','2050-01-01T19:00Z','2050-01-01T21:00Z');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;

CREATE TEMP TABLE journal_input AS SELECT '{"kind":"journal","title":"Sessão um","body":"A campanha começou","event_id":"f4800000-0000-4000-8000-000000000001","location_id":null,"occurred_at":"2050-01-01T19:00Z","expected_revision":1}'::jsonb value;
SELECT pg_temp.require(public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value||'{"event_id":"f4800000-0000-4000-8000-000000000002"}'::jsonb FROM journal_input))->>'status'='invalid_input','foreign event reference rejected');
CREATE TEMP TABLE journal_saved AS SELECT public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM journal_input)) result;
CREATE TEMP TABLE journal_id AS SELECT(result#>>'{data,post,id}')::uuid id FROM journal_saved;
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT id FROM journal_id),'{"expected_revision":1}')->>'status'='ok','journal publishes using shared engine');
SELECT pg_temp.require(public.manage_system_publications('list','f4200000-0000-4000-8000-000000000001',NULL,'{"kind":"timeline","page":1,"page_size":20}')#>>'{data,total}'='1','timeline filters campaign narrative');
SELECT pg_temp.require(public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',(SELECT id FROM journal_id),(SELECT value||'{"body":"Correção narrativa","expected_revision":2}'::jsonb FROM journal_input))->>'status'='ok','narrative correction saves revision');
SELECT pg_temp.require(public.manage_system_publications('archive','f4200000-0000-4000-8000-000000000001',(SELECT id FROM journal_id),'{"expected_revision":3}')->>'status'='ok','archive keeps linked occurrence');
RESET ROLE;
SELECT pg_temp.require((SELECT status='scheduled' AND revision=1 FROM public.game_system_events WHERE id='f4800000-0000-4000-8000-000000000001'),'editorial actions never alter event');
SELECT pg_temp.require((SELECT count(*)=4 FROM private.system_community_revisions WHERE post_id=(SELECT id FROM journal_id)),'corrections preserve revisions');
ROLLBACK;SELECT 'COMMUNITY_JOURNAL_PASSED_ROLLED_BACK' verification;
