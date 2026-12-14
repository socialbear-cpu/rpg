BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
SELECT plan(5);
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
('80000000-0000-4000-8000-000000000001', 'popup-a@example.test', '{}'),
('80000000-0000-4000-8000-000000000002', 'popup-b@example.test', '{}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000001', true);
SELECT ok(NOT public.take_daily_login_popup(), 'an account without an eligible character does not consume the display');
RESET ROLE;
INSERT INTO public.game_systems (id, slug, name, daily_login_rewards_enabled)
VALUES ('80000000-0000-4000-8000-000000000003', 'legacy-popup-system', 'Legacy popup system', true);
INSERT INTO public.characters (user_id, game_system_id, character_name) VALUES
('80000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000003', 'Player A'),
('80000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000003', 'Player B');
SET LOCAL ROLE authenticated;
SELECT ok(public.take_daily_login_popup(), 'first display is allowed');
SELECT ok(NOT public.take_daily_login_popup(), 'another session cannot display again today');
SELECT set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000002', true);
SELECT ok(public.take_daily_login_popup(), 'another account has an independent daily display');
RESET ROLE;
UPDATE public.daily_login_popup_views SET viewed_on = viewed_on - 1;
SET LOCAL ROLE authenticated;
SELECT ok(public.take_daily_login_popup(), 'the following day allows another display');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
