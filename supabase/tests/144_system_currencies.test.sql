BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();

INSERT INTO auth.users(id,email) VALUES
 ('81000000-0000-4000-8000-000000000001','currency-owner@example.test'),
 ('81000000-0000-4000-8000-000000000002','currency-player@example.test');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,currency_name) VALUES
 ('82000000-0000-4000-8000-000000000001','currency-home','Currency Home','81000000-0000-4000-8000-000000000001','Credits'),
 ('82000000-0000-4000-8000-000000000002','currency-away','Currency Away','81000000-0000-4000-8000-000000000001','Coins');
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES
 ('83000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000001','Trader');
INSERT INTO public.game_system_memberships(game_system_id,user_id,role,status)
VALUES ('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','user','active')
ON CONFLICT (game_system_id,user_id) DO UPDATE SET status='active';
UPDATE public.character_wallets SET balance=10.25 WHERE character_id='83000000-0000-4000-8000-000000000001';
INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,currency_name_snapshot)
VALUES ('83000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',10.25,10.25,'daily_login',
 '84000000-0000-4000-8000-000000000001','Old Credits');

SELECT set_config('currency_tests.primary', (SELECT id::text FROM private.system_currencies WHERE game_system_id='82000000-0000-4000-8000-000000000001'), true);
SELECT set_config('currency_tests.foreign', (SELECT id::text FROM private.system_currencies WHERE game_system_id='82000000-0000-4000-8000-000000000002'), true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
RESET ROLE;
UPDATE public.game_systems SET currency_name='Legacy rename' WHERE id='82000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','currency',
 '{"code":"primary","name":"Stale editor","symbol":"C","image_url":null,"precision":2,"active":true,"expected_revision":1}')->>'status',
 'conflict','Legacy metadata edits void stale currency revisions');
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','currency',
 '{"code":"primary","name":"New Credits","symbol":"C","image_url":null,"precision":2,"active":true,"expected_revision":2}')->>'revision',
 '3','Primary edit increments the revision once');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001') #>> '{currencies,0,name}',
 'New Credits','Primary catalog projects current legacy settings');
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','currency',
 '{"code":"ruby","name":"Rubies","symbol":"R","image_url":null,"precision":3,"active":true,"expected_revision":0}')->>'status','ok','Owner creates currency');
SELECT set_config('currency_tests.ruby', read_system_currencies('82000000-0000-4000-8000-000000000001') #>> '{currencies,1,id}', true);
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','rate',jsonb_build_object(
 'from_currency_id',current_setting('currency_tests.primary'),'to_currency_id',current_setting('currency_tests.foreign'),
 'rate','2.5','active',true,'expected_revision',0))->>'status','not_found','Cannot link currencies across systems');
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','rate',jsonb_build_object(
 'from_currency_id',current_setting('currency_tests.primary'),'to_currency_id',current_setting('currency_tests.ruby'),
 'rate','1.23456','active',true,'expected_revision',0))->>'status','ok','Owner sets directional rate');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001')->>'status',
 'not_found','System owner cannot use private wallet endpoint for another member');
SELECT set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000002')->>'status','forbidden','Public discovery does not expose currencies to nonmembers');
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','currency','{}')->>'status','forbidden','Player cannot configure currencies');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001') #>> '{currencies,0,balance}',
 '10.25','Primary balance comes from legacy wallet');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001') #>> '{entries,0,currency_name_snapshot}',
 'Old Credits','Primary history preserves historical name');
SELECT set_config('currency_tests.exchange',jsonb_build_object('request_id','85000000-0000-4000-8000-000000000001',
 'from_currency_id',current_setting('currency_tests.primary'),'to_currency_id',current_setting('currency_tests.ruby'),
 'amount','2.35','rate_revision',1)::text,true);
SELECT is(exchange_character_currency('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.exchange')::jsonb || '{"amount":"2.351"}')->>'status','invalid_amount','Source precision enforced without rounding');
SELECT is(exchange_character_currency('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.exchange')::jsonb || '{"rate_revision":2}')->>'status','conflict','Stale quote rejected');
SELECT set_config('currency_tests.receipt',exchange_character_currency('82000000-0000-4000-8000-000000000001',
 '83000000-0000-4000-8000-000000000001',current_setting('currency_tests.exchange')::jsonb)::text,true);
SELECT is(current_setting('currency_tests.receipt')::jsonb->>'credited','2.901','Credit truncated exactly to target precision');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.ruby')::uuid) #>> '{entries,0,amount}','2.901','Secondary history filtered by currency');
SELECT is(exchange_character_currency('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.exchange')::jsonb || '{"amount":"2.34"}')->>'status','idempotency_conflict','Changed replay rejected');
SELECT set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
SELECT is(configure_system_currency('82000000-0000-4000-8000-000000000001','currency',
 '{"code":"ruby","name":"Ancient Rubies","symbol":"R","image_url":null,"precision":3,"active":false,"expected_revision":1}')->>'status',
 'ok','Owner can deactivate and rename currency');
SELECT set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
SELECT is(exchange_character_currency('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.exchange')::jsonb),current_setting('currency_tests.receipt')::jsonb,'Replay survives deactivation');
SELECT is(exchange_character_currency('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.exchange')::jsonb || '{"request_id":"85000000-0000-4000-8000-000000000002"}')->>'status','unavailable','Inactive currency rejects new exchange');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001') #>> '{currencies,1,balance}',
 '2.901','Inactive currency preserves balance');
SELECT is(read_system_currencies('82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',
 current_setting('currency_tests.ruby')::uuid) #>> '{entries,0,currency_name_snapshot}','Rubies','Rename preserves ledger snapshots');
RESET ROLE;
SELECT is((SELECT balance FROM public.character_wallets WHERE character_id='83000000-0000-4000-8000-000000000001'),7.90::numeric,'Legacy wallet debited once');
SELECT is((SELECT count(*) FROM public.character_currency_ledger WHERE character_id='83000000-0000-4000-8000-000000000001'),2::bigint,'Legacy ledger includes conversion and original deposit');
SELECT * FROM finish();
ROLLBACK;
