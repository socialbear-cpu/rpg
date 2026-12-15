BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path=public,extensions;
SELECT no_plan();
-- Raise on a failing assertion as well as emitting TAP, so the hosted SQL runner
-- cannot hide an earlier failure when it returns only the final statement.
CREATE FUNCTION pg_temp.require_ok(p_result TEXT) RETURNS TEXT LANGUAGE plpgsql AS $$
BEGIN IF p_result LIKE 'not ok%' THEN RAISE EXCEPTION '%',p_result; END IF; RETURN p_result; END; $$;
SELECT set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('cb100000-0000-4000-8000-000000000001','voice-owner@test.invalid','{}'),
 ('cb100000-0000-4000-8000-000000000002','voice-mod@test.invalid','{}'),
 ('cb100000-0000-4000-8000-000000000003','voice-player@test.invalid','{}'),
 ('cb100000-0000-4000-8000-000000000004','voice-outsider@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
 ('cb200000-0000-4000-8000-000000000001','voice-lobby-test','Voice test','cb100000-0000-4000-8000-000000000001',ARRAY['voice']),
 ('cb200000-0000-4000-8000-000000000002','voice-lobby-other','Other voice','cb100000-0000-4000-8000-000000000004',ARRAY['voice']);
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
 ('cb100000-0000-4000-8000-000000000001','cb200000-0000-4000-8000-000000000001','owner'),
 ('cb100000-0000-4000-8000-000000000002','cb200000-0000-4000-8000-000000000001','mod'),
 ('cb100000-0000-4000-8000-000000000003','cb200000-0000-4000-8000-000000000001','user') ON CONFLICT(user_id,game_system_id) DO UPDATE SET role=excluded.role;
INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES
 ('cb300000-0000-4000-8000-000000000001','cb100000-0000-4000-8000-000000000001','cb200000-0000-4000-8000-000000000001','Owner','active'),
 ('cb300000-0000-4000-8000-000000000002','cb100000-0000-4000-8000-000000000002','cb200000-0000-4000-8000-000000000001','Moderator','active'),
 ('cb300000-0000-4000-8000-000000000003','cb100000-0000-4000-8000-000000000003','cb200000-0000-4000-8000-000000000001','Player','active'),
 ('cb300000-0000-4000-8000-000000000004','cb100000-0000-4000-8000-000000000004','cb200000-0000-4000-8000-000000000002','Outsider','active');
CREATE TEMP TABLE voice_test_rooms(label TEXT,id UUID);
GRANT ALL ON voice_test_rooms TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','cb100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require_ok(is(public.voice_lobby('lobby','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000001')->>'status','ok','owner can load voice lobby'));
INSERT INTO voice_test_rooms SELECT 'owner',(public.voice_lobby('create','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000001',NULL,'{"name":"First table","description":"Campaign","max_players":1}')->'table'->'chat'->>'id')::uuid;
SELECT pg_temp.require_ok(ok((SELECT id IS NOT NULL FROM voice_test_rooms WHERE label='owner'),'owner can create a table'));
SELECT pg_temp.require_ok(is(public.voice_lobby('lobby','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003')->>'status','invalid_character','cannot use another user character'));
INSERT INTO voice_test_rooms SELECT 'second',(public.voice_lobby('create','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000001',NULL,'{"name":"Second table","max_players":3}')->'table'->'chat'->>'id')::uuid;
SELECT pg_temp.require_ok(ok((SELECT id IS NOT NULL FROM voice_test_rooms WHERE label='second'),'owner can create another table'));
SELECT set_config('request.jwt.claim.sub','cb100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require_ok(is(public.voice_lobby('create','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',NULL,'{"name":"Denied moderator table","max_players":3}')->>'status','forbidden','moderator cannot create a table'));
SELECT pg_temp.require_ok(is(jsonb_array_length(public.voice_lobby('lobby','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002')->'tables'),2,'system supports multiple independent tables'));
SELECT pg_temp.require_ok(is(jsonb_array_length(public.list_system_chats('cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002')->'chats'),0,'voice tables do not leak into the text room directory'));
SELECT set_config('request.jwt.claim.sub','cb100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require_ok(is(public.voice_lobby('create','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',NULL,'{"name":"Denied","max_players":2}')->>'status','forbidden','ordinary player cannot create'));
SELECT pg_temp.require_ok(is(public.voice_lobby('send_lobby','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',NULL,'{"content":"Hello system"}')->>'status','ok','general chat needs no table membership'));
SELECT pg_temp.require_ok(is((SELECT count(*)::integer FROM public.chat_members WHERE character_id='cb300000-0000-4000-8000-000000000003'),0,'general chat consumes no seats'));
SELECT pg_temp.require_ok(is(public.voice_lobby('table','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','forbidden','table requires admission'));
SELECT pg_temp.require_ok(is(public.voice_lobby('join','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','ok','player can take the last seat'));
SELECT pg_temp.require_ok(is(public.voice_lobby('join','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','ok','returning player does not consume another seat'));
SELECT pg_temp.require_ok(is(public.voice_lobby('configure','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'),'{"scene":"forest"}')->>'status','forbidden','player cannot change scenario'));
SELECT pg_temp.require_ok(is(public.voice_lobby('roll','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'),'{"faces":20,"quantity":2,"modifier":3}')->>'status','ok','server generates shared rolls'));
SELECT pg_temp.require_ok(is((SELECT count(*)::integer FROM public.messages WHERE chat_id=(SELECT id FROM voice_test_rooms WHERE label='owner')),1,'roll is persisted to its own table chat'));
SELECT set_config('request.jwt.claim.sub','cb100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require_ok(is(public.voice_lobby('join','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','room_full','another user cannot take an occupied seat'));
SELECT pg_temp.require_ok(is(public.voice_lobby('configure','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',(SELECT id FROM voice_test_rooms WHERE label='owner'),'{"scene":"forest","tokens":[{"character_id":"cb300000-0000-4000-8000-000000000003","x":20,"y":30}]}')->>'status','ok','moderator can move players and change scenario'));
SELECT pg_temp.require_ok(is(public.voice_lobby('configure','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',(SELECT id FROM voice_test_rooms WHERE label='owner'),'{"tokens":[{"character_id":"cb300000-0000-4000-8000-000000000003","x":110,"y":30}]}')->>'status','invalid_input','database refuses out-of-bounds movement'));
SELECT pg_temp.require_ok(is(public.voice_lobby('configure','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',(SELECT id FROM voice_test_rooms WHERE label='owner'),'{"phase":"closed"}')->>'status','ok','moderator can close a session'));
SELECT pg_temp.require_ok(is(public.voice_lobby('table','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','ok','manager can view a closed table without joining'));
SELECT pg_temp.require_ok(is(public.voice_lobby('configure','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000002',(SELECT id FROM voice_test_rooms WHERE label='owner'),'{"phase":"waiting"}')->>'status','ok','manager can reopen the same table'));
SELECT pg_temp.require_ok(is(public.room_operation('configure',(SELECT id FROM voice_test_rooms WHERE label='owner'),NULL,'{"max_players":1,"roles":[{"role":"owner","view":true,"enter":true,"write":true},{"role":"mod","view":true,"enter":true,"write":true},{"role":"user","view":false,"enter":false,"write":false}],"users":[]}')->>'status','ok','room visibility can be revoked by existing management'));
SELECT set_config('request.jwt.claim.sub','cb100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require_ok(is(jsonb_array_length(public.voice_lobby('lobby','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003')->'tables'),1,'revoked table metadata is hidden in the lobby'));
SELECT pg_temp.require_ok(is(public.voice_lobby('table','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','forbidden','membership does not bypass revoked view permission'));
SELECT pg_temp.require_ok(is(public.voice_lobby('leave','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000003',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','ok','revoked member can still release its seat'));
SELECT set_config('request.jwt.claim.sub','cb100000-0000-4000-8000-000000000004',true);
SELECT pg_temp.require_ok(is(public.voice_lobby('lobby','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000004')->>'status','forbidden','outsider cannot read another system'));
SELECT pg_temp.require_ok(is(public.voice_lobby('create','cb200000-0000-4000-8000-000000000001','cb300000-0000-4000-8000-000000000004',NULL,'{"name":"Denied outsider table","max_players":2}')->>'status','forbidden','owner of another system cannot create a table here'));
SELECT pg_temp.require_ok(is(public.voice_lobby('table','cb200000-0000-4000-8000-000000000002','cb300000-0000-4000-8000-000000000004',(SELECT id FROM voice_test_rooms WHERE label='owner'))->>'status','not_found','table IDs cannot cross system boundaries'));
SELECT pg_temp.require_ok(ok(NOT has_function_privilege('anon','public.voice_lobby(text,uuid,uuid,uuid,jsonb)','EXECUTE'),'anonymous cannot call the voice lobby RPC'));
SELECT pg_temp.require_ok(ok(NOT has_table_privilege('authenticated','public.system_lobby_messages','INSERT'),'direct messages cannot bypass the guarded RPC'));
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
SELECT '31 voice-lobby assertions passed; fixtures rolled back' AS verification;
