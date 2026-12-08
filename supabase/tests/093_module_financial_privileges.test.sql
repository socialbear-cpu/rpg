BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;




RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);
UPDATE public.game_systems SET daily_login_timezone='UTC',daily_login_rewards_enabled=true WHERE id='f4200000-0000-4000-8000-000000000001';
INSERT INTO public.daily_login_rewards(game_system_id,weekday,item_id,quantity,currency_amount) VALUES('f4200000-0000-4000-8000-000000000001',extract(isodow FROM now() AT TIME ZONE 'UTC')::int,NULL,0,1);
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.claim_daily_login_reward('f4200000-0000-4000-8000-000000000001','f4300000-0000-4000-8000-000000000001')->>'status'='claimed','seed real claim');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',jsonb_build_object('modules',jsonb_set(public.manage_system_modules('read','f4200000-0000-4000-8000-000000000001','{}')#>'{data,modules}','{daily_rewards}','false'::jsonb),'expected_revision',1))->>'status'='ok','daily module disabled');
RESET ROLE;INSERT INTO private.platform_admins(user_id) VALUES('f4100000-0000-4000-8000-000000000001');SET LOCAL ROLE authenticated;
SELECT pg_temp.require(NOT has_table_privilege('authenticated','public.daily_login_claims','DELETE'),'Admin cannot erase daily proof through Data API');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','public.character_inventory','DELETE'),'Admin cannot erase inventory through Data API');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','public.character_currency_ledger','UPDATE'),'Admin cannot rewrite financial ledger');

DO $$ BEGIN BEGIN DELETE FROM public.daily_login_claims;RAISE EXCEPTION 'Admin deleted claim proof';EXCEPTION WHEN insufficient_privilege THEN NULL;END;BEGIN DELETE FROM public.character_inventory;RAISE EXCEPTION 'Admin deleted inventory';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;

SELECT pg_temp.require(public.manage_system_modules('save','f4200000-0000-4000-8000-000000000001',jsonb_build_object('modules',jsonb_set(public.manage_system_modules('read','f4200000-0000-4000-8000-000000000001','{}')#>'{data,modules}','{daily_rewards}','true'::jsonb),'expected_revision',2))->>'status'='ok','daily module reenabled');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.claim_daily_login_reward('f4200000-0000-4000-8000-000000000001','f4300000-0000-4000-8000-000000000001')->>'status'='already_claimed','proof survives Admin deletion attempt and prevents duplicate award');
RESET ROLE;SELECT pg_temp.require((SELECT balance=1 FROM public.character_wallets WHERE character_id='f4300000-0000-4000-8000-000000000001'),'balance awarded exactly once');
ROLLBACK;
