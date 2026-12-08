BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE agenda_input AS SELECT '{"title":"Sessão de teste","description":null,"timezone":"America/Sao_Paulo","local_starts_at":"2026-12-10T19:00","local_ends_at":"2026-12-10T22:00","location_id":null,"registration_enabled":false,"capacity":null,"expected_revision":1}'::jsonb value;
SELECT pg_temp.require(public.manage_system_event('save','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value||'{"start_offset_seconds":"-10800"}'::jsonb FROM agenda_input))->>'status'='invalid_input','offset choice requires JSON integer');
CREATE TEMP TABLE agenda_event AS SELECT public.manage_system_event('save','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM agenda_input)) result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM agenda_event),'owner creates an event');
SELECT pg_temp.require((SELECT (result#>>'{data,event,starts_at}')::timestamptz='2026-12-10T22:00Z'::timestamptz FROM agenda_event),'explicit timezone resolution');
SELECT pg_temp.require(public.manage_system_event('agenda','f4200000-0000-4000-8000-000000000001',NULL,'{"from":"2026-12-01","to":"2027-01-01","timezone":"America/Sao_Paulo","page":1,"page_size":50}')->'data'->>'total'='1','bounded agenda finds event');
SELECT pg_temp.require(public.manage_system_event('start','f4200000-0000-4000-8000-000000000001',(SELECT (result#>>'{data,event,id}')::uuid FROM agenda_event),'{"expected_revision":2}')->>'status'='conflict','stale action rejected');
SELECT pg_temp.require(public.manage_system_event('finish','f4200000-0000-4000-8000-000000000001',(SELECT (result#>>'{data,event,id}')::uuid FROM agenda_event),'{"expected_revision":1}')->>'status'='conflict','cannot finish unstarted event');
SELECT pg_temp.require(public.manage_system_event('start','f4200000-0000-4000-8000-000000000001',(SELECT (result#>>'{data,event,id}')::uuid FROM agenda_event),'{"expected_revision":1}')->'data'->'event'->>'status'='in_progress','event starts exactly once');
SELECT pg_temp.require(public.manage_system_event('cancel','f4200000-0000-4000-8000-000000000001',(SELECT (result#>>'{data,event,id}')::uuid FROM agenda_event),'{"expected_revision":2}')->'data'->'event'->>'status'='cancelled','cancel preserves event history');
SELECT pg_temp.require(jsonb_array_length(public.manage_system_event('time_preview','f4200000-0000-4000-8000-000000000001',NULL,'{"timezone":"Europe/Paris","local_starts_at":"2026-03-29T02:30","local_ends_at":"2026-03-29T04:30"}')->'data'->'start_options')=0,'nonexistent local time has no candidates');
SELECT pg_temp.require(jsonb_array_length(public.manage_system_event('time_preview','f4200000-0000-4000-8000-000000000001',NULL,'{"timezone":"Europe/Paris","local_starts_at":"2026-10-25T02:30","local_ends_at":"2026-10-25T04:30"}')->'data'->'start_options')=2,'ambiguous local time has two explicit choices');

RESET ROLE;INSERT INTO public.game_system_events(game_system_id,title,starts_at,ends_at) SELECT 'f4200000-0000-4000-8000-000000000001','Agenda paginada '||n,'2026-12-15T19:00Z','2026-12-15T21:00Z' FROM generate_series(1,101)n;SET LOCAL ROLE authenticated;
CREATE TEMP TABLE all_page_counts AS SELECT public.manage_system_event('agenda','f4200000-0000-4000-8000-000000000001',NULL,'{"from":"2026-12-01","to":"2027-01-01","timezone":"UTC","status":"scheduled","page":1,"page_size":1}') result;
SELECT pg_temp.require((SELECT result#>>'{data,total}'='101' AND jsonb_array_length(result#>'{data,events}')=1 AND result#>>'{data,days,0,count}'='101' FROM all_page_counts),'daily counts include every page');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_event('save','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM agenda_input))->>'status'='forbidden','player cannot create events');
RESET ROLE;ROLLBACK;SELECT 'EVENT_AGENDA_PASSED_ROLLED_BACK' verification;
