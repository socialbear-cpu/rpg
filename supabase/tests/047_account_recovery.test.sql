BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path=public,extensions;
SELECT no_plan();
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('af700000-0000-4000-8000-000000000001','recovery@test.invalid','{}');
INSERT INTO auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) VALUES
 ('af710000-0000-4000-8000-000000000001','af700000-0000-4000-8000-000000000001','totp','verified',now(),now());
UPDATE public.users SET is_active=false WHERE id='af700000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','af700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"af700000-0000-4000-8000-000000000001","aal":"aal1"}',true);
SELECT is(public.get_my_account_settings(),NULL::jsonb,'recovery details require the second factor');
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"af700000-0000-4000-8000-000000000001","aal":"aal2","email":"recovery@test.invalid"}',true);
SELECT is(public.get_my_account_settings()->>'is_active','false','inactive AAL2 session can load recovery');
SELECT is(public.get_my_account_settings()->'profile','{"username":null,"display_name":"Conta desativada","phone":null}'::jsonb,'inactive response contains only a recovery placeholder');
SELECT is(public.get_my_account_settings()->'owned_systems','[]'::jsonb,'recovery does not expose game systems');
SELECT is((SELECT count(*)::integer FROM public.user_profiles),0,'recovery does not reopen direct profile access');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
