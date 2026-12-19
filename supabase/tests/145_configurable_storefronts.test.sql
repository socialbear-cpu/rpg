BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();

INSERT INTO auth.users(id,email) VALUES
 ('91000000-0000-4000-8000-000000000001','storefront-owner@example.test'),
 ('91000000-0000-4000-8000-000000000002','storefront-player@example.test');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,currency_name) VALUES
 ('92000000-0000-4000-8000-000000000001','storefront-home','Storefront Home','91000000-0000-4000-8000-000000000001','Credits'),
 ('92000000-0000-4000-8000-000000000002','storefront-away','Storefront Away','91000000-0000-4000-8000-000000000001','Coins');
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES
 ('93000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000002','92000000-0000-4000-8000-000000000001','Merchant');
INSERT INTO public.game_system_memberships(game_system_id,user_id,role,status)
 VALUES ('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000002','user','active')
 ON CONFLICT (game_system_id,user_id) DO UPDATE SET status='active';
INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES
 ('94000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','Harbor'),
 ('94000000-0000-4000-8000-000000000002','92000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000001','Foreign Harbor');
INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter)
 VALUES ('94000000-0000-4000-8000-000000000001','user',true,true)
 ON CONFLICT (chat_id,role) DO UPDATE SET can_view=true,can_enter=true;
INSERT INTO public.items(id,game_system_id,slug,name) VALUES
 ('95000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','rope','Rope'),
 ('95000000-0000-4000-8000-000000000002','92000000-0000-4000-8000-000000000002','foreign-rope','Foreign Rope');
UPDATE public.character_wallets SET balance=20 WHERE character_id='93000000-0000-4000-8000-000000000001';

CREATE FUNCTION pg_temp.actor(p_actor INTEGER) RETURNS TEXT LANGUAGE sql AS $$
 SELECT set_config('request.jwt.claims', jsonb_build_object('role','authenticated','aal','aal2',
  'sub','91000000-0000-4000-8000-00000000000' || p_actor::TEXT)::TEXT, true);
$$;
CREATE FUNCTION pg_temp.config(p_action TEXT, p_data JSONB) RETURNS JSONB LANGUAGE sql AS $$
 SELECT public.configure_system_storefront('92000000-0000-4000-8000-000000000001',p_action,p_data);
$$;
CREATE FUNCTION pg_temp.browse() RETURNS JSONB LANGUAGE sql AS $$
 SELECT public.read_system_storefronts('92000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001');
$$;
CREATE FUNCTION pg_temp.buy(p_key TEXT,p_request INTEGER,p_qty INTEGER,p_rev INTEGER,p_price TEXT,p_currency TEXT) RETURNS JSONB LANGUAGE sql AS $$
 SELECT public.purchase_storefront_offer('92000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001',
  current_setting('storefront_tests.' || p_key)::UUID, ('96000000-0000-4000-8000-00000000000' || p_request::TEXT)::UUID,
  p_qty,p_rev,p_price,current_setting('storefront_tests.' || p_currency)::UUID);
$$;
SELECT set_config('storefront_tests.primary', (SELECT id::TEXT FROM private.system_currencies
 WHERE game_system_id='92000000-0000-4000-8000-000000000001'),true);
SELECT set_config('storefront_tests.foreign', (SELECT id::TEXT FROM private.system_currencies
 WHERE game_system_id='92000000-0000-4000-8000-000000000002'),true);

SET LOCAL ROLE authenticated;
SELECT pg_temp.actor(1);
SELECT is(pg_temp.config('store',
 '{"id":null,"name":"Wrong shore","description":"","location_id":"94000000-0000-4000-8000-000000000002","access":"members","active":true,"expected_revision":0}')->>'status',
 'not_found','Owner cannot link to a room in another system');
SELECT set_config('storefront_tests.market',pg_temp.config('store',
 '{"id":null,"name":"Harbor Market","description":"Supplies","location_id":"94000000-0000-4000-8000-000000000001","access":"members","active":true,"expected_revision":0}')->>'id',true);
SELECT set_config('storefront_tests.staff',pg_temp.config('store',
 '{"id":null,"name":"Guild","description":"","location_id":null,"access":"staff","active":true,"expected_revision":0}')->>'id',true);
