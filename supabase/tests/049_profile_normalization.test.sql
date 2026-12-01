BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path=public,extensions;
SELECT no_plan();
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('af900000-0000-4000-8000-000000000001','profile-normalization@test.invalid',jsonb_build_object('display_name',repeat('x',1000))),
 ('af900000-0000-4000-8000-000000000002','profile-fallback@test.invalid',jsonb_build_object('display_name',E'\t\n'));
SELECT ok((SELECT length(display_name) BETWEEN 1 AND 80 FROM public.user_profiles WHERE user_id='af900000-0000-4000-8000-000000000001'),'provider signup cannot create an oversized profile name');
SELECT ok((SELECT display_name !~ '^[[:space:]]*$' FROM public.user_profiles WHERE user_id='af900000-0000-4000-8000-000000000002'),'provider signup has a valid fallback for a blank name');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','af900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"af900000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT is(public.update_my_account_profile(jsonb_build_object('display_name',E'\t\n'))->>'status','invalid_patch','direct profile RPC rejects whitespace-only names');
SELECT is(public.update_my_account_profile(jsonb_build_object('interests',jsonb_build_array(E'\t\n')))->>'status','invalid_patch','direct profile RPC rejects whitespace-only interests');
SELECT is(public.update_my_account_profile(jsonb_build_object('display_name',U&'\00A0\2003'))->>'status','invalid_patch','Unicode trim behavior agrees with the API');
SELECT is(public.update_my_account_profile(jsonb_build_object('display_name',E'\t Name \n'))->>'status','updated','valid padded name remains supported');
SELECT is((SELECT display_name FROM public.user_profiles WHERE user_id=auth.uid()),'Name','normalized name matches the API');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
