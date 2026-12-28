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
INSERT INTO public.items(game_system_id,slug,name) VALUES('dc200000-0000-4000-8000-000000000001','cristal','Cristal');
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
UPDATE public.chats SET max_players=8 WHERE id=(SELECT id FROM unified_test_rooms WHERE label='open');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('dc100000-0000-4000-8000-000000000003','dc200000-0000-4000-8000-000000000001','user');
INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES ('dc300000-0000-4000-8000-000000000006','dc100000-0000-4000-8000-000000000003','dc200000-0000-4000-8000-000000000001','Sol','active');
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
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/forjar","response":"Pronto","rules":{"sequence":"material cristal\nitem cristal\nevento Sol|Lua"}}')->>'status'='ok','crafting');
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/combo","response":"Combo","rules":{"sequence":"item cristal\nitem ausente","coins":11}}')->>'status'='ok','sequence');
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/invalido","response":"Teste","rules":{"sequence":"executar qualquer coisa"}}')->>'status'='invalid_input','unknown action refused');
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/treino","response":"{personagem} {dado}","rules":{"cooldown":30,"sides":6,"difficulty":1,"coins":4,"item":"cristal"}}')->>'status'='ok','configure rules');
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/duelo","effect":"duel","spectators":true,"response":"Desafio {alvo}!"}')->>'status'='ok','configure duel');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 PERFORM pg_temp.require(public.room_operation('join',source_id,target)->>'status'='ok','target joins');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM public.room_operation('join',source_id,player);
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','send','content','Narrativa'))->>'status'='forbidden','no master impersonation');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','presentation','theme','forest','notice','Bem-vindos','rules','Respeito'))#>>'{presentation,theme}'='forest','save presentation');
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','send','content','Narrativa'))->>'status'='ok','master narrates without seat');
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','paused','content','Narrativa'))->>'phase'='paused','pause');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM pg_temp.require(public.room_operation('messages',source_id,player)->'messages' @> '[{"author_name":"Mestre","content":"Narrativa","character_id":null}]','master visible');
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"Oi"}')->>'status'='session_closed','paused blocks writes');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','playing','content','Narrativa'))->>'phase'='playing','resume');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/combo"}')->>'status'='command_unavailable','rollback entire sequence');
 result:=public.room_operation('send',source_id,player,'{"content":"/treino"}');
 PERFORM pg_temp.require(result#>>'{message,content}' ~ '^/treino · Player [1-6]$', 'roll and reward '||result::text);
 result:=public.room_operation('send',source_id,player,'{"content":"/forjar"}');
 PERFORM pg_temp.require(result#>>'{message,content}' ~ '(Sol|Lua) · Pronto', 'craft and event '||result::text);
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/treino"}')->>'status'='command_cooldown','cooldown');
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/duelo Player"}')->>'status'='invalid_opponent','self challenge denied');
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/duelo Missing"}')->>'status'='invalid_opponent','missing target denied');
 result:=public.room_operation('messages',source_id,player);
 PERFORM pg_temp.require(result#>>'{presentation,notice}'='Bem-vindos','player sees pinned notice');
 PERFORM pg_temp.require(result->'participants' @> '[{"name":"Luna Azul"},{"name":"Player","online":true}]' AND result->'commands' @> '[{"name":"/duelo","effect":"duel"}]', 'participant and command directory');
 result:=public.room_operation('send',source_id,player,'{"content":"/duelo Luna Azul"}');
 PERFORM pg_temp.require(result->'message'->>'content' LIKE '/duelo · Desafio Luna Azul! → Arena%', 'duel announcement '||result::text);
 SELECT (r->'chat'->>'id')::uuid INTO STRICT arena FROM jsonb_array_elements(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001',player)->'rooms') r WHERE r->>'kind'='arena' AND r->'chat'->>'name'=split_part(result->'message'->>'content',' → ',2);
 PERFORM pg_temp.require(public.room_operation('join',arena,alt)->>'status'='forbidden','alternate character denied');
 PERFORM pg_temp.require(public.room_operation('join',arena,player)->>'status'='ok','challenger enters');
 PERFORM pg_temp.require(public.room_operation('send',arena,player,'{"content":"Olá"}')->>'status'='ok','challenger writes');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 PERFORM pg_temp.require(public.room_operation('send',source_id,target,'{"content":"/duelo @Player"}')->'message'->>'content' LIKE '%'||split_part(result->'message'->>'content',' → ',2),'reversed pair reuses arena');
 PERFORM pg_temp.require(public.room_operation('join',arena,target)->>'status'='ok','target enters');
 PERFORM pg_temp.require(public.room_operation('send',arena,target,'{"content":"Oi"}')->>'status'='ok','target writes');
 PERFORM public.room_operation('leave',arena,target);
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',arena,'action','send','content','Narrativa'))->>'status'='forbidden','no master narration in duel');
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
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/x1","effect":"duel","response":"Desafio {alvo}","rules":{"consent":1,"turns":1,"ranked":1}}')->>'status'='ok','challenge command');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 result:=public.room_operation('send',source_id,player,'{"content":"/x1 @Luna Azul"}');
 PERFORM pg_temp.require(result#>>'{message,content}' LIKE '%/aceitar @Player%', 'challenge '||result::text);
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 result:=public.room_operation('send',source_id,target,'{"content":"/aceitar @Player"}');
 PERFORM pg_temp.require(result#>>'{message,content}' LIKE '% → Arena%', 'accept '||result::text);
 PERFORM public.room_operation('join',arena,target);
 PERFORM pg_temp.require(public.room_operation('send',arena,target,'{"content":"/apostar 10"}')#>>'{message,content}' LIKE '%Proposta%', 'propose');
 PERFORM pg_temp.require(public.room_operation('send',arena,target,'{"content":"/atacar"}')->>'status'='wait_turn','respect turns');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM public.room_operation('join',arena,player);
 result:=public.room_operation('send',arena,player,'{"content":"/apostar 10"}');
 PERFORM pg_temp.require(result#>>'{message,content}' LIKE '%confirmaram%', 'accept points '||result::text);
 PERFORM pg_temp.require(public.room_operation('send',arena,player,'{"content":"/magia"}')#>>'{message,content}' LIKE '%5 PM%', 'mana consumed');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 PERFORM pg_temp.require(public.room_operation('send',arena,target,'{"content":"/defender"}')#>>'{message,content}' LIKE '%Escudo de Luna Azul%', 'shield');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 result:=public.room_operation('send',arena,player,'{"content":"/desistir"}');
 PERFORM pg_temp.require(result#>>'{message,content}' LIKE '%Vitória de Luna Azul%', 'concede '||result::text);
 PERFORM pg_temp.require(public.room_operation('send',source_id,player,'{"content":"/ranking"}')#>>'{message,content}' LIKE '%Luna Azul 1V/0D%', 'ranking');
 result:=public.room_operation('send',source_id,player,'{"content":"/x1 @Luna Azul"}');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 result:=public.room_operation('send',source_id,target,'{"content":"/aceitar @Player"}');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 result:=public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','read'));
 PERFORM pg_temp.require(result#>>'{matches,0,decision}'='active' AND result#>>'{matches,1,decision}'='second','match history '||result::text);
 arena:=(result#>>'{matches,0,arena}')::uuid;
 result:=public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','arbitrate','arena',arena,'decision','cancel'));
 PERFORM pg_temp.require(result#>>'{matches,0,decision}'='cancel','master stopped duel');
 PERFORM pg_temp.require(public.master_lobby('dc200000-0000-4000-8000-000000000001',jsonb_build_object('chat',source_id,'action','arbitrate','arena',arena,'decision','first'))->>'status'='match_closed','no overwriting result');
 PERFORM public.room_operation('join',source_id,owner_id);
 PERFORM pg_temp.require(public.manage_chat_commands(source_id,'{"action":"save","name":"/grupo","response":"Grupo","effect":"duel","rules":{"team":2}}')->>'status'='ok','team rule');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000003',true);
 PERFORM public.room_operation('join',source_id,'dc300000-0000-4000-8000-000000000006');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 result:=public.room_operation('send',source_id,player,'{"content":"/grupo @Luna Azul | @Owner | @Sol"}');
 PERFORM pg_temp.require(result#>>'{message,content}' LIKE '%Arena 2×2%', 'team match '||result::text);
 SELECT (r->'chat'->>'id')::uuid INTO STRICT arena FROM jsonb_array_elements(public.system_lobby('lobby','dc200000-0000-4000-8000-000000000001',player)->'rooms') r
 WHERE r->'chat'->>'name'=split_part(result->'message'->>'content',' → ',2);
 PERFORM pg_temp.require(public.room_operation('join',arena,alt)->>'status'='forbidden','team alt denied');
 PERFORM public.room_operation('join',arena,player);
 PERFORM pg_temp.require(public.room_operation('send',arena,player,'{"content":"/atacar"}')#>>'{message,content}' LIKE '%Equipe 2 — 5_ PV%', 'team damage');
 result:=public.campaign_directory(player,'{"action":"save","bio":"Oculto","gallery":[],"guild":"Sol","published":false}');
 PERFORM pg_temp.require(result#>>'{profiles,0,bio}'='Oculto','own profile');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 PERFORM pg_temp.require(public.campaign_directory(player,'{"action":"read"}')->>'status'='forbidden','other account cannot act as hero');
 PERFORM pg_temp.require(jsonb_array_length(public.campaign_directory(target,'{"action":"read"}')->'profiles')=1,'no private profile leak');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM public.campaign_directory(player,'{"action":"save","bio":"Visível","gallery":[],"guild":"Sol","published":true}');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 result:=public.campaign_directory(target,'{"action":"read"}');
 PERFORM pg_temp.require(result#>>'{profiles,1,bio}'='Visível' AND result->'history'='[]'::jsonb,'public profile with private history');
END $test$;
RESET ROLE;
SELECT pg_temp.require((SELECT balance=110 FROM private.arena_points WHERE hero='dc300000-0000-4000-8000-000000000004'),'virtual points paid once');
SELECT pg_temp.require((SELECT balance=4 FROM public.character_wallets WHERE character_id='dc300000-0000-4000-8000-000000000002'),'single reward');
SELECT pg_temp.require((SELECT quantity=1 FROM public.character_inventory i JOIN public.items t ON t.id=i.item_id WHERE t.slug='cristal' AND i.character_id='dc300000-0000-4000-8000-000000000002'),'chat loot');
SELECT pg_temp.require(EXISTS(SELECT FROM public.notifications WHERE type='arena_invite' AND recipient_user_id='dc100000-0000-4000-8000-000000000004'),'challenge inbox');
INSERT INTO public.character_wallets(character_id,game_system_id,balance) VALUES('dc300000-0000-4000-8000-000000000004','dc200000-0000-4000-8000-000000000001',30)
 ON CONFLICT(character_id) DO UPDATE SET balance=30;
DO $test$
DECLARE seller uuid:='dc300000-0000-4000-8000-000000000002'; buyer uuid:='dc300000-0000-4000-8000-000000000004';
 r jsonb; lot uuid;
BEGIN
 SET LOCAL ROLE authenticated;
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 r:=public.campaign_auctions(seller,'{"action":"read"}');
 r:=public.campaign_auctions(seller,jsonb_build_object('action','list','id',r#>>'{items,0,id}','price',2));
 PERFORM pg_temp.require(r#>>'{offers,0,name}'='Cristal','list crystal '||r::text);
 lot:=(r#>>'{offers,0,id}')::uuid;
 PERFORM pg_temp.require(public.campaign_auctions(seller,jsonb_build_object('action','bid','id',lot,'price',3))->>'status'='invalid_input','no self bidding');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000004',true);
 r:=public.campaign_auctions(buyer,jsonb_build_object('action','bid','id',lot,'price',3));
 PERFORM pg_temp.require(r#>>'{offers,0,leading}'='true','leading bid '||r::text);
 PERFORM pg_temp.require(public.campaign_auctions(buyer,jsonb_build_object('action','settle','id',lot))->>'status'='invalid_input','not due');
 RESET ROLE;
 UPDATE private.auctions SET deadline=clock_timestamp()-interval '1 minute' WHERE id=lot;
 SET LOCAL ROLE authenticated;
 r:=public.campaign_auctions(buyer,jsonb_build_object('action','settle','id',lot));
 PERFORM pg_temp.require(r->>'result'='sold' AND r#>>'{items,0,name}'='Cristal','auction delivery '||r::text);
 PERFORM pg_temp.require(public.campaign_auctions(buyer,jsonb_build_object('action','settle','id',lot))->>'status'='not_found','no replay');
 RESET ROLE;
 PERFORM pg_temp.require((SELECT balance=7 FROM public.character_wallets WHERE character_id=seller) AND (SELECT balance=27 FROM public.character_wallets WHERE character_id=buyer),'balances');
END $test$;
INSERT INTO public.items(game_system_id,slug,name,item_rules) VALUES('dc200000-0000-4000-8000-000000000001','martelo','Martelo','{"properties":{"durability":2}}');
INSERT INTO public.character_inventory(character_id,item_id) SELECT 'dc300000-0000-4000-8000-000000000002',id FROM public.items WHERE slug='martelo' AND game_system_id='dc200000-0000-4000-8000-000000000001';
DO $craft$
DECLARE
 actor uuid:='dc300000-0000-4000-8000-000000000002';
 room uuid:=(SELECT id FROM unified_test_rooms WHERE label='open');
 secret uuid:=(SELECT id FROM unified_test_rooms WHERE label='private');
 r jsonb;
BEGIN
 SET LOCAL ROLE authenticated;
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000001',true);
 r:=public.manage_chat_commands(room,jsonb_build_object('action','save','name','/abrir','response','Porta aberta',
   'rules',jsonb_build_object('sequence','ferramenta martelo'||chr(10)||'revelar '||secret)));
 PERFORM pg_temp.require(r->>'status'='ok','create unlock');
 PERFORM set_config('request.jwt.claim.sub','dc100000-0000-4000-8000-000000000002',true);
 PERFORM pg_temp.require(public.room_operation('messages',secret,actor)->>'status'='not_found','secret initially hidden');
 r:=public.room_operation('send',room,actor,'{"content":"/abrir"}');
 PERFORM pg_temp.require(r#>>'{message,content}' LIKE '%Durabilidade 1%', 'tool wear '||r::text);
 PERFORM pg_temp.require(public.room_operation('messages',secret,actor)->>'status'='ok','secret now visible');
 PERFORM pg_temp.require(public.room_operation('send',room,actor,'{"content":"/abrir"}')#>>'{message,content}' LIKE '%quebrou%', 'tool breaks');
 PERFORM pg_temp.require(public.room_operation('send',room,actor,'{"content":"/abrir"}')->>'status'='command_unavailable', 'missing tool blocks action');
 RESET ROLE;
END $craft$;
ROLLBACK;
SELECT 'Unified lobby assertions passed; fixtures rolled back' AS verification;
