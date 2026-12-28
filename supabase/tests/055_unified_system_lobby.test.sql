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
SELECT pg_temp.require(public.manage_chat_commands(id,'{"action":"save","name":"/x1","response":"Desafio {alvo}!"}')->>'status'='ok','owner creates chat command') FROM unified_test_rooms WHERE label='open';
SELECT pg_temp.require(public.manage_chat_commands(id,'{"action":"list"}')->'commands'='[]'::jsonb,'legacy table is an independent chat') FROM unified_test_rooms WHERE label='private';
SELECT set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_chat_commands(id,'{"action":"remove","name":"/x1"}')->>'status'='forbidden','player cannot remove commands') FROM unified_test_rooms WHERE label='open';
SELECT pg_temp.require(public.room_operation('join',id,'dc300000-0000-4000-8000-000000000002')->>'status'='ok','player joins chat') FROM unified_test_rooms WHERE label='open';
SELECT pg_temp.require(public.room_operation('send',id,'dc300000-0000-4000-8000-000000000002','{"content":"/x1 Goblin"}')->'message'->>'content'='/x1 · Desafio Goblin!','room expands target') FROM unified_test_rooms WHERE label='open';
SELECT pg_temp.require(public.room_operation('send',id,'dc300000-0000-4000-8000-000000000002','{"content":"/outro"}')->'message'->>'content'='/outro','unknown commands preserved') FROM unified_test_rooms WHERE label='open';
SELECT public.room_operation('leave',id,'dc300000-0000-4000-8000-000000000002') FROM unified_test_rooms WHERE label='open';
SELECT set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_chat_commands(id,'{"action":"remove","name":"/x1"}')->'commands'='[]'::jsonb,'owner removes command') FROM unified_test_rooms WHERE label='open';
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
-- Third player and an alternate character on the challenger's account.
RESET ROLE;
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ('dc100000-0000-4000-8000-000000000004','duel@test.invalid','{}');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role)
 VALUES('dc100000-0000-4000-8000-000000000004','dc200000-0000-4000-8000-000000000001','user');
INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES
 ('dc300000-0000-4000-8000-000000000004','dc100000-0000-4000-8000-000000000004','dc200000-0000-4000-8000-000000000001','Luna Azul','active'),
 ('dc300000-0000-4000-8000-000000000005','dc100000-0000-4000-8000-000000000002','dc200000-0000-4000-8000-000000000001','Alt','active');
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
 source_id uuid := (SELECT id FROM unified_test_rooms WHERE label='open');
 owner_id uuid := 'dc300000-0000-4000-8000-000000000001';
 player uuid := 'dc300000-0000-4000-8000-000000000002';
 target uuid := 'dc300000-0000-4000-8000-000000000004';
 alt uuid := 'dc300000-0000-4000-8000-000000000005';
 result jsonb;
 arena uuid;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 PERFORM public.system_lobby('configure','dc200000-0000-4000-8000-000000000001',owner_id,source_id,'{"kind":"locality","featured":false}');
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/duelo","effect":"duel","spectators":true,"response":"Desafio {alvo}!"}')->>'status'='ok','configure duel');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 PERFORM pg_temp.require(public.room_operation('join',source_id,target)->>'status'='ok','target joins');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM public.room_operation('join',source_id,player);
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/duelo Player"}')->>'status'='invalid_opponent','self challenge denied');
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/duelo Missing"}')->>'status'='invalid_opponent','missing target denied');
 result:=public.room_operation('send',source_id,player,'{"content":"/duelo Luna Azul"}');
 PERFORM pg_temp.require(result->'message'->>'content' LIKE '/duelo · Desafio Luna Azul! → Arena%', 'duel announcement '||result::text);
 SELECT (r->'chat'->>'id')::uuid INTO STRICT arena FROM jsonb_array_elements(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001',player)->'rooms') r WHERE r->>'kind'='arena' AND r->'chat'->>'name'=split_part(result->'message'->>'content',' → ',2);
 PERFORM pg_temp.require(public.room_operation('join',arena,alt)->>'status'='forbidden','alternate character denied');
 PERFORM pg_temp.require(public.room_operation('join',arena,player)->>'status'='ok','challenger enters');
 PERFORM pg_temp.require(public.room_operation('send',arena,player,'{"content":"Olá"}')->>'status'='ok','challenger writes');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 PERFORM pg_temp.require(public.room_operation('send',source_id,target,'{"content":"/duelo Player"}')->'message'->>'content' LIKE '%'||split_part(result->'message'->>'content',' → ',2),'reversed pair reuses arena');
 PERFORM pg_temp.require(public.room_operation('join',arena,target)->>'status'='ok','target enters');
 PERFORM pg_temp.require(public.room_operation('send',arena,target,'{"content":"Oi"}')->>'status'='ok','target writes');
 PERFORM public.room_operation('leave',arena,target);
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 PERFORM pg_temp.require(public.room_operation('messages',arena,owner_id)->>'status'='ok','spectator reads');
 PERFORM pg_temp.require(public.room_operation('join',arena,owner_id)->>'status'='forbidden','owner cannot occupy vacated seat');
 PERFORM pg_temp.require(public.room_operation('send',arena,owner_id,'{"content":"Oi"}')->>'status'='forbidden','owner cannot write');
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/duelo","effect":"duel","spectators":false,"response":"Desafio {alvo}!"}')->>'status'='ok','disable spectators');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 result:=public.room_operation('send',source_id,player,'{"content":"/duelo Luna Azul"}');
 SELECT (r->'chat'->>'id')::uuid INTO STRICT arena FROM jsonb_array_elements(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001',player)->'rooms') r
 WHERE r->>'kind'='arena' AND r->'chat'->>'name'=split_part(result->'message'->>'content',' → ',2);
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 PERFORM pg_temp.require(public.room_operation('messages',arena,owner_id)->>'status'='not_found','private duel hides history from non-participants');
END $test$;
RESET ROLE;
ROLLBACK;
SELECT 'Unified lobby assertions passed; fixtures rolled back' AS verification;
