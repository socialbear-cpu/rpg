BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

SELECT has_table('public', 'game_system_memberships', 'system roles are stored per user and system');
SELECT has_table('private', 'platform_admins', 'global Admin assignments are kept in the private schema');
SELECT has_function('private', 'is_platform_admin', ARRAY[]::text[], 'global role helper uses the authenticated identity');
SELECT has_function('private', 'has_system_role', ARRAY['uuid', 'text[]'], 'system role helper uses the authenticated identity');

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('26000000-0000-4000-8000-000000000001', 'hierarchy-owner@example.test', '{}'),
  ('26000000-0000-4000-8000-000000000002', 'hierarchy-mod@example.test', '{}'),
  ('26000000-0000-4000-8000-000000000003', 'hierarchy-player@example.test', '{}'),
  ('26000000-0000-4000-8000-000000000004', 'hierarchy-admin@example.test', '{}');

INSERT INTO public.game_systems (id, slug, name, owner_user_id)
VALUES ('36000000-0000-4000-8000-000000000001', 'hierarchy-system', 'Hierarchy System',
        '26000000-0000-4000-8000-000000000001');
INSERT INTO public.game_systems (id, slug, name, owner_user_id, is_public, access_password_hash)
VALUES ('36000000-0000-4000-8000-000000000003', 'hierarchy-other-system', 'Other Hierarchy System',
        '26000000-0000-4000-8000-000000000002', false,
        extensions.crypt('hierarchy fixture password', extensions.gen_salt('bf', 4)));

INSERT INTO public.chats (id, game_system_id, owner_user_id, name)
VALUES ('46000000-0000-4000-8000-000000000001',
        '36000000-0000-4000-8000-000000000001',
        '26000000-0000-4000-8000-000000000004', 'Hierarchy Chat');
INSERT INTO public.game_system_memberships (user_id, game_system_id, role)
VALUES ('26000000-0000-4000-8000-000000000002',
        '36000000-0000-4000-8000-000000000001', 'user');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000003","aal":"aal2"}', true);
INSERT INTO public.characters (id, user_id, game_system_id, character_name)
VALUES ('56000000-0000-4000-8000-000000000001',
        '26000000-0000-4000-8000-000000000003',
        '36000000-0000-4000-8000-000000000001', 'Hierarchy Player');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000003","aal":"aal2"}', true);
SELECT throws_ok(
  $$INSERT INTO public.game_systems (id, slug, name, owner_user_id)
    VALUES ('36000000-0000-4000-8000-000000000002', 'hierarchy-created', 'Created System',
            '26000000-0000-4000-8000-000000000004')$$,
  '42501', NULL, 'direct system creation cannot spoof another owner'
);
SELECT is(public.create_game_system_with_metadata(
  'Created System', NULL,
  '{"version":1,"steps":[{"key":"step_1","label":"Ficha","position":0,"components":[]}]}'::jsonb,
  ARRAY['text']::text[], ARRAY[]::text[]
)->>'status', 'created', 'system creation uses the guarded RPC');
RESET ROLE;

SELECT is(
  (SELECT role FROM public.game_system_memberships
   WHERE user_id = '26000000-0000-4000-8000-000000000003'
     AND game_system_id = (SELECT id FROM public.game_systems WHERE name = 'Created System')),
  'owner',
  'the guarded RPC assigns Owner to its authenticated creator'
);

INSERT INTO private.platform_admins (user_id)
VALUES ('26000000-0000-4000-8000-000000000004');

