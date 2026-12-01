BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('ac100000-0000-4000-8000-000000000001','security-owner@test.invalid','{}'),
 ('ac100000-0000-4000-8000-000000000002','security-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
 ('ac200000-0000-4000-8000-000000000001','security-regression','Security regression','ac100000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ac100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"ac100000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT throws_ok($$DELETE FROM public.game_systems WHERE id='ac200000-0000-4000-8000-000000000001'$$,'42501',NULL,'direct system deletion cannot skip identity confirmation');
RESET ROLE;
-- Keep later assertions independent when the baseline incorrectly deletes it.
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
 ('ac200000-0000-4000-8000-000000000001','security-regression','Security regression','ac100000-0000-4000-8000-000000000001') ON CONFLICT(id) DO NOTHING;
SET LOCAL ROLE authenticated;
SELECT is(public.manage_game_system_lifecycle('ac200000-0000-4000-8000-000000000001','delete')->>'status','email_confirmation_required','unconfirmed lifecycle RPC is rejected');
SELECT lives_ok($$UPDATE public.user_profiles SET username='security_owner' WHERE user_id=auth.uid()$$,'first username selection remains available');
SELECT lives_ok($$UPDATE public.user_profiles SET username='security_owner2' WHERE user_id=auth.uid()$$,'one username change remains available');
SELECT throws_ok($$UPDATE public.user_profiles SET username_change_used=false WHERE user_id=auth.uid()$$,'42501',NULL,'client cannot reset username allowance');
SELECT throws_ok($$UPDATE public.user_profiles SET username='security_owner3' WHERE user_id=auth.uid()$$,'23514',NULL,'a second username change is rejected');
SELECT throws_ok($$UPDATE public.user_profiles SET phone='+551100000000' WHERE user_id=auth.uid()$$,'42501',NULL,'direct phone writes cannot bypass confirmation');
SELECT is(public.update_my_account_profile('{"phone":"+551100000000"}')->>'status','email_confirmation_required','phone RPC still requires recent email confirmation');
SELECT is(public.update_my_account_profile('{"display_name":""}')->>'status','invalid_patch','direct RPC rejects empty display name');
SELECT is(public.update_my_account_profile(jsonb_build_object('bio',repeat('x',501)))->>'status','invalid_patch','direct RPC rejects oversized bio');
SELECT is(public.update_my_account_profile('{"avatar_url":"javascript:alert(1)"}')->>'status','invalid_patch','direct RPC rejects executable URLs');
SELECT is(public.update_my_account_profile('{"role":"admin"}')->>'status','invalid_patch','direct RPC rejects unknown fields');
SELECT is(public.update_my_account_profile('{"display_name":"  Updated owner  ","bio":null}')->>'status','updated','valid profile RPC remains usable');
SELECT is((SELECT display_name FROM public.user_profiles WHERE user_id=auth.uid()),'Updated owner','profile name is normalized');

RESET ROLE;
UPDATE public.users SET is_active=false WHERE id='ac100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::integer FROM public.user_profiles),0,'inactive account cannot read its profile directly');
SELECT ok(NOT private.has_system_role('ac200000-0000-4000-8000-000000000001',ARRAY['owner']),'inactive owner has no system privileges');
SELECT ok(NOT private.can_access_game_system('ac200000-0000-4000-8000-000000000001'),'inactive account cannot access public system content');
SELECT is(public.send_direct_message('ac100000-0000-4000-8000-000000000002','Should be denied')->>'status','unauthorized','inactive account cannot send messages through direct RPC');
SELECT is(public.get_my_account_status(),false,'inactive status remains available for recovery');
SELECT is(public.get_my_account_settings()->>'is_active','false','inactive AAL2 account can load its recovery screen');
SELECT is(public.get_my_account_settings()->'owned_systems','[]'::jsonb,'inactive recovery screen reveals no system data');
SELECT is(public.set_my_account_active(true)->>'status','email_confirmation_required','reactivation still requires confirmation');
SELECT set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub','ac100000-0000-4000-8000-000000000001','aal','aal2','email','security-owner@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,true);
SELECT is(public.set_my_account_active(true)->>'status','activated','confirmed account can reactivate');
SELECT is(public.manage_game_system_lifecycle('ac200000-0000-4000-8000-000000000001','delete')->>'status','deleted','confirmed owner can use the lifecycle RPC');

RESET ROLE;
SELECT ok(NOT has_function_privilege('anon','public.sync_auth_user_to_app_user()','EXECUTE'),'Auth trigger is not an anonymous RPC');
SELECT * FROM finish();
ROLLBACK;