SELECT is(jsonb_array_length(public.read_system_storefronts('92000000-0000-4000-8000-000000000001')->'stores'),2,'Owner configures separate shops');
SELECT is(public.configure_system_currency('92000000-0000-4000-8000-000000000001','currency',
 '{"code":"gems","name":"Gems","symbol":"G","image_url":null,"precision":3,"active":true,"expected_revision":0}')->>'status','ok','Secondary currency is available');
SELECT set_config('storefront_tests.gems',public.read_system_currencies('92000000-0000-4000-8000-000000000001') #>> '{currencies,1,id}',true);
SELECT is(public.configure_system_currency('92000000-0000-4000-8000-000000000001','rate',jsonb_build_object(
 'from_currency_id',current_setting('storefront_tests.primary'),'to_currency_id',current_setting('storefront_tests.gems'),
 'rate','1','active',true,'expected_revision',0))->>'status','ok','Funding exchange configured');

SELECT set_config('storefront_tests.rope_input',jsonb_build_object(
 'id',NULL,'store_id',current_setting('storefront_tests.market'),'currency_id',current_setting('storefront_tests.primary'),
 'item_id','95000000-0000-4000-8000-000000000001','service_name',NULL,'service_description',NULL,
 'price','2','stock',4,'active',true,'expected_revision',0,'promotion_price',NULL,'promotion_start',NULL,'promotion_end',NULL)::TEXT,true);
SELECT is(pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb ||
 jsonb_build_object('item_id','95000000-0000-4000-8000-000000000002'))->>'status','not_found','Rejects item from another system');
SELECT is(pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb ||
 jsonb_build_object('currency_id',current_setting('storefront_tests.foreign')))->>'status','not_found','Rejects foreign currency');
SELECT set_config('storefront_tests.rope',pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb)->>'id',true);
SELECT set_config('storefront_tests.staff_rope',pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb ||
 jsonb_build_object('store_id',current_setting('storefront_tests.staff'),'price','3','stock',9))->>'id',true);
SELECT is(pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb ||
 jsonb_build_object('price','0.001'))->>'status','invalid_input','Price must match precision');
SELECT set_config('storefront_tests.service',pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb ||
 jsonb_build_object('currency_id',current_setting('storefront_tests.gems'),'item_id',NULL,'service_name','Repair',
 'service_description','Speak to the smith.','price','2','stock',3,'promotion_price','1.234',
 'promotion_start','2000-01-01T00:00:00Z','promotion_end','2099-01-01T00:00:00Z'))->>'id',true);
SELECT is(manage_store_administration('delete_item','92000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000001','{}')->>'status',
 'conflict','Legacy catalog blocks deletion of a referenced item');