SELECT is(
  (SELECT role FROM public.game_system_memberships
   WHERE user_id = '26000000-0000-4000-8000-000000000001'
     AND game_system_id = '36000000-0000-4000-8000-000000000001'),
  'owner',
  'legacy owner assignment is represented as an Owner membership'
);
SELECT is(
  (SELECT role FROM public.game_system_memberships
   WHERE user_id = '26000000-0000-4000-8000-000000000003'
     AND game_system_id = '36000000-0000-4000-8000-000000000001'),
  'user',
  'a character owner receives the basic User role in that system'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000001","aal":"aal2"}', true);
SELECT ok(
  private.has_system_role('36000000-0000-4000-8000-000000000001', ARRAY['owner']),
  'Owner role is scoped to the authenticated user and selected system'
);
INSERT INTO public.abilities (id, game_system_id, slug, name)
VALUES ('76000000-0000-4000-8000-000000000001',
        '36000000-0000-4000-8000-000000000001', 'hierarchy-ability', 'Hierarchy Ability');
INSERT INTO public.items (id, game_system_id, slug, name)
VALUES ('46000000-0000-4000-8000-000000000002',
        '36000000-0000-4000-8000-000000000001', 'hierarchy-item', 'Hierarchy Item');
INSERT INTO public.products (id, game_system_id, item_id)
VALUES ('76000000-0000-4000-8000-000000000002',
        '36000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-000000000002');
SELECT throws_ok(
  $$INSERT INTO public.store_products (game_system_id, product_id, price)
    VALUES ('36000000-0000-4000-8000-000000000001', '76000000-0000-4000-8000-000000000002', 10)$$,
  '42501', NULL, 'Owner cannot insert offers directly'
);
SELECT is(
  public.set_game_system_store_offer_field(
    '36000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-000000000002', 'price', '10'
  )->>'status', 'updated', 'Owner can create an offer through the guarded RPC'
);
SELECT is(
  public.set_system_moderator(
    '36000000-0000-4000-8000-000000000001',
    '26000000-0000-4000-8000-000000000002',
    true
  ) ->> 'status',
  'updated',
  'Owner can grant Mod to an existing member of the same system'
);
SELECT is(
  public.set_system_moderator(
    '36000000-0000-4000-8000-000000000001',
    '26000000-0000-4000-8000-000000000001',
    false
  ) ->> 'status',
  'invalid_member',
  'Owner cannot remove or edit an Owner through the Mod RPC'
);
SELECT throws_ok(
  $$INSERT INTO public.game_system_memberships (user_id, game_system_id, role)
    VALUES ('26000000-0000-4000-8000-000000000001',
            '36000000-0000-4000-8000-000000000001', 'admin')$$,
  '42501',
  NULL,
  'authenticated users cannot directly assign system roles'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000002","aal":"aal2"}', true);
SELECT ok(
  private.has_system_role('36000000-0000-4000-8000-000000000001', ARRAY['mod']),
  'the selected system recognizes the assigned Mod'
);
SELECT is(
  public.set_system_moderator(
    '36000000-0000-4000-8000-000000000001',
    '26000000-0000-4000-8000-000000000003',
    true
  ) ->> 'status',
  'not_owner',
  'Mod cannot grant another user the Mod role'
);
SELECT is(
  public.set_system_moderator(
    '36000000-0000-4000-8000-000000000001',
    '26000000-0000-4000-8000-000000000003',
    true
  ) ->> 'status',
  'not_owner',
  'Owner of another system cannot manage this system membership'
);
SELECT is(
  public.set_game_system_store_offer_field(
    '36000000-0000-4000-8000-000000000001', '46000000-0000-4000-8000-000000000002', 'price', '0'
  )->>'status', 'not_owner', 'Mod cannot change an offer in a system they do not own'
);
INSERT INTO public.items (id, game_system_id, slug, name)
VALUES ('46000000-0000-4000-8000-000000000003',
        '36000000-0000-4000-8000-000000000003', 'private-item', 'Private Item');
SELECT is(
  public.set_game_system_store_offer_field(
    '36000000-0000-4000-8000-000000000003', '46000000-0000-4000-8000-000000000003', 'price', '20'
  )->>'status', 'updated', 'the same user can create offers in the private system they own'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000003","aal":"aal2"}', true);
SELECT is(
  public.set_system_moderator(
    '36000000-0000-4000-8000-000000000001',
    '26000000-0000-4000-8000-000000000002',
    false
  ) ->> 'status',
  'not_owner',
  'User cannot remove a Mod'
);
SELECT is(
  (SELECT count(*) FROM public.items WHERE id = '46000000-0000-4000-8000-000000000002'),
  1::bigint,
  'a basic system User can read active system content'
);
SELECT is(
  (SELECT price FROM public.store_products WHERE product_id = '76000000-0000-4000-8000-000000000002'),
  10::numeric,
  'a system User can read its offer and the rejected Mod update leaves the price unchanged'
);
SELECT is(
  (SELECT count(*) FROM public.store_products WHERE game_system_id = '36000000-0000-4000-8000-000000000003'),
  0::bigint,
  'a User outside the private system cannot read its offers'
);
SELECT throws_ok(
  $$INSERT INTO public.items (game_system_id, slug, name)
    VALUES ('36000000-0000-4000-8000-000000000001', 'user-item', 'User Item')$$,
  '42501',
  NULL,
  'a basic system User cannot create system content'
);
SELECT is(
  (SELECT count(*) FROM public.chats WHERE id = '46000000-0000-4000-8000-000000000001'),
  0::bigint,
  'a user outside the chat cannot read it'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000004","aal":"aal2"}', true);
SELECT is(
  (SELECT count(*) FROM public.users),
  4::bigint,
  'a global Admin can read every app user'
);
SELECT is(
  (SELECT count(*) FROM public.store_products WHERE game_system_id = '36000000-0000-4000-8000-000000000003'),
  1::bigint,
  'a global Admin can read a private store listing across systems'
);
INSERT INTO public.items (id, game_system_id, slug, name)
VALUES ('46000000-0000-4000-8000-000000000004',
        '36000000-0000-4000-8000-000000000003', 'admin-item', 'Admin Item');
SELECT is(
  (SELECT count(*) FROM public.items WHERE id = '46000000-0000-4000-8000-000000000004'),
  1::bigint,
  'a global Admin can write app content in a system they do not own'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"26000000-0000-4000-8000-000000000004","aal":"aal2"}', true);
SELECT ok(private.is_platform_admin(), 'a trusted platform Admin is recognized globally');
SELECT ok(
  private.has_system_role('36000000-0000-4000-8000-000000000001', ARRAY['owner']),
  'global Admin passes checks for a system they do not own'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
