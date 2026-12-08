BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
RESET ROLE;INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES('f4400000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001','Sala de teste');INSERT INTO private.lobby_room_settings(chat_id,is_visible) VALUES('f4400000-0000-4000-8000-000000000001',false);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE review_event AS SELECT public.manage_system_event('save_legacy','f4200000-0000-4000-8000-000000000001',NULL,'{"title":"Revisão","description":null,"starts_at":"2050-03-01T19:00:30.123Z","ends_at":"2050-03-01T21:00:45.456Z","location_id":"f4400000-0000-4000-8000-000000000001"}') result;
SELECT pg_temp.require(public.manage_system_event('details','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,event,id}')::uuid FROM review_event),'{}')#>>'{data,event,location_name}'='Sala de teste','owner sees actual locality name');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_event('details','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,event,id}')::uuid FROM review_event),'{}')#>'{data,event,location_id}'='null'::jsonb,'hidden locality identity omitted for member');
SELECT pg_temp.require(NOT has_column_privilege('authenticated','public.game_system_events','location_id','SELECT'),'direct table cannot disclose hidden link');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
CREATE TEMP TABLE linked_post AS SELECT public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,'{"kind":"mural","title":"Hidden room","body":"Body","event_id":null,"location_id":"f4400000-0000-4000-8000-000000000001","occurred_at":null,"expected_revision":1}') result;
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM linked_post),'{"expected_revision":1}')->>'status'='ok','publish active hidden room as owner');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_publications('detail','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM linked_post),'{}')#>'{data,post,published,location_id}'='null'::jsonb,'community member cannot see hidden room identity');
SELECT pg_temp.require(public.manage_system_publications('history','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM linked_post),'{}')#>'{data,history,0,snapshot,published,location_id}'='null'::jsonb,'public history rechecks current visibility');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
RESET ROLE;UPDATE private.lobby_room_settings SET is_archived=true WHERE chat_id='f4400000-0000-4000-8000-000000000001';SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM linked_post),'{"expected_revision":2}')->>'status'='conflict','publish revalidates archived room');
RESET ROLE;ROLLBACK;SELECT 'COMMUNITY_LOCALITY_REVIEW_PASSED_ROLLED_BACK' verification;