SELECT pg_temp.actor(2);
SELECT is(jsonb_array_length(pg_temp.browse()->'stores'),1,'Player cannot discover the staff shop');
SELECT is(pg_temp.browse() #>> '{stores,0,location_name}','Harbor','Player sees the permitted locality');
SELECT is(pg_temp.config('offer',current_setting('storefront_tests.rope_input')::jsonb)->>'status','forbidden','Member cannot configure the store');
SELECT is(pg_temp.buy('staff_rope',1,1,1,'3','primary')->>'status','unavailable','Direct purchase enforces the staff gate');
SELECT is(public.exchange_character_currency('92000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001',
 jsonb_build_object('request_id','97000000-0000-4000-8000-000000000001','from_currency_id',current_setting('storefront_tests.primary'),
 'to_currency_id',current_setting('storefront_tests.gems'),'amount','10','rate_revision',1))->>'status','exchanged','Funds secondary wallet');

SELECT is(pg_temp.buy('service',2,1,1,'2','gems')->>'status','price_changed','Rejects a stale promotion quote');
SELECT is(pg_temp.buy('service',2,1,1,'1.234','gems')->>'balance','8.766','Charges exact promotional service price');
SELECT is(pg_temp.browse() #>> '{orders,0,service_description}','Speak to the smith.','Service receipt records delivery instructions');
SELECT is(public.read_system_currencies('92000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001',
 current_setting('storefront_tests.gems')::UUID) #>> '{entries,0,item_name_snapshot}','Repair','Secondary ledger includes purchase snapshot');

RESET ROLE;
INSERT INTO public.character_inventory(character_id,item_id,quantity)
 VALUES ('93000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000001',2147483647);
SET LOCAL ROLE authenticated;
SELECT is(pg_temp.buy('rope',3,2,1,'2','primary')->>'status','invalid_input','Inventory overflow rejects the purchase atomically');
RESET ROLE;
SELECT is((SELECT stock FROM private.storefront_offers WHERE id=current_setting('storefront_tests.rope')::UUID),4,'Rejected purchase preserves stock');
SELECT is((SELECT balance FROM public.character_wallets WHERE character_id='93000000-0000-4000-8000-000000000001'),10::NUMERIC,'Rejected purchase preserves wallet');
SELECT is((SELECT count(*) FROM private.storefront_orders),1::BIGINT,'Rejected purchase produces no order');
UPDATE public.character_inventory SET quantity=1 WHERE item_id='95000000-0000-4000-8000-000000000001';
CREATE FUNCTION pg_temp.fail_purchase_ledger() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.source_type = 'purchase' THEN RAISE EXCEPTION 'test ledger failure' USING ERRCODE='22003'; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER test_fail_purchase_ledger BEFORE INSERT ON public.character_currency_ledger
FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_purchase_ledger();
SET LOCAL ROLE authenticated;
SELECT is(pg_temp.buy('rope',3,2,1,'2','primary')->>'status','invalid_input','Late ledger failure rejects the purchase');
RESET ROLE;
SELECT is((SELECT balance FROM public.character_wallets WHERE character_id='93000000-0000-4000-8000-000000000001'),
 10::NUMERIC,'Late ledger failure reverts the debit');
SELECT is((SELECT stock FROM private.storefront_offers WHERE id=current_setting('storefront_tests.rope')::UUID),4,'Late failure reverts stock');
SELECT is((SELECT quantity FROM public.character_inventory WHERE item_id='95000000-0000-4000-8000-000000000001'),1,'Late failure reverts delivery');
SELECT is((SELECT count(*) FROM private.storefront_orders),1::BIGINT,'Late failure reverts the order');
DROP TRIGGER test_fail_purchase_ledger ON public.character_currency_ledger;
SET LOCAL ROLE authenticated;
SELECT set_config('storefront_tests.receipt',pg_temp.buy('rope',3,2,1,'2','primary')::TEXT,true);
SELECT is(current_setting('storefront_tests.receipt')::JSONB->>'balance','6','Retry after corrected inventory delivers the item');
SELECT is(pg_temp.buy('rope',3,2,1,'2.00','primary'),current_setting('storefront_tests.receipt')::JSONB,'Canonical resend returns identical receipt');
SELECT is(pg_temp.buy('rope',3,1,1,'2','primary')->>'status','idempotency_conflict','Changed resend cannot debit again');
RESET ROLE;
SELECT is((SELECT quantity FROM public.character_inventory WHERE item_id='95000000-0000-4000-8000-000000000001'),3,'Delivered once and did not deliver service into inventory');
SELECT is((SELECT stock FROM private.storefront_offers WHERE id=current_setting('storefront_tests.rope')::UUID),2,'Actual purchase decrements only its stock');
SELECT is((SELECT stock FROM private.storefront_offers WHERE id=current_setting('storefront_tests.staff_rope')::UUID),9,'Other store stock stays independent');
DELETE FROM public.chat_role_permissions WHERE role='user' AND chat_id='94000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT is(jsonb_array_length(pg_temp.browse()->'stores'),0,'Losing locality access hides the storefront');
SELECT is(pg_temp.buy('rope',4,1,2,'2','primary')->>'status','unavailable','Losing locality access blocks purchases');
RESET ROLE;
UPDATE public.game_system_memberships SET status='suspended'
 WHERE user_id='91000000-0000-4000-8000-000000000002' AND game_system_id='92000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT is(pg_temp.buy('rope',3,2,1,'2','primary')->>'status','forbidden','Sanction precedes even a known receipt');
SELECT is(pg_temp.buy('staff_rope',5,1,1,'3','primary')->>'status','forbidden','Sanction precedes offer and role checks');

SELECT * FROM finish();
ROLLBACK;
