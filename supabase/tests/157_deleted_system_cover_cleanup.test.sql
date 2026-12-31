BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
    ('c1000000-0000-4000-8000-000000000001', 'lifecycle-owner@example.test', '{}'),
    ('c1000000-0000-4000-8000-000000000002', 'lifecycle-player@example.test', '{}');

INSERT INTO public.game_systems (id, slug, name, owner_user_id)
VALUES ('c2000000-0000-4000-8000-000000000001', 'lifecycle-test-system', 'Lifecycle Test System', 'c1000000-0000-4000-8000-000000000001');
UPDATE public.game_systems SET cover_image_path = 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp' WHERE id = 'c2000000-0000-4000-8000-000000000001';
INSERT INTO storage.objects (bucket_id, name) VALUES
    ('game-system-covers', 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp'),
    ('game-system-covers', 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000002.webp');

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'aal', 'aal2',
    'sub', 'c1000000-0000-4000-8000-000000000001',
    'email', 'lifecycle-owner@example.test',
    'amr', jsonb_build_array(jsonb_build_object('method', 'magiclink', 'timestamp', floor(extract(epoch FROM now()))::bigint))
)::text, true);
SAVEPOINT before_removal;
SELECT public.manage_game_system_lifecycle('c2000000-0000-4000-8000-000000000001', 'delete');
ROLLBACK TO before_removal;
RESET ROLE;
SELECT is((SELECT count(*) FROM private.deleted_system_covers WHERE path = 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp'), 0::bigint, 'Rollback leaves no cleanup grant');
SELECT is((SELECT cover_image_path FROM public.game_systems WHERE id = 'c2000000-0000-4000-8000-000000000001'), 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp', 'Rollback preserves the reference');
SET LOCAL ROLE authenticated;
SELECT is(public.manage_game_system_lifecycle('c2000000-0000-4000-8000-000000000001', 'delete')->>'status', 'deleted', 'Deletion commits cleanup permission');
SELECT is((SELECT count(*) FROM storage.objects WHERE name LIKE 'c2000000-0000-4000-8000-000000000001/%'), 1::bigint, 'Only the exact cover is readable');
SELECT throws_ok($$INSERT INTO private.deleted_system_covers VALUES ('fake', auth.uid(), now())$$, '42501', NULL, 'Clients cannot grant themselves cleanup');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'aal', 'aal2',
    'sub', 'c1000000-0000-4000-8000-000000000002',
    'email', 'lifecycle-player@example.test',
    'amr', jsonb_build_array(jsonb_build_object('method', 'magiclink', 'timestamp', floor(extract(epoch FROM now()))::bigint))
)::text, true);
SELECT is((SELECT count(*) FROM storage.objects WHERE name = 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp'), 0::bigint, 'Another account cannot access the deleted cover');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'aal', 'aal2',
    'sub', 'c1000000-0000-4000-8000-000000000001',
    'email', 'lifecycle-owner@example.test',
    'amr', jsonb_build_array(jsonb_build_object('method', 'magiclink', 'timestamp', floor(extract(epoch FROM now()))::bigint))
)::text, true);
SAVEPOINT before_cleanup;
WITH removed AS (DELETE FROM storage.objects WHERE name LIKE 'c2000000-0000-4000-8000-000000000001/%' RETURNING name)
SELECT is((SELECT name FROM removed), 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp', 'Storage can delete only the authorized cover');
ROLLBACK TO before_cleanup;
RESET ROLE;
UPDATE private.deleted_system_covers SET expires_at = now() - interval '1 minute' WHERE path = 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp';
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM storage.objects WHERE name = 'c2000000-0000-4000-8000-000000000001/b3000000-0000-4000-8000-000000000001.webp'), 0::bigint, 'Expired grant is ignored');
SELECT * FROM finish();
ROLLBACK;
