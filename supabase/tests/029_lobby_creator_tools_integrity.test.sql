BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'creator-owner@example.test', '{}'),
  ('c1000000-0000-4000-8000-000000000002', 'creator-member@example.test', '{}'),
  ('c1000000-0000-4000-8000-000000000003', 'creator-admin@example.test', '{}');

INSERT INTO public.game_systems (id, slug, name, owner_user_id)
VALUES ('c2000000-0000-4000-8000-000000000001', 'creator-integrity-system', 'Creator Integrity System', 'c1000000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships (user_id, game_system_id, role)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'owner'),
  ('c1000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001', 'user')
ON CONFLICT (user_id, game_system_id) DO UPDATE SET role = EXCLUDED.role;
INSERT INTO private.platform_admins (user_id)
VALUES ('c1000000-0000-4000-8000-000000000003');
INSERT INTO public.characters (id, user_id, game_system_id, character_name, status)
VALUES
  ('c3000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'Owner Hero', 'active'),
  ('c3000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'Inactive Hero', 'archived'),
  ('c3000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000003', 'c2000000-0000-4000-8000-000000000001', 'Admin Hero', 'active'),
  ('c3000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001', 'Member Hero', 'active');

SELECT has_function('public', 'create_system_chat', ARRAY['uuid', 'uuid', 'text', 'text'], 'chat creation RPC is available');
SELECT has_function('private', 'create_system_chat_impl', ARRAY['uuid', 'uuid', 'text', 'text'], 'internal chat writer is private');
SELECT ok((SELECT NOT prosecdef FROM pg_proc WHERE oid = to_regprocedure('public.create_system_chat(uuid, uuid, text, text)')), 'public chat RPC is SECURITY INVOKER');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid = to_regprocedure('private.create_system_chat_impl(uuid, uuid, text, text)')), 'internal writer uses SECURITY DEFINER behind explicit checks');
SELECT ok(NOT has_function_privilege('anon', 'public.create_system_chat(uuid, uuid, text, text)', 'EXECUTE'), 'anonymous cannot execute chat creation RPC');
SELECT ok(has_function_privilege('authenticated', 'public.create_system_chat(uuid, uuid, text, text)', 'EXECUTE'), 'authenticated can execute chat creation RPC');
SELECT ok(NOT has_table_privilege('authenticated', 'public.chats', 'INSERT'), 'authenticated cannot create chats through the table API');
SELECT ok(CASE WHEN to_regprocedure('private.create_system_chat_impl(uuid, uuid, text, text)') IS NULL THEN false ELSE NOT has_function_privilege('anon', to_regprocedure('private.create_system_chat_impl(uuid, uuid, text, text)'), 'EXECUTE') END, 'anonymous cannot execute internal chat writer');
SELECT ok(CASE WHEN to_regprocedure('private.create_system_chat_impl(uuid, uuid, text, text)') IS NULL THEN false ELSE has_function_privilege('authenticated', to_regprocedure('private.create_system_chat_impl(uuid, uuid, text, text)'), 'EXECUTE') END, 'authenticated can call the guarded internal writer through its wrapper');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', true);
SELECT throws_ok($$INSERT INTO public.chats (game_system_id, owner_user_id, name) VALUES ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'Direct insert')$$, '42501', NULL, 'Owner cannot bypass guarded room creation through the table API');
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000001', E'\tA Chat\t', E'\tDescrição inicial\t')->>'status', 'created', 'Owner chat creation RPC succeeds with normalized whitespace');
SELECT is((SELECT name FROM public.chats WHERE game_system_id = 'c2000000-0000-4000-8000-000000000001'), 'A Chat', 'chat name is normalized with ASCII whitespace');
SELECT is((SELECT description FROM public.chats WHERE game_system_id = 'c2000000-0000-4000-8000-000000000001'), 'Descrição inicial', 'chat description is normalized with ASCII whitespace');
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000001', '   ', NULL)->>'status', 'invalid_input', 'chat RPC rejects whitespace-only titles');
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000001', E'\t', NULL)->>'status', 'invalid_input', 'chat RPC rejects tab-only titles');
SELECT is((SELECT count(*) FROM public.chats WHERE game_system_id = 'c2000000-0000-4000-8000-000000000001'), 1::bigint, 'chat is persisted');
SELECT is((SELECT count(*)::integer FROM public.chat_members WHERE character_id = 'c3000000-0000-4000-8000-000000000001'), 0, 'room creation does not automatically admit the creator character');
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000002', 'Inactive argument', NULL)->>'status', 'created', 'room creation no longer requires an active character');
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000004', 'Foreign argument', NULL)->>'status', 'created', 'legacy character argument does not determine room ownership');
SELECT is((SELECT count(*)::integer FROM public.chat_members WHERE character_id IN ('c3000000-0000-4000-8000-000000000002', 'c3000000-0000-4000-8000-000000000004')), 0, 'legacy arguments cannot attach inactive or foreign characters to any new room');

RESET ROLE;
INSERT INTO public.game_system_events (id, game_system_id, title, starts_at, ends_at)
VALUES ('c4000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'Start guard', now(), now() + interval '1 hour');
SET LOCAL ROLE authenticated;

SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', true);
SELECT is(public.manage_system_event(
  'start', 'c2000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001',
  '{"expected_revision":1}'
)->>'status', 'forbidden', 'member cannot start a scheduled event through the RPC');

SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', true);
SELECT throws_ok($$UPDATE public.game_system_events SET started_at = '2000-01-01 00:00:00+00' WHERE id = 'c4000000-0000-4000-8000-000000000001'$$, '42501', NULL, 'Owner cannot start an event through the table API');
SELECT is(public.manage_system_event(
  'start', 'c2000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001',
  '{"expected_revision":1}'
)#>>'{data,event,status}', 'in_progress', 'Owner can start a scheduled event through the RPC');
SELECT is(public.manage_system_event(
  'start', 'c2000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001',
  '{"expected_revision":2}'
)->>'status', 'conflict', 'Owner cannot restart an event even with the current revision');
SELECT throws_ok($$UPDATE public.game_system_events SET started_at = NULL WHERE id = 'c4000000-0000-4000-8000-000000000001'$$, '42501', NULL, 'Owner cannot clear the start time through the table API');
SELECT throws_ok($$UPDATE public.game_system_events SET started_at = '2001-01-01 00:00:00+00' WHERE id = 'c4000000-0000-4000-8000-000000000001'$$, '42501', NULL, 'Owner cannot change the start time through the table API');

RESET ROLE;
SELECT ok((SELECT started_at BETWEEN now() - interval '1 minute' AND now() + interval '1 minute' FROM public.game_system_events WHERE id = 'c4000000-0000-4000-8000-000000000001'), 'start time is set by the database to the current timestamp');
SELECT throws_ok($$UPDATE public.game_system_events SET started_at = NULL WHERE id = 'c4000000-0000-4000-8000-000000000001'$$, '23514', NULL, 'started timestamp cannot be cleared');
SELECT throws_ok($$UPDATE public.game_system_events SET started_at = '2001-01-01 00:00:00+00' WHERE id = 'c4000000-0000-4000-8000-000000000001'$$, '23514', NULL, 'started timestamp cannot be changed');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', true);
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000001', 'Denied', NULL)->>'status', 'forbidden', 'non-owner chat RPC is denied');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000003', true);
SELECT is(public.create_system_chat('c2000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000003', 'Admin Chat', NULL)->>'status', 'forbidden', 'platform Admin without system Owner membership cannot create a room');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
