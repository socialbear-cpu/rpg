BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path=public,extensions;
SELECT no_plan();
CREATE FUNCTION pg_temp.require(p_ok BOOLEAN,p_message TEXT) RETURNS TEXT LANGUAGE plpgsql AS $assert$
BEGIN IF p_ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%',p_message; END IF; RETURN extensions.ok(p_ok,p_message); END;
$assert$;
SELECT pg_temp.require((SELECT count(*)=3 FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('voice_tables','voice_table_tokens','system_lobby_messages')
 AND policyname='account_must_be_active' AND permissive='RESTRICTIVE'),'all voice tables need active/MFA restrictive policies');
SELECT pg_temp.require((SELECT count(*)=3 FROM pg_trigger WHERE tgrelid IN
 ('public.voice_tables'::regclass,'public.voice_table_tokens'::regclass,'public.system_lobby_messages'::regclass)
 AND tgname='meter_application_write' AND NOT tgisinternal),'all voice writes need effect triggers');
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('da100000-0000-4000-8000-000000000001','phase1-voice@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
 ('da200000-0000-4000-8000-000000000001','phase1-voice-boundary-test','Boundary fixture','da100000-0000-4000-8000-000000000001',ARRAY['voice']);
INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES
 ('da300000-0000-4000-8000-000000000001','da100000-0000-4000-8000-000000000001','da200000-0000-4000-8000-000000000001','Fixture','active');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','da100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"da100000-0000-4000-8000-000000000001","aal":"aal1"}',true);
SELECT pg_temp.require(public.voice_lobby('lobby','da200000-0000-4000-8000-000000000001','da300000-0000-4000-8000-000000000001')->>'status'='ok','AAL1 works without verified MFA');
SELECT pg_temp.require(public.voice_lobby('send_lobby','da200000-0000-4000-8000-000000000001','da300000-0000-4000-8000-000000000001',NULL,'{"content":"Synthetic regression message"}')->>'status'='ok','voice message can be sent');
RESET ROLE;
SELECT pg_temp.require((SELECT request_count=1 FROM private.request_quotas WHERE user_id='da100000-0000-4000-8000-000000000001' AND bucket='messages'),'first voice message consumes its message allowance');
SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM private.request_quotas WHERE user_id='da100000-0000-4000-8000-000000000001' AND bucket='mutations'),'voice message does not consume mutation allowance');
SET LOCAL ROLE authenticated;
SELECT set_config('rpg.test_voice_room',(public.voice_lobby('create','da200000-0000-4000-8000-000000000001','da300000-0000-4000-8000-000000000001',NULL,'{"name":"Boundary table","max_players":2}')->'table'->'chat'->>'id'),true);
SELECT pg_temp.require(current_setting('rpg.test_voice_room',true) IS NOT NULL,'owner can create voice table');
SELECT pg_temp.require(public.voice_lobby('join','da200000-0000-4000-8000-000000000001','da300000-0000-4000-8000-000000000001',current_setting('rpg.test_voice_room')::uuid)->>'status'='ok','owner can join table');
SELECT pg_temp.require(public.voice_lobby('roll','da200000-0000-4000-8000-000000000001','da300000-0000-4000-8000-000000000001',current_setting('rpg.test_voice_room')::uuid,'{"faces":20,"quantity":1,"modifier":0}')->>'status'='ok','shared roll remains functional');
DO $marker$
BEGIN
 BEGIN
  UPDATE public.user_profiles SET username_change_used=false WHERE user_id='da100000-0000-4000-8000-000000000001';
 EXCEPTION WHEN insufficient_privilege THEN RETURN;
 END;
 RAISE EXCEPTION 'profile internal marker must not be directly editable';
END;
$marker$;
RESET ROLE;
SELECT pg_temp.require((SELECT request_count=1 FROM private.request_quotas WHERE user_id='da100000-0000-4000-8000-000000000001' AND bucket='messages'),'message helper and triggers share one allowance per transaction');
SELECT pg_temp.require((SELECT request_count=1 FROM private.request_quotas WHERE user_id='da100000-0000-4000-8000-000000000001' AND bucket='mutations'),'mutation helper and triggers share one allowance per transaction');
SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM private.voice_lobby_rate_limits WHERE user_id='da100000-0000-4000-8000-000000000001'),'legacy voice counter is no longer consumed');
INSERT INTO auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) VALUES
 ('da400000-0000-4000-8000-000000000001','da100000-0000-4000-8000-000000000001','totp','verified',now(),now());
SET LOCAL ROLE authenticated;
SELECT pg_temp.require((SELECT count(*)=0 FROM public.voice_tables),'verified-factor account cannot read voice tables at AAL1');
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"da100000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT pg_temp.require((SELECT count(*)=1 FROM public.voice_tables),'AAL2 restores authorized table access');
RESET ROLE;
UPDATE public.users SET is_active=false WHERE id='da100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.require((SELECT count(*)=0 FROM public.voice_tables),'inactive account cannot read voice tables even at AAL2');
RESET ROLE;
SELECT pg_temp.require(NOT has_function_privilege('anon','public.voice_lobby(text,uuid,uuid,uuid,jsonb)','EXECUTE'),'anonymous voice RPC remains denied');
SELECT * FROM finish(true);
ROLLBACK;
SELECT 'voice boundary regression passed; synthetic fixtures rolled back' AS verification;
