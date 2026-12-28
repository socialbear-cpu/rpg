BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'events-owner@example.test', '{}'),
  ('a1000000-0000-4000-8000-000000000002', 'events-member@example.test', '{}'),
  ('a1000000-0000-4000-8000-000000000003', 'events-admin@example.test', '{}');

INSERT INTO public.game_systems (id, slug, name, owner_user_id)
VALUES ('a2000000-0000-4000-8000-000000000001', 'events-system', 'Events System', 'a1000000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships (user_id, game_system_id, role)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'owner'),
  ('a1000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'user')
ON CONFLICT (user_id, game_system_id) DO UPDATE SET role = EXCLUDED.role;
INSERT INTO private.platform_admins (user_id)
VALUES ('a1000000-0000-4000-8000-000000000003');

SELECT has_table('public', 'game_system_events', 'system events table exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.game_system_events'::regclass), 'system events has RLS enabled');
SELECT ok(has_column_privilege('authenticated', 'public.game_system_events','title', 'SELECT') AND NOT has_column_privilege('authenticated','public.game_system_events','location_id','SELECT'), 'readable event columns retain RLS while locality identity is RPC-only');
SELECT ok(NOT has_table_privilege('anon', 'public.game_system_events', 'SELECT'), 'anonymous cannot read events');
SELECT ok(NOT has_column_privilege('authenticated', 'public.game_system_events', 'title', 'UPDATE'), 'event writes are RPC-only');
SELECT ok(NOT has_column_privilege('authenticated', 'public.game_system_events', 'game_system_id', 'UPDATE'), 'authenticated cannot move an event to another system');

CREATE TEMP TABLE event_test_ids (id uuid);
GRANT SELECT, INSERT ON event_test_ids TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
INSERT INTO event_test_ids SELECT(public.manage_system_event('save_legacy','a2000000-0000-4000-8000-000000000001',NULL,'{"title":"Sessão zero","description":null,"starts_at":"2026-12-12T18:00Z","ends_at":"2026-12-12T20:00Z"}')#>>'{data,event,id}')::uuid;
SELECT is(public.manage_system_event('save_legacy','a2000000-0000-4000-8000-000000000001',(SELECT id FROM event_test_ids),'{"title":"Sessão inicial","description":null,"starts_at":"2026-12-12T18:00Z","ends_at":"2026-12-12T20:00Z","expected_revision":1}')->>'status','ok','Owner updates event through revision-aware RPC');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT is((SELECT count(*) FROM public.game_system_events WHERE game_system_id = 'a2000000-0000-4000-8000-000000000001'), 1::bigint, 'system member can read event');
SELECT throws_ok($$INSERT INTO public.game_system_events (game_system_id, title, starts_at, ends_at) VALUES ('a2000000-0000-4000-8000-000000000001', 'Unauthorized', '2026-12-12 18:00:00+00', '2026-12-12 20:00:00+00')$$, '42501', NULL, 'system member cannot create events');
SELECT throws_ok($$UPDATE public.game_system_events SET title='Stolen' WHERE id=(SELECT id FROM event_test_ids)$$,'42501',NULL,'raw update denied');
SELECT throws_ok($$DELETE FROM public.game_system_events WHERE id=(SELECT id FROM event_test_ids)$$,'42501',NULL,'raw delete denied');
SELECT is((SELECT title FROM public.game_system_events WHERE id = (SELECT id FROM event_test_ids)), 'Sessão inicial', 'member cannot update or delete events');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT is(public.manage_system_event('save_legacy','a2000000-0000-4000-8000-000000000001',(SELECT id FROM event_test_ids),'{"title":"Sessão inicial","description":"Owner edit","starts_at":"2026-12-12T18:00Z","ends_at":"2026-12-12T20:00Z","expected_revision":2}')->>'status','forbidden','global admin needs campaign membership');
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT is(public.manage_system_event('save_legacy','a2000000-0000-4000-8000-000000000001',(SELECT id FROM event_test_ids),'{"title":"Sessão inicial","description":"Owner edit","starts_at":"2026-12-12T18:00Z","ends_at":"2026-12-12T20:00Z","expected_revision":2}')->>'status','ok','owner updates via RPC');
SELECT is((SELECT description FROM public.game_system_events WHERE id=(SELECT id FROM event_test_ids)),'Owner edit','Owner update persists');
SELECT is(public.manage_system_event('delete','a2000000-0000-4000-8000-000000000001',(SELECT id FROM event_test_ids),'{"expected_revision":3}')->>'status','conflict','edited event history prevents physical deletion');
SELECT is(public.manage_system_event('cancel','a2000000-0000-4000-8000-000000000001',(SELECT id FROM event_test_ids),'{"expected_revision":3}')->>'status','ok','Owner cancels preserving edited event');
SELECT is((SELECT status FROM public.game_system_events WHERE id=(SELECT id FROM event_test_ids)),'cancelled','cancel preserves event identity');
SELECT is(public.manage_system_event('delete','a2000000-0000-4000-8000-000000000001',(public.manage_system_event('save_legacy','a2000000-0000-4000-8000-000000000001',NULL,'{"title":"Sem vínculos","description":null,"starts_at":"2026-12-12T18:00Z","ends_at":"2026-12-12T20:00Z"}')#>>'{data,event,id}')::uuid,'{"expected_revision":1}')->>'status','ok','Owner can delete unused unedited occurrence');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
