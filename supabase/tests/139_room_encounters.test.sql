BEGIN;
CREATE FUNCTION pg_temp.require(p_ok boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF p_ok IS NOT TRUE THEN RAISE EXCEPTION 'Room encounter: %', p_label; END IF;
END;
$$;

INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
 ('ed100000-0000-4000-8000-000000000001', 'encounter-owner@test.invalid', '{}'),
 ('ed100000-0000-4000-8000-000000000002', 'encounter-mod@test.invalid', '{}'),
 ('ed100000-0000-4000-8000-000000000003', 'encounter-player@test.invalid', '{}'),
 ('ed100000-0000-4000-8000-000000000004', 'encounter-outsider@test.invalid', '{}');
INSERT INTO public.game_systems(id, slug, name, owner_user_id, play_mode) VALUES
 ('ed200000-0000-4000-8000-000000000001', 'encounter-system', 'Encounters', 'ed100000-0000-4000-8000-000000000001', ARRAY['text','voice']),
 ('ed200000-0000-4000-8000-000000000002', 'encounter-other', 'Other', 'ed100000-0000-4000-8000-000000000004', ARRAY['text']);
INSERT INTO public.game_system_memberships(user_id, game_system_id, role) VALUES
 ('ed100000-0000-4000-8000-000000000001', 'ed200000-0000-4000-8000-000000000001', 'owner'),
 ('ed100000-0000-4000-8000-000000000002', 'ed200000-0000-4000-8000-000000000001', 'mod'),
 ('ed100000-0000-4000-8000-000000000003', 'ed200000-0000-4000-8000-000000000001', 'user'),
 ('ed100000-0000-4000-8000-000000000004', 'ed200000-0000-4000-8000-000000000002', 'owner')
 ON CONFLICT (user_id, game_system_id) DO UPDATE SET role = excluded.role;
INSERT INTO public.characters(id, user_id, game_system_id, character_name, status) VALUES
 ('ed300000-0000-4000-8000-000000000003', 'ed100000-0000-4000-8000-000000000003', 'ed200000-0000-4000-8000-000000000001', 'Player', 'active'),
 ('ed300000-0000-4000-8000-000000000004', 'ed100000-0000-4000-8000-000000000004', 'ed200000-0000-4000-8000-000000000002', 'Outsider', 'active');
INSERT INTO public.chats(id, game_system_id, owner_user_id, name) VALUES
 ('ed400000-0000-4000-8000-000000000001', 'ed200000-0000-4000-8000-000000000001', 'ed100000-0000-4000-8000-000000000001', 'Text room'),
 ('ed400000-0000-4000-8000-000000000002', 'ed200000-0000-4000-8000-000000000001', 'ed100000-0000-4000-8000-000000000001', 'Voice table'),
 ('ed400000-0000-4000-8000-000000000003', 'ed200000-0000-4000-8000-000000000002', 'ed100000-0000-4000-8000-000000000004', 'Other system');
INSERT INTO public.voice_tables(chat_id) VALUES ('ed400000-0000-4000-8000-000000000002');
INSERT INTO public.chat_role_permissions(chat_id, role, can_view, can_enter, can_write)
SELECT id, 'user', true, true, true FROM public.chats WHERE id IN (
    'ed400000-0000-4000-8000-000000000001', 'ed400000-0000-4000-8000-000000000002'
);

CREATE FUNCTION pg_temp.encounter(p_action text, p_body jsonb DEFAULT '{}',
    p_room uuid DEFAULT 'ed400000-0000-4000-8000-000000000001') RETURNS jsonb LANGUAGE sql AS $$
    SELECT public.manage_room_encounter('ed200000-0000-4000-8000-000000000001', p_room, p_action, p_body);
$$;
CREATE TEMP TABLE encounter_fixture(scope text PRIMARY KEY, id uuid NOT NULL);
GRANT SELECT, INSERT ON encounter_fixture TO authenticated;

SELECT pg_temp.require(NOT has_function_privilege('anon', 'public.manage_room_encounter(uuid,uuid,text,jsonb)', 'EXECUTE'), 'anon cannot invoke RPC');
SELECT pg_temp.require(
    NOT has_table_privilege('authenticated', 'private.room_encounters', 'SELECT,INSERT,UPDATE,DELETE')
    AND NOT has_table_privilege('authenticated', 'private.room_encounter_participants', 'SELECT,INSERT,UPDATE,DELETE')
    AND NOT has_table_privilege('authenticated', 'private.room_encounter_events', 'SELECT,INSERT,UPDATE,DELETE'),
    'direct access denied to encounter tables'
);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
SELECT set_config('request.jwt.claim.sub', 'ed100000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;

SELECT pg_temp.require(pg_temp.encounter('read')->'data' = '{"can_manage":true,"room_open":true,"candidates":[],"encounter":null}', 'owner can see empty state');
SELECT pg_temp.require(pg_temp.encounter('start', '{"title":"\n\t"}')->>'status' = 'invalid_input', 'blank title rejected in RPC');
SELECT pg_temp.require(pg_temp.encounter('start', '{"title":"Other"}', 'ed400000-0000-4000-8000-000000000003')->>'status' = 'not_found', 'system cannot use another system room');
INSERT INTO encounter_fixture VALUES
 ('text', (pg_temp.encounter('start', '{"title":"  Encontro de teste  "}')->'data'->'encounter'->>'id')::uuid),
 ('voice', (pg_temp.encounter('start', '{"title":"Voice"}', 'ed400000-0000-4000-8000-000000000002')->'data'->'encounter'->>'id')::uuid);
SELECT pg_temp.require(pg_temp.encounter('start', '{"title":"Duplicate"}')->>'status' = 'conflict', 'only one open encounter per room');
SELECT pg_temp.require(pg_temp.encounter('read')->'data'->'encounter'->>'title' = 'Encontro de teste', 'title normalized');
SELECT pg_temp.require(pg_temp.encounter('pause', jsonb_build_object('encounter_id', id, 'expected_revision', 1))->>'status' = 'not_found', 'room cannot use another room encounter')
FROM encounter_fixture WHERE scope = 'voice';
SELECT pg_temp.require(pg_temp.encounter('add_participant', jsonb_build_object(
    'encounter_id', id, 'expected_revision', 1, 'character_id', 'ed300000-0000-4000-8000-000000000004'
))->>'status' = 'participant_unavailable', 'characters from other systems cannot be added') FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('add_participant', jsonb_build_object(
    'encounter_id', id, 'expected_revision', 1, 'character_id', 'ed300000-0000-4000-8000-000000000003'
))->>'status' = 'participant_unavailable', 'same-system character needs a room seat') FROM encounter_fixture WHERE scope = 'text';

SELECT set_config('request.jwt.claim.sub', 'ed100000-0000-4000-8000-000000000003', true);
SELECT pg_temp.require(pg_temp.encounter('read')->>'status' = 'forbidden', 'room discoverability does not grant encounter access');
SELECT pg_temp.require(public.room_operation('join', 'ed400000-0000-4000-8000-000000000001',
    'ed300000-0000-4000-8000-000000000003', '{}')->>'status' = 'ok', 'existing room admission is reused');
SELECT pg_temp.require(pg_temp.encounter('read')->'data'->'can_manage' = 'false', 'admitted player reads without management');
SELECT pg_temp.require(pg_temp.encounter('read') #> '{data,candidates}' = '[]', 'player cannot see enrollment candidates');
SELECT pg_temp.require(pg_temp.encounter('read', '{}', 'ed400000-0000-4000-8000-000000000002')->>'status' = 'forbidden', 'text membership does not grant voice table access');
SELECT pg_temp.require(pg_temp.encounter('pause', jsonb_build_object('encounter_id', id, 'expected_revision', 1))->>'status' = 'forbidden', 'admitted player cannot mutate')
FROM encounter_fixture WHERE scope = 'text';

SELECT set_config('request.jwt.claim.sub', 'ed100000-0000-4000-8000-000000000002', true);
SELECT pg_temp.require(pg_temp.encounter('read') #>> '{data,candidates,0,character_name}' = 'Player', 'moderator sees admitted candidates');
SELECT pg_temp.require(pg_temp.encounter('add_participant', jsonb_build_object(
    'encounter_id', id, 'expected_revision', 1, 'character_id', 'ed300000-0000-4000-8000-000000000003'
)) #>> '{data,encounter,participants,0,character_name}' = 'Player', 'moderator can add admitted participant') FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('pause', jsonb_build_object('encounter_id', id, 'expected_revision', 1))->>'status' = 'conflict', 'stale revision cannot pause')
FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('pause', jsonb_build_object('encounter_id', id, 'expected_revision', 2)) #>> '{data,encounter,status}' = 'paused', 'pause active encounter')
FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('start', '{"title":"Paused still open"}')->>'status' = 'conflict', 'paused encounter occupies the room');
SELECT pg_temp.require(pg_temp.encounter('resume', jsonb_build_object('encounter_id', id, 'expected_revision', 3)) #>> '{data,encounter,status}' = 'active', 'resume paused encounter')
FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('remove_participant', jsonb_build_object(
    'encounter_id', id, 'expected_revision', 4, 'character_id', 'ed300000-0000-4000-8000-000000000003'
)) #> '{data,encounter,participants}' = '[]', 'remove an enrolled participant') FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('end', jsonb_build_object('encounter_id', id, 'expected_revision', 5)) #>> '{data,encounter,ended_at}' IS NOT NULL, 'ending sets a timestamp')
FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('resume', jsonb_build_object('encounter_id', id, 'expected_revision', 6))->>'status' = 'conflict', 'ended encounter is immutable')
FROM encounter_fixture WHERE scope = 'text';
SELECT pg_temp.require(pg_temp.encounter('read') #>> '{data,encounter,status}' = 'ended', 'latest ended encounter remains readable');
SELECT pg_temp.require((pg_temp.encounter('read') #> '{data,encounter,history}') @> '[{"action":"end","revision":6},{"action":"remove_participant","character_name":"Player"},{"action":"start","revision":1}]', 'successful changes are recorded');
SELECT pg_temp.require(jsonb_array_length(pg_temp.encounter('read') #> '{data,encounter,history}') = 6, 'rejected changes leave no history');
SELECT pg_temp.require(pg_temp.encounter('start', '{"title":"Next"}') #>> '{data,encounter,revision}' = '1', 'new encounter after end');

SELECT set_config('request.jwt.claim.sub', 'ed100000-0000-4000-8000-000000000004', true);
SELECT pg_temp.require(pg_temp.encounter('read')->>'status' = 'forbidden', 'other system owner cannot access room encounters');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '', true);
UPDATE public.chat_role_permissions SET can_view = false
WHERE chat_id = 'ed400000-0000-4000-8000-000000000001' AND role = 'user';
UPDATE public.voice_tables SET phase = 'closed' WHERE chat_id = 'ed400000-0000-4000-8000-000000000002';
SELECT set_config('request.jwt.claim.sub', 'ed100000-0000-4000-8000-000000000003', true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(pg_temp.encounter('read')->>'status' = 'forbidden', 'revoked room visibility takes effect despite existing seat');
SELECT set_config('request.jwt.claim.sub', 'ed100000-0000-4000-8000-000000000001', true);
SELECT pg_temp.require(pg_temp.encounter('add_participant', jsonb_build_object('encounter_id',
    pg_temp.encounter('read') #>> '{data,encounter,id}', 'expected_revision', 1, 'character_id', 'ed300000-0000-4000-8000-000000000003'
))->>'status' = 'participant_unavailable', 'revoked room visibility excludes an existing seat from enrollment');
SELECT pg_temp.require(pg_temp.encounter('end', jsonb_build_object('encounter_id', id, 'expected_revision', 1), 'ed400000-0000-4000-8000-000000000002')->>'status' = 'ok', 'manager can finish a closed voice table encounter')
FROM encounter_fixture WHERE scope = 'voice';
SELECT pg_temp.require(pg_temp.encounter('start', '{"title":"Closed"}', 'ed400000-0000-4000-8000-000000000002')->>'status' = 'conflict', 'closed voice table does not allow a new encounter');
RESET ROLE;
SELECT 'room encounter authorization, isolation, and lifecycle passed' AS result;
ROLLBACK;
