BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path=public,extensions;
SELECT no_plan();
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('ad100000-0000-4000-8000-000000000001','mfa-owner@test.invalid','{}'),
 ('ad100000-0000-4000-8000-000000000002','mfa-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
 ('ad200000-0000-4000-8000-000000000001','mfa-regression','MFA regression','ad100000-0000-4000-8000-000000000001');
INSERT INTO auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) VALUES
 ('ad400000-0000-4000-8000-000000000001','ad100000-0000-4000-8000-000000000001','totp','verified',now(),now());
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ad100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"ad100000-0000-4000-8000-000000000001","aal":"aal1"}',true);
SELECT is((SELECT count(*)::integer FROM public.user_profiles),0,'AAL1 cannot read application data directly');
SELECT is(public.send_direct_message('ad100000-0000-4000-8000-000000000002','Blocked')->>'status','unauthorized','AAL1 cannot bypass MFA through a privileged RPC');
SELECT throws_ok($$INSERT INTO storage.objects(bucket_id,name) VALUES('game-system-covers','ad200000-0000-4000-8000-000000000001/ad300000-0000-4000-8000-000000000001.png')$$,'42501',NULL,'AAL1 cannot upload covers');
SELECT is(public.get_my_account_status(),true,'account status remains available before MFA');
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"ad100000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT is((SELECT count(*)::integer FROM public.user_profiles),1,'AAL2 can read its own profile');
SELECT is(public.send_direct_message('ad100000-0000-4000-8000-000000000002','Allowed')->>'status','sent','AAL2 retains authorized RPC access');
SELECT lives_ok($$INSERT INTO storage.objects(bucket_id,name) VALUES('game-system-covers','ad200000-0000-4000-8000-000000000001/ad300000-0000-4000-8000-000000000001.png')$$,'AAL2 owner can upload covers');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
