BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;


RESET ROLE; SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO private.store_stock_adjustments(game_system_id,offer_id,item_name_snapshot,previous_stock,next_stock,created_at) VALUES
('f4200000-0000-4000-8000-000000000001',gen_random_uuid(),'Finite',null,0,now()),
('f4200000-0000-4000-8000-000000000001',gen_random_uuid(),'Unlimited',0,null,now()-interval '1 minute');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true); SET LOCAL ROLE authenticated;
CREATE TEMP TABLE legacy_history AS SELECT public.manage_store_administration('transactions','f4200000-0000-4000-8000-000000000001',NULL,'{"type":"stock_adjustment"}') result;
SELECT pg_temp.require((SELECT count(*)=2 AND bool_and(NOT row ?| ARRAY['previous_stock','next_stock']) FROM legacy_history,jsonb_array_elements(result#>'{data,transactions}') row),'legacy calls omit balances');
CREATE TEMP TABLE invalid_flags AS SELECT flag,public.manage_store_administration('transactions','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('type','stock_adjustment','include_stock_balances',flag)) result FROM(VALUES('false'::jsonb),('"true"'::jsonb),('null'::jsonb)) flags(flag);
SELECT pg_temp.require((SELECT count(*)=6 AND bool_and(NOT row ?| ARRAY['previous_stock','next_stock']) FROM invalid_flags,jsonb_array_elements(result#>'{data,transactions}') row),'false string and null flags preserve legacy format');
CREATE TEMP TABLE history AS SELECT public.manage_store_administration('transactions','f4200000-0000-4000-8000-000000000001',NULL,'{"type":"stock_adjustment","include_stock_balances":true}') result;
SELECT pg_temp.require((SELECT result#>'{data,transactions,0,previous_stock}'='null'::jsonb AND result#>'{data,transactions,0,next_stock}'='0'::jsonb FROM history),'unlimited to zero preserved');
SELECT pg_temp.require((SELECT result#>'{data,transactions,1,previous_stock}'='0'::jsonb AND result#>'{data,transactions,1,next_stock}'='null'::jsonb FROM history),'zero to unlimited preserved');
ROLLBACK;
