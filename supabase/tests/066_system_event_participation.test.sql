BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;

CREATE TEMP TABLE series_input AS SELECT '{"title":"Série mensal","description":null,"timezone":"UTC","local_starts_at":"2050-01-31T19:00","local_ends_at":"2050-01-31T21:00","location_id":null,"registration_enabled":true,"capacity":1,"expected_revision":1,"frequency":"monthly","count":4,"choices":{}}'::jsonb value;
CREATE TEMP TABLE series_preview AS SELECT public.manage_event_participation('series_preview','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM series_input)) result;
SELECT pg_temp.require((SELECT result->>'status'='ok' AND jsonb_array_length(result#>'{data,occurrences}')=2 FROM series_preview),'monthly skips nonexistent dates');
SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM public.game_system_events WHERE game_system_id='f4200000-0000-4000-8000-000000000001'),'preview never persists');
CREATE TEMP TABLE series_saved AS SELECT public.manage_event_participation('series_create','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM series_input)) result;
SELECT pg_temp.require((SELECT result->>'status'='ok' AND jsonb_array_length(result#>'{data,events}')=2 FROM series_saved),'finite series created');
CREATE TEMP TABLE occurrence AS SELECT (result#>>'{data,events,0,id}')::uuid id FROM series_saved;
SELECT pg_temp.require(public.manage_event_participation('series_preview','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value||'{"count":53}'::jsonb FROM series_input))->>'status'='invalid_input','count capped at 52');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
CREATE TEMP TABLE registration AS SELECT public.manage_event_participation('register','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"character_id":"f4300000-0000-4000-8000-000000000001","idempotency_key":"f4400000-0000-4000-8000-000000000001"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM registration),'active owned character registers');
SELECT pg_temp.require(public.manage_event_participation('register','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"character_id":"f4300000-0000-4000-8000-000000000001","idempotency_key":"f4400000-0000-4000-8000-000000000001"}')->>'status'='ok','retry is idempotent');
SELECT pg_temp.require(public.manage_event_participation('attendance','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"user_id":"f4100000-0000-4000-8000-000000000002","expected_revision":1,"attendance":"present"}')->>'status'='forbidden','member cannot validate attendance');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_event('save','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"title":"zero","description":null,"timezone":"UTC","local_starts_at":"2050-01-31T19:00","local_ends_at":"2050-01-31T21:00","location_id":null,"registration_enabled":false,"capacity":null,"expected_revision":2}')->>'status'='conflict','cannot disable capacity with registration');
SELECT pg_temp.require(public.manage_system_event('start','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"expected_revision":2}')->>'status'='ok','start registered occurrence');
SELECT pg_temp.require(public.manage_event_participation('attendance','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"user_id":"f4100000-0000-4000-8000-000000000002","expected_revision":1,"attendance":"present"}')->>'status'='ok','owner validates actual attendance');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_event_participation('cancel_registration','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{"expected_revision":2}')->>'status'='conflict','late cancellation rejected');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_event_participation('series_future','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,events,1,id}')::uuid FROM series_saved),'{"title":"Série revisada","description":null,"timezone":"UTC","local_starts_at":"2050-01-31T20:00","local_ends_at":"2050-01-31T22:00","location_id":null,"registration_enabled":true,"capacity":1,"expected_revision":2,"future_choices":{}}'::jsonb||jsonb_build_object('expected_series_revision',public.manage_system_event('details','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,events,1,id}')::uuid FROM series_saved),'{}')#>'{data,event,series_revision}'))->>'status'='ok','future edit updates stable occurrence');
SELECT pg_temp.require((SELECT e.title='Série revisada' AND e.status='scheduled' FROM public.game_system_events e WHERE e.id=(SELECT(result#>>'{data,events,1,id}')::uuid FROM series_saved)),'future ID preserved');
SELECT pg_temp.require((SELECT e.title='Série mensal' AND e.status='in_progress' FROM public.game_system_events e WHERE e.id=(SELECT id FROM occurrence)),'started occurrence preserved');
SELECT pg_temp.require(jsonb_array_length(public.manage_system_event('history','f4200000-0000-4000-8000-000000000001',(SELECT id FROM occurrence),'{}')#>'{data,history}')>=3,'participation history preserved');
RESET ROLE;ROLLBACK;SELECT 'EVENT_PARTICIPATION_PASSED_ROLLED_BACK' verification;
