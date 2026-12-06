BEGIN;
-- Every failed check raises; the runner must never hide an earlier failing TAP row.
CREATE FUNCTION pg_temp.require(p_value BOOLEAN, p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN IF p_value IS NOT TRUE THEN RAISE EXCEPTION 'Unified lobby: %', p_label; END IF; END; $$;
SELECT pg_temp.require(NOT has_function_privilege('anon', 'public.system_lobby(text,uuid,uuid,uuid,jsonb)', 'EXECUTE'), 'anonymous RPC access denied');
SELECT pg_temp.require(NOT has_table_privilege('authenticated', 'private.lobby_room_settings', 'UPDATE'), 'metadata cannot bypass RPC');
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('dc100000-0000-4000-8000-000000000001','unified-owner@test.invalid','{}'),
 ('dc100000-0000-4000-8000-000000000002','unified-player@test.invalid','{}'),
 ('dc100000-0000-4000-8000-000000000003','unified-outsider@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
 ('dc200000-0000-4000-8000-000000000001','unified-text-test','Text world','dc100000-0000-4000-8000-000000000001',ARRAY['text']),
 ('dc200000-0000-4000-8000-000000000002','unified-hybrid-test','Hybrid world','dc100000-0000-4000-8000-000000000001',ARRAY['text','voice']);
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
 ('dc100000-0000-4000-8000-000000000001','dc200000-0000-4000-8000-000000000001','owner'),
 ('dc100000-0000-4000-8000-000000000001','dc200000-0000-4000-8000-000000000002','owner'),
 ('dc100000-0000-4000-8000-000000000002','dc200000-0000-4000-8000-000000000001','user')
 ON CONFLICT(user_id,game_system_id) DO UPDATE SET role=excluded.role;
INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES
 ('dc300000-0000-4000-8000-000000000001','dc100000-0000-4000-8000-000000000001','dc200000-0000-4000-8000-000000000001','Owner','active'),
 ('dc300000-0000-4000-8000-000000000002','dc100000-0000-4000-8000-000000000002','dc200000-0000-4000-8000-000000000001','Player','active'),
 ('dc300000-0000-4000-8000-000000000003','dc100000-0000-4000-8000-000000000001','dc200000-0000-4000-8000-000000000002','Hybrid owner','active');
CREATE TEMP TABLE unified_test_rooms(label TEXT PRIMARY KEY, id UUID);
GRANT ALL ON unified_test_rooms TO authenticated;
SELECT set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
SELECT set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000001')->>'status'='ok', 'text-only system has a lobby');
SELECT pg_temp.require(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000002')->>'status'='invalid_character', 'another user character denied');
INSERT INTO unified_test_rooms SELECT 'private',(public.system_lobby('create','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000001',NULL,
 '{"name":"Private table","description":"","kind":"table","featured":false,"max_players":4,"open_to_members":false}')->'room'->'chat'->>'id')::uuid;
INSERT INTO unified_test_rooms SELECT 'open',(public.system_lobby('create','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000001',NULL,
 '{"name":"Locality","description":"Village","kind":"locality","featured":true,"max_players":null,"open_to_members":true}')->'room'->'chat'->>'id')::uuid;
SELECT pg_temp.require((SELECT bool_and(id IS NOT NULL) FROM unified_test_rooms), 'owner creates real rooms');
SELECT pg_temp.require(public.system_lobby('configure','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000001',(SELECT id FROM unified_test_rooms WHERE label='open'),'{"kind":"arena","featured":false}')->'room'->>'kind'='arena', 'owner classifies arena explicitly');
SELECT pg_temp.require(public.system_lobby('create','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000001',NULL,'{"name":"Bad","kind":"mission","featured":false}')->>'status'='invalid_input', 'database rejects invalid room kind');
SELECT pg_temp.require(public.system_lobby('send','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000001',NULL,'{"content":"Hello text world"}')->>'status'='ok', 'general chat supports text-only systems');
SELECT pg_temp.require(public.system_lobby('configure','dc200000-0000-4000-8000-000000000002','dc300000-0000-4000-8000-000000000003',(SELECT id FROM unified_test_rooms WHERE label='private'),'{"kind":"table","featured":false}')->>'status'='not_found', 'room IDs cannot cross systems');
SELECT set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(jsonb_array_length(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000002')->'rooms')=1, 'player sees open room but not private table');
SELECT pg_temp.require(public.system_lobby('configure','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000002',(SELECT id FROM unified_test_rooms WHERE label='open'),'{"kind":"table","featured":false}')->>'status'='forbidden', 'player cannot reclassify a room');
SELECT pg_temp.require(public.system_lobby('send','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000002',NULL,'{"content":"Hello from player"}')->>'status'='ok', 'general chat needs no individual room seat');
SELECT pg_temp.require((SELECT count(*) FROM public.chat_members WHERE character_id='dc300000-0000-4000-8000-000000000002')=0, 'general chat consumes no seats');
SELECT set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001','dc300000-0000-4000-8000-000000000002')->>'status'='forbidden', 'outsider denied');
RESET ROLE;
ROLLBACK;
SELECT 'Unified lobby assertions passed; fixtures rolled back' AS verification;
