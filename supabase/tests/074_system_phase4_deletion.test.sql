BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
RESET ROLE;INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES('f4400000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001','Sala de teste');INSERT INTO private.lobby_room_settings(chat_id,is_visible) VALUES('f4400000-0000-4000-8000-000000000001',false);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE review_event AS SELECT public.manage_system_event('save_legacy','f4200000-0000-4000-8000-000000000001',NULL,'{"title":"Revisão","description":null,"starts_at":"2050-03-01T19:00:30.123Z","ends_at":"2050-03-01T21:00:45.456Z","location_id":"f4400000-0000-4000-8000-000000000001"}') result;
SELECT pg_temp.require(public.manage_event_rewards('save','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,event,id}')::uuid FROM review_event),'{"expected_revision":1,"item_id":null,"quantity":0,"currency_amount":1,"xp_source_id":null}')->>'status'='ok','save linked plan');
SELECT public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('kind','journal','title','Vínculo','body','Registro','event_id',(SELECT result#>>'{data,event,id}' FROM review_event),'location_id','f4400000-0000-4000-8000-000000000001','occurred_at',NULL,'expected_revision',1));
SELECT set_config('request.jwt.claims',jsonb_build_object('role','authenticated','aal','aal2','email','owner@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',floor(extract(epoch FROM now())))))::text,true);
SELECT pg_temp.require(public.manage_game_system_lifecycle('f4200000-0000-4000-8000-000000000001','delete')->>'status'='deleted','system deletion clears new dependencies in order');
RESET ROLE;ROLLBACK;SELECT 'SYSTEM_DELETION_REVIEW_PASSED_ROLLED_BACK' verification;
