BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE future_input AS SELECT '{"title":"Future series","description":null,"timezone":"America/New_York","local_starts_at":"2050-03-01T19:00","local_ends_at":"2050-03-01T21:00","location_id":null,"registration_enabled":false,"capacity":null,"expected_revision":1,"frequency":"weekly","count":4,"choices":{}}'::jsonb value;
CREATE TEMP TABLE future_series AS SELECT public.manage_event_participation('series_create','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM future_input)) result;
CREATE TEMP TABLE future_edit AS SELECT(value-ARRAY['frequency','count','choices'])||jsonb_build_object('title','Edited across DST','expected_revision',2,'expected_series_revision',COALESCE((SELECT(result#>>'{data,events,0,series_revision}')::bigint FROM future_series),1),'future_choices','{}'::jsonb,'start_offset_seconds',-18000,'end_offset_seconds',-18000) value FROM future_input;
SELECT pg_temp.require(public.manage_event_participation('series_future','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,events,0,id}')::uuid FROM future_series),(SELECT value FROM future_edit))->>'status'='ok','title-only batch resolves each occurrence offset across DST');
CREATE TEMP TABLE stale_series_revision AS SELECT public.manage_system_event('details','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,events,0,id}')::uuid FROM future_series),'{}') result;
SELECT public.manage_system_event('save','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,events,1,id}')::uuid FROM future_series),'{"title":"Concurrent individual edit","description":null,"timezone":"America/New_York","local_starts_at":"2050-03-08T19:00","local_ends_at":"2050-03-08T21:00","location_id":null,"registration_enabled":false,"capacity":null,"expected_revision":3}');
SELECT pg_temp.require(public.manage_event_participation('series_future','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,events,0,id}')::uuid FROM future_series),(SELECT value||jsonb_build_object('expected_revision',3,'expected_series_revision',(SELECT result#>'{data,event,series_revision}' FROM stale_series_revision)) FROM future_edit))->>'status'='conflict','sibling edit advances series revision and rejects stale batch');
DO $$ DECLARE saved JSONB;input JSONB;preview JSONB;occ JSONB;choices JSONB:='{}';BEGIN
 saved:=public.manage_event_participation('series_create','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value||'{"frequency":"daily","count":8,"local_starts_at":"2050-11-01T19:00","local_ends_at":"2050-11-01T21:00"}'::jsonb FROM future_input));
 PERFORM pg_temp.require(saved->>'status'='ok','autumn series created');
 input:=(SELECT value-ARRAY['frequency','count','choices'] FROM future_input)||jsonb_build_object('expected_revision',2,'expected_series_revision',saved#>'{data,events,0,series_revision}','local_starts_at','2050-11-01T01:30','local_ends_at','2050-11-01T02:30','future_choices','{}'::jsonb);
 preview:=public.manage_event_participation('series_future_preview','f4200000-0000-4000-8000-000000000001',(saved#>>'{data,events,0,id}')::uuid,input);
 PERFORM pg_temp.require(preview->>'status'='ok' AND preview#>>'{data,ready}'='false','repeated future wall time requires explicit per-occurrence choice');
 FOR occ IN SELECT value FROM jsonb_array_elements(preview#>'{data,occurrences}') LOOP
  IF jsonb_array_length(occ->'start_options')>1 THEN choices:=choices||jsonb_build_object(occ->>'ordinal',jsonb_build_object('start_offset_seconds',occ#>'{start_options,1,offset_seconds}'));END IF;
 END LOOP;
 input:=input||jsonb_build_object('future_choices',choices);
 PERFORM pg_temp.require(public.manage_event_participation('series_future_preview','f4200000-0000-4000-8000-000000000001',(saved#>>'{data,events,0,id}')::uuid,input)#>>'{data,ready}'='true','per-occurrence choices resolve preview');
 PERFORM pg_temp.require(public.manage_event_participation('series_future','f4200000-0000-4000-8000-000000000001',(saved#>>'{data,events,0,id}')::uuid,input)->>'status'='ok','resolved repeated times save atomically');
END $$;
RESET ROLE;ROLLBACK;SELECT 'FUTURE_SERIES_REVIEW_PASSED_ROLLED_BACK' verification;