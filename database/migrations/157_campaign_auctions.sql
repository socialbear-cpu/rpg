CREATE TABLE private.auctions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 world uuid NOT NULL REFERENCES public.game_systems ON DELETE CASCADE,
 seller uuid NOT NULL REFERENCES public.characters ON DELETE CASCADE,
 item uuid NOT NULL REFERENCES public.items ON DELETE CASCADE,
 bidder uuid REFERENCES public.characters ON DELETE SET NULL,
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 1000000),
 deadline timestamptz NOT NULL DEFAULT clock_timestamp()+interval '1 hour',
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','sold','void'))
);
CREATE UNIQUE INDEX auction_per_item ON private.auctions(seller,item) WHERE state='open';
CREATE INDEX auction_list ON private.auctions(world,deadline) WHERE state='open';
REVOKE ALL ON private.auctions FROM PUBLIC,anon,authenticated;

-- Offers are conditional. Check ownership, both memberships, the item and balance again before delivery.
CREATE FUNCTION private.campaign_auctions(p_hero uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=private.system_lobby_user_id(); system_id uuid; auction private.auctions;
 action text:=p_input->>'action'; price int:=(p_input->>'price')::int; currency text;
 product uuid; sold boolean:=false; current_balance numeric; buyer uuid; seller_account uuid;
BEGIN
 SELECT c.game_system_id,s.currency_name INTO system_id,currency FROM public.characters c JOIN public.game_systems s ON s.id=c.game_system_id
  WHERE c.id=p_hero AND c.user_id=actor AND c.status='active' AND s.is_active;
 IF NOT FOUND OR NOT private.currency_access(system_id,actor)
   OR NOT private.system_module_enabled(system_id,'inventory') OR NOT private.system_module_enabled(system_id,'trading')
   OR NOT private.system_module_enabled(system_id,'store') THEN RETURN '{"status":"forbidden"}'; END IF;
 IF action IN ('list','bid','settle','cancel') THEN
  PERFORM private.system_lobby_consume_quota('mutations');
  IF action IN ('list','bid') AND (price IS NULL OR price NOT BETWEEN 1 AND 1000000) THEN RETURN '{"status":"invalid_input"}'; END IF;
  IF action='list' THEN
   SELECT i.id INTO product FROM public.items i JOIN public.character_inventory s ON s.item_id=i.id
    WHERE i.game_system_id=system_id AND NOT i.is_archived AND s.id=(p_input->>'id')::uuid AND s.character_id=p_hero
    AND s.metadata='{}' AND NOT EXISTS(SELECT FROM private.character_equipped_items WHERE stack_id=s.id) FOR UPDATE OF s;
   IF NOT FOUND THEN RETURN '{"status":"invalid_input"}'; END IF;
   INSERT INTO private.auctions(world,seller,item,amount) VALUES(system_id,p_hero,product,price);
  ELSE
   SELECT * INTO auction FROM private.auctions WHERE world=system_id AND id=(p_input->>'id')::uuid AND state='open' FOR UPDATE;
   IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
   SELECT user_id INTO seller_account FROM public.characters WHERE id=auction.seller AND status='active';
   IF action='cancel' THEN
    IF p_hero<>auction.seller OR auction.bidder IS NOT NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    UPDATE private.auctions SET state='void' WHERE id=auction.id;
   ELSIF action='bid' THEN
    IF seller_account IS NULL OR actor=seller_account OR auction.deadline<=clock_timestamp() OR price<auction.amount
     OR (auction.bidder IS NOT NULL AND price=auction.amount) OR NOT EXISTS(SELECT FROM public.character_wallets WHERE character_id=p_hero AND balance>=price)
    THEN RETURN '{"status":"invalid_input"}'; END IF;
    UPDATE private.auctions SET bidder=p_hero,amount=price WHERE id=auction.id;
   ELSE
    IF auction.deadline>clock_timestamp() THEN RETURN '{"status":"invalid_input"}'; END IF;
    PERFORM FROM public.characters WHERE id IN (auction.seller,auction.bidder) ORDER BY id FOR UPDATE;
    SELECT user_id INTO buyer FROM public.characters WHERE id=auction.bidder AND status='active' AND game_system_id=system_id;
    IF buyer<>seller_account AND private.currency_access(system_id,buyer) AND private.currency_access(system_id,seller_account) THEN
     BEGIN
      INSERT INTO public.character_wallets(character_id,game_system_id) VALUES(auction.seller,system_id) ON CONFLICT DO NOTHING;
      PERFORM FROM public.character_wallets WHERE character_id IN (auction.seller,auction.bidder) ORDER BY character_id FOR UPDATE;
      UPDATE public.character_wallets SET balance=balance-auction.amount WHERE character_id=auction.bidder AND balance>=auction.amount RETURNING balance INTO current_balance;
      IF NOT FOUND THEN RAISE EXCEPTION 'command_unavailable'; END IF;
      INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,currency_name_snapshot)
       VALUES(auction.bidder,system_id,-auction.amount,current_balance,'auction_buy',auction.id,currency);
      SELECT id INTO product FROM public.items WHERE id=auction.item AND game_system_id=system_id AND NOT is_archived FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'command_unavailable'; END IF;
      PERFORM private.command_material(system_id,auction.seller,(SELECT slug FROM public.items WHERE id=product),false);
      PERFORM private.apply_frozen_campaign_reward(system_id,auction.bidder,jsonb_build_object('item_id',product,'quantity',1,'currency_amount',0),auction.id,'auction_item',null);
      PERFORM private.apply_frozen_campaign_reward(system_id,auction.seller,jsonb_build_object('currency_amount',auction.amount,'currency_name',currency),auction.id,'auction_sale',null);
      sold:=true;
     EXCEPTION WHEN raise_exception OR no_data_found THEN
      IF SQLERRM NOT IN ('command_unavailable','Wallet limit or unavailable wallet','Inventory limit') THEN RAISE; END IF;
     END;
    END IF;
    UPDATE private.auctions SET state=CASE WHEN sold THEN 'sold' ELSE 'void' END WHERE id=auction.id;
   END IF;
  END IF;
 ELSIF action IS DISTINCT FROM 'read' THEN RETURN '{"status":"invalid_input"}'; END IF;
 RETURN jsonb_build_object('status','ok','currency',currency,'result',CASE WHEN action='settle' THEN CASE WHEN sold THEN 'sold' ELSE 'void' END ELSE 'ok' END,
  'items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'name',i.name) ORDER BY i.name)
    FROM public.character_inventory s JOIN public.items i ON s.item_id=i.id WHERE s.character_id=p_hero AND NOT i.is_archived AND i.game_system_id=system_id
    AND s.metadata='{}' AND NOT EXISTS(SELECT FROM private.character_equipped_items WHERE stack_id=s.id)
    AND NOT EXISTS(SELECT FROM private.auctions a WHERE a.item=i.id AND a.seller=p_hero AND a.state='open')),'[]'::jsonb),
  'offers',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',i.name,'own',a.seller=p_hero,
   'leading',coalesce(a.bidder=p_hero,false),'amount',a.amount,'has_bid',a.bidder IS NOT NULL,'deadline',a.deadline) ORDER BY a.deadline)
   FROM private.auctions a JOIN public.items i ON i.id=a.item WHERE a.world=system_id AND a.state='open'),'[]'::jsonb));
EXCEPTION WHEN unique_violation OR invalid_text_representation OR numeric_value_out_of_range THEN RETURN '{"status":"invalid_input"}';
END $$;
CREATE FUNCTION public.campaign_auctions(p_hero uuid,p_input jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.campaign_auctions(p_hero,p_input) $$;
REVOKE ALL ON FUNCTION private.campaign_auctions(uuid,jsonb),public.campaign_auctions(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.campaign_auctions(uuid,jsonb),public.campaign_auctions(uuid,jsonb) TO authenticated;
