BEGIN;
CREATE TABLE private.store_taxonomy(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('category','rarity')),name TEXT NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 80),is_active BOOLEAN NOT NULL DEFAULT true,
 UNIQUE(id,game_system_id)
);
CREATE UNIQUE INDEX store_taxonomy_name_idx ON private.store_taxonomy(game_system_id,kind,lower(btrim(name)));
ALTER TABLE private.store_taxonomy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.store_taxonomy FROM PUBLIC,anon,authenticated;
ALTER TABLE public.items ADD COLUMN category_id UUID,ADD COLUMN rarity_id UUID,ADD COLUMN is_archived BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN image_path TEXT,ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0);
ALTER TABLE public.items ADD CONSTRAINT item_category_fk FOREIGN KEY(category_id,game_system_id) REFERENCES private.store_taxonomy(id,game_system_id),
 ADD CONSTRAINT item_rarity_fk FOREIGN KEY(rarity_id,game_system_id) REFERENCES private.store_taxonomy(id,game_system_id);
ALTER TABLE public.store_products ADD COLUMN stock_remaining INTEGER CHECK(stock_remaining>=0),
 ADD COLUMN promotional_price NUMERIC(12,2) CHECK(promotional_price>=0),ADD COLUMN promotion_starts_at TIMESTAMPTZ,ADD COLUMN promotion_ends_at TIMESTAMPTZ,
 ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
 ADD CONSTRAINT store_promotion_check CHECK((promotional_price IS NULL AND promotion_starts_at IS NULL AND promotion_ends_at IS NULL)
 OR (promotional_price IS NOT NULL AND promotional_price<=price AND promotion_starts_at IS NOT NULL AND promotion_ends_at IS NOT NULL AND promotion_starts_at<promotion_ends_at));
-- Legacy offer edits are already RPC-based; raw writes must not bypass new invariants.
REVOKE INSERT,UPDATE,DELETE ON public.store_products FROM PUBLIC,anon,authenticated;
DO $$ DECLARE columns TEXT; BEGIN
 SELECT string_agg(quote_ident(attname),',') INTO columns FROM pg_attribute WHERE attrelid='public.store_products'::regclass AND attnum>0 AND NOT attisdropped;
 EXECUTE 'REVOKE INSERT ('||columns||'), UPDATE ('||columns||') ON public.store_products FROM PUBLIC,anon,authenticated';
END $$;
CREATE TABLE private.store_stock_adjustments(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 offer_id UUID NOT NULL,actor_user_id UUID,request_key UUID,delta INTEGER,previous_stock INTEGER,next_stock INTEGER,
 item_name_snapshot TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(actor_user_id,request_key)
);
CREATE TABLE private.store_purchase_requests(
 actor_user_id UUID NOT NULL,request_key UUID NOT NULL,game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 character_id UUID NOT NULL,offer_id UUID NOT NULL,quantity INTEGER NOT NULL,response JSONB NOT NULL,
 PRIMARY KEY(actor_user_id,request_key)
);
ALTER TABLE private.store_stock_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.store_purchase_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.store_stock_adjustments,private.store_purchase_requests FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.guard_store_item_metadata() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NEW.category_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM private.store_taxonomy WHERE id=NEW.category_id AND game_system_id=NEW.game_system_id AND kind='category') THEN RAISE EXCEPTION 'invalid_category' USING ERRCODE='23514'; END IF;
 IF NEW.rarity_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM private.store_taxonomy WHERE id=NEW.rarity_id AND game_system_id=NEW.game_system_id AND kind='rarity') THEN RAISE EXCEPTION 'invalid_rarity' USING ERRCODE='23514'; END IF;
 IF NEW.image_path IS NOT NULL AND (NEW.image_path !~ ('^'||NEW.game_system_id::text||'/'||NEW.id::text||'/[0-9a-fA-F-]{36}\.(png|jpg|jpeg|webp)$') OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='system-item-images' AND name=NEW.image_path)) THEN RAISE EXCEPTION 'invalid_image' USING ERRCODE='23514'; END IF;
 NEW.revision:=CASE WHEN TG_OP='INSERT' THEN 1 ELSE OLD.revision+1 END;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_store_item_metadata() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_store_item_metadata BEFORE INSERT OR UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION private.guard_store_item_metadata();
CREATE FUNCTION private.bump_store_offer_revision() RETURNS TRIGGER LANGUAGE plpgsql SET search_path='' AS $$ BEGIN NEW.revision:=OLD.revision+1;RETURN NEW;END $$;
REVOKE ALL ON FUNCTION private.bump_store_offer_revision() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER bump_store_offer_revision BEFORE UPDATE ON public.store_products FOR EACH ROW EXECUTE FUNCTION private.bump_store_offer_revision();
CREATE FUNCTION private.store_catalog_item(p_item UUID) RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',id,'name',name,'description',description,'item_type',item_type,'image_url',image_url,'image_path',image_path,
 'category_id',category_id,'rarity_id',rarity_id,'status',CASE WHEN is_archived THEN 'archived' ELSE 'active' END,'revision',revision) FROM public.items WHERE id=p_item;
$$;
REVOKE ALL ON FUNCTION private.store_catalog_item(UUID) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.manage_store_administration(p_action TEXT,p_system UUID,p_resource UUID,p_payload JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.system_lobby_user_id();data JSONB;row_item public.items%ROWTYPE;offer public.store_products%ROWTYPE;
 id UUID:=p_resource;page INTEGER;size INTEGER;query TEXT;term private.store_taxonomy%ROWTYPE;category UUID;rarity UUID;
 v_price NUMERIC;promo NUMERIC;starts TIMESTAMPTZ;ends TIMESTAMPTZ;stock INTEGER;adjustment private.store_stock_adjustments%ROWTYPE;next_stock BIGINT;
BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF p_action='image' THEN
  SELECT * INTO row_item FROM public.items WHERE public.items.id=p_resource AND game_system_id=p_system;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
  IF NOT private.can_access_game_system(p_system) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  RETURN jsonb_build_object('status','ok','data',jsonb_build_object('image_path',row_item.image_path,'image_url',row_item.image_url));
 END IF;
 IF NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE public.game_systems.id=p_system AND is_active) THEN RETURN jsonb_build_object('status','not_found'); END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 IF p_action IN ('catalog','transactions','offers') THEN
  IF COALESCE(p_payload->>'page','1') !~ '^[1-9][0-9]*$' OR COALESCE(p_payload->>'page_size','20') !~ '^[1-9][0-9]*$' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  page:=COALESCE((p_payload->>'page')::integer,1);size:=COALESCE((p_payload->>'page_size')::integer,20);
  IF page>100000 OR size>100 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 END IF;
 IF p_action='catalog' THEN
  query:=lower(btrim(COALESCE(p_payload->>'query','')));
  IF length(query)>80 OR (p_payload->>'status' IS NOT NULL AND p_payload->>'status' NOT IN ('active','archived')) OR (p_payload->>'sort' IS NOT NULL AND p_payload->>'sort' NOT IN ('name','newest')) THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  category:=(p_payload->>'category_id')::uuid;rarity:=(p_payload->>'rarity_id')::uuid;
  WITH filtered AS(SELECT i.* FROM public.items i WHERE game_system_id=p_system AND (query='' OR position(query IN lower(name))>0)
   AND (category IS NULL OR category_id=category) AND (rarity IS NULL OR rarity_id=rarity)
   AND (p_payload->>'status' IS NULL OR is_archived=(p_payload->>'status'='archived'))),
  paged AS(SELECT * FROM filtered ORDER BY CASE WHEN p_payload->>'sort'='newest' THEN created_at END DESC,lower(name),filtered.id LIMIT size OFFSET (page-1)*size)
  SELECT jsonb_build_object('items',COALESCE((SELECT jsonb_agg(private.store_catalog_item(paged.id) ORDER BY CASE WHEN p_payload->>'sort'='newest' THEN created_at END DESC,lower(name),paged.id) FROM paged),'[]'::jsonb),
   'total',(SELECT count(*) FROM filtered),'page',page,'page_size',size,
   'taxonomy',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',t.id,'kind',t.kind,'name',t.name,'is_active',t.is_active) ORDER BY kind,name,t.id) FROM private.store_taxonomy t WHERE game_system_id=p_system),'[]'::jsonb)) INTO data;
 ELSIF p_action='item' THEN
  SELECT private.store_catalog_item(i.id) INTO data FROM public.items i WHERE i.id=p_resource AND game_system_id=p_system;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 ELSIF p_action='currency' THEN
  SELECT jsonb_build_object('currency_name',currency_name,'currency_image_url',currency_image_url) INTO data FROM public.game_systems WHERE public.game_systems.id=p_system;
 ELSIF p_action='offers' THEN
  query:=lower(btrim(COALESCE(p_payload->>'query','')));IF length(query)>80 THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  WITH filtered AS(SELECT s.*,i.id item_id,i.name item_name FROM public.store_products s JOIN public.products p ON p.id=s.product_id JOIN public.items i ON i.id=p.item_id WHERE s.game_system_id=p_system AND (query='' OR position(query IN lower(i.name))>0)),
  paged AS(SELECT * FROM filtered ORDER BY item_name,filtered.id LIMIT size OFFSET (page-1)*size)
  SELECT jsonb_build_object('currency_name',(SELECT gs.currency_name FROM public.game_systems gs WHERE gs.id=p_system),'offers',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id,'item_id',s.item_id,'item_name',s.item_name,'price',s.price,'is_available',s.is_available,'stock_remaining',s.stock_remaining,'promotional_price',s.promotional_price,'promotion_starts_at',s.promotion_starts_at,'promotion_ends_at',s.promotion_ends_at,'revision',s.revision) ORDER BY s.item_name,s.id) FROM paged s),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',page,'page_size',size) INTO data;
 ELSIF p_action='transactions' THEN
  WITH entries AS(
   SELECT l.id,l.created_at occurred_at,l.source_type type,l.character_id,(SELECT c.character_name FROM public.characters c WHERE c.id=l.character_id) character_name,l.currency_name_snapshot,l.amount,l.item_name_snapshot item_name,NULL::integer quantity FROM public.character_currency_ledger l WHERE l.game_system_id=p_system
   UNION ALL SELECT p.id,p.purchased_at,'purchase',p.character_id,(SELECT c.character_name FROM public.characters c WHERE c.id=p.character_id),p.currency_code,0::numeric,string_agg(pi.product_name,', '),sum(pi.quantity)::integer FROM public.purchases p LEFT JOIN public.purchase_items pi ON pi.purchase_id=p.id WHERE p.game_system_id=p_system AND p.total_amount=0 AND p.status='completed' GROUP BY p.id
   UNION ALL SELECT a.id,a.created_at,'stock_adjustment',NULL::uuid,NULL::text,NULL::text,NULL::numeric,a.item_name_snapshot,a.delta FROM private.store_stock_adjustments a WHERE a.game_system_id=p_system),
  filtered AS(SELECT * FROM entries e WHERE (p_payload->>'character_id' IS NULL OR e.character_id=(p_payload->>'character_id')::uuid) AND (p_payload->>'type' IS NULL OR e.type=p_payload->>'type')),
  paged AS(SELECT * FROM filtered ORDER BY occurred_at DESC,filtered.id DESC LIMIT size OFFSET (page-1)*size)
  SELECT jsonb_build_object('transactions',COALESCE((SELECT jsonb_agg(to_jsonb(paged) ORDER BY occurred_at DESC,paged.id DESC) FROM paged),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',page,'page_size',size) INTO data;
 ELSE
  PERFORM 1 FROM public.game_systems WHERE public.game_systems.id=p_system FOR UPDATE;
  IF p_action IN ('save_taxonomy','delete_taxonomy') THEN
   IF p_resource IS NOT NULL THEN SELECT * INTO term FROM private.store_taxonomy t WHERE t.id=p_resource AND game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF; END IF;
   IF p_action='delete_taxonomy' THEN
    IF EXISTS(SELECT 1 FROM public.items WHERE category_id=p_resource OR rarity_id=p_resource) THEN RETURN jsonb_build_object('status','conflict'); END IF;
    DELETE FROM private.store_taxonomy WHERE private.store_taxonomy.id=p_resource;
   ELSE
    IF NOT p_payload ?& ARRAY['kind','name','is_active'] OR p_payload-ARRAY['kind','name','is_active']<>'{}'::jsonb OR p_payload->>'kind' NOT IN ('category','rarity')
     OR jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 80 OR jsonb_typeof(p_payload->'is_active') IS DISTINCT FROM 'boolean' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    IF p_resource IS NULL THEN INSERT INTO private.store_taxonomy(game_system_id,kind,name,is_active) VALUES(p_system,p_payload->>'kind',btrim(p_payload->>'name'),(p_payload->>'is_active')::boolean) RETURNING private.store_taxonomy.id INTO id;
    ELSE IF term.kind<>p_payload->>'kind' THEN RETURN jsonb_build_object('status','invalid_input');END IF;UPDATE private.store_taxonomy SET name=btrim(p_payload->>'name'),is_active=(p_payload->>'is_active')::boolean WHERE private.store_taxonomy.id=p_resource;END IF;
   END IF;
   data:=jsonb_build_object('status','ok');
  ELSIF p_action IN ('save_item','duplicate_item','archive_item','restore_item','delete_item') THEN
   IF p_resource IS NOT NULL THEN SELECT * INTO row_item FROM public.items i WHERE i.id=p_resource AND game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;ELSIF p_action<>'save_item' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF p_action='save_item' THEN
    IF NOT p_payload ?& ARRAY['name','description','item_type','image_url','image_path','category_id','rarity_id','expected_revision'] OR p_payload-ARRAY['name','description','item_type','image_url','image_path','category_id','rarity_id','expected_revision']<>'{}'::jsonb
     OR jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 80 OR length(COALESCE(p_payload->>'description',''))>500
     OR jsonb_typeof(p_payload->'description') NOT IN ('string','null') OR p_payload->>'item_type' NOT IN ('consumable','equipment','misc')
     OR jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' !~ '^[1-9][0-9]*$'
     OR (p_payload->>'image_url' IS NOT NULL AND (length(p_payload->>'image_url')>2048 OR p_payload->>'image_url' !~ '^https://[^[:space:]]+$')) THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    IF p_resource IS NOT NULL AND row_item.revision<>(p_payload->>'expected_revision')::integer THEN RETURN jsonb_build_object('status','conflict'); END IF;
    category:=(p_payload->>'category_id')::uuid;rarity:=(p_payload->>'rarity_id')::uuid;
    IF (category IS NOT NULL AND NOT EXISTS(SELECT 1 FROM private.store_taxonomy t WHERE t.id=category AND game_system_id=p_system AND kind='category' AND (is_active OR category=row_item.category_id)))
     OR (rarity IS NOT NULL AND NOT EXISTS(SELECT 1 FROM private.store_taxonomy t WHERE t.id=rarity AND game_system_id=p_system AND kind='rarity' AND (is_active OR rarity=row_item.rarity_id))) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF p_resource IS NULL THEN
     IF p_payload->>'image_path' IS NOT NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
     id:=gen_random_uuid();INSERT INTO public.items(id,game_system_id,slug,name,description,item_type,image_url,category_id,rarity_id) VALUES(id,p_system,'item-'||id::text,btrim(p_payload->>'name'),NULLIF(btrim(p_payload->>'description'),''),p_payload->>'item_type',p_payload->>'image_url',category,rarity);
    ELSE UPDATE public.items SET name=btrim(p_payload->>'name'),description=NULLIF(btrim(p_payload->>'description'),''),item_type=p_payload->>'item_type',image_url=p_payload->>'image_url',image_path=p_payload->>'image_path',category_id=category,rarity_id=rarity,updated_at=now() WHERE public.items.id=p_resource; END IF;
   ELSIF p_action='duplicate_item' THEN
    id:=gen_random_uuid();INSERT INTO public.items(id,game_system_id,slug,name,description,item_type,image_url,category_id,rarity_id,rules_data) VALUES(id,p_system,'item-'||id::text,left(row_item.name,72)||' (cópia)',row_item.description,row_item.item_type,row_item.image_url,row_item.category_id,row_item.rarity_id,row_item.rules_data);
   ELSIF p_action='delete_item' THEN
    IF EXISTS(SELECT 1 FROM public.character_inventory WHERE item_id=p_resource) OR EXISTS(SELECT 1 FROM public.products WHERE item_id=p_resource)
     OR EXISTS(SELECT 1 FROM public.daily_login_rewards WHERE item_id=p_resource) OR EXISTS(SELECT 1 FROM public.daily_login_claims WHERE item_id=p_resource) THEN RETURN jsonb_build_object('status','conflict'); END IF;
    DELETE FROM public.items WHERE public.items.id=p_resource;
   ELSE UPDATE public.items SET is_archived=p_action='archive_item',updated_at=now() WHERE public.items.id=p_resource;END IF;
   data:=jsonb_build_object('status','ok','item_id',id);
  ELSIF p_action IN ('save_offer','adjust_stock') THEN
   SELECT * INTO offer FROM public.store_products s WHERE s.id=p_resource AND game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
   SELECT i.* INTO row_item FROM public.products p JOIN public.items i ON i.id=p.item_id WHERE p.id=offer.product_id;
   IF jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' !~ '^[1-9][0-9]*$' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF p_action='adjust_stock' THEN
    IF NOT p_payload ?& ARRAY['delta','expected_revision','idempotency_key'] OR p_payload-ARRAY['delta','expected_revision','idempotency_key']<>'{}'::jsonb OR jsonb_typeof(p_payload->'delta') IS DISTINCT FROM 'number' OR p_payload->>'delta' !~ '^-?[0-9]+$' OR (p_payload->>'delta')::numeric NOT BETWEEN -2147483647 AND 2147483647 OR (p_payload->>'delta')::integer=0 OR p_payload->>'idempotency_key' IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    SELECT * INTO adjustment FROM private.store_stock_adjustments a WHERE actor_user_id=actor AND request_key=(p_payload->>'idempotency_key')::uuid;
    IF FOUND THEN IF adjustment.offer_id<>p_resource OR adjustment.game_system_id<>p_system OR adjustment.delta<>(p_payload->>'delta')::integer THEN RETURN jsonb_build_object('status','conflict'); END IF;RETURN jsonb_build_object('status','ok','data',jsonb_build_object('status','ok')); END IF;
   END IF;
   IF offer.revision<>(p_payload->>'expected_revision')::integer THEN RETURN jsonb_build_object('status','conflict');END IF;
   IF p_action='adjust_stock' THEN
    IF offer.stock_remaining IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    next_stock:=offer.stock_remaining::bigint+(p_payload->>'delta')::bigint;IF next_stock NOT BETWEEN 0 AND 2147483647 THEN RETURN jsonb_build_object('status','conflict');END IF;
    UPDATE public.store_products SET stock_remaining=next_stock,updated_at=now() WHERE public.store_products.id=p_resource;
    INSERT INTO private.store_stock_adjustments(game_system_id,offer_id,actor_user_id,request_key,delta,previous_stock,next_stock,item_name_snapshot) VALUES(p_system,p_resource,actor,(p_payload->>'idempotency_key')::uuid,(p_payload->>'delta')::integer,offer.stock_remaining,next_stock,row_item.name);
   ELSE
    IF NOT p_payload ?& ARRAY['price','is_available','stock_remaining','promotional_price','promotion_starts_at','promotion_ends_at','expected_revision'] OR p_payload-ARRAY['price','is_available','stock_remaining','promotional_price','promotion_starts_at','promotion_ends_at','expected_revision']<>'{}'::jsonb
     OR jsonb_typeof(p_payload->'promotional_price') NOT IN ('number','null') OR jsonb_typeof(p_payload->'promotion_starts_at') NOT IN ('string','null') OR jsonb_typeof(p_payload->'promotion_ends_at') NOT IN ('string','null') OR jsonb_typeof(p_payload->'price') IS DISTINCT FROM 'number' OR jsonb_typeof(p_payload->'is_available') IS DISTINCT FROM 'boolean' OR (p_payload->>'stock_remaining' IS NOT NULL AND (jsonb_typeof(p_payload->'stock_remaining')<>'number' OR p_payload->>'stock_remaining' !~ '^[0-9]+$')) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    v_price:=(p_payload->>'price')::numeric;promo:=(p_payload->>'promotional_price')::numeric;stock:=(p_payload->>'stock_remaining')::integer;starts:=(p_payload->>'promotion_starts_at')::timestamptz;ends:=(p_payload->>'promotion_ends_at')::timestamptz;
    IF v_price NOT BETWEEN 0 AND 9999999999.99 OR v_price<>round(v_price,2) OR (promo IS NOT NULL AND (promo<0 OR promo>v_price OR promo<>round(promo,2) OR starts IS NULL OR ends IS NULL OR starts>=ends)) OR (promo IS NULL AND (starts IS NOT NULL OR ends IS NOT NULL)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    UPDATE public.store_products SET price=v_price,is_available=(p_payload->>'is_available')::boolean,stock_remaining=stock,promotional_price=promo,promotion_starts_at=starts,promotion_ends_at=ends,updated_at=now() WHERE public.store_products.id=p_resource;
    IF stock IS DISTINCT FROM offer.stock_remaining THEN INSERT INTO private.store_stock_adjustments(game_system_id,offer_id,actor_user_id,delta,previous_stock,next_stock,item_name_snapshot) VALUES(p_system,p_resource,actor,CASE WHEN stock IS NOT NULL AND offer.stock_remaining IS NOT NULL THEN stock-offer.stock_remaining END,offer.stock_remaining,stock,row_item.name);END IF;
   END IF;
   data:=jsonb_build_object('status','ok');
  ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
  INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,actor,p_action,id);
 END IF;
 RETURN jsonb_build_object('status','ok','data',data);
EXCEPTION WHEN invalid_text_representation OR invalid_parameter_value OR numeric_value_out_of_range OR check_violation OR not_null_violation THEN RETURN jsonb_build_object('status','invalid_input');
 WHEN unique_violation OR foreign_key_violation THEN RETURN jsonb_build_object('status','conflict');
END $$;
REVOKE ALL ON FUNCTION private.manage_store_administration(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.manage_store_administration(TEXT,UUID,UUID,JSONB) TO authenticated;
CREATE FUNCTION public.manage_store_administration(p_action TEXT,p_system UUID,p_resource UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}') RETURNS JSONB LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.manage_store_administration(p_action,p_system,p_resource,p_payload); $$;
REVOKE ALL ON FUNCTION public.manage_store_administration(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_store_administration(TEXT,UUID,UUID,JSONB) TO authenticated;

CREATE FUNCTION public.purchase_store_product(p_character_id UUID,p_store_product_id UUID,p_quantity INTEGER,p_idempotency_key UUID,p_expected_unit_price NUMERIC) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.system_lobby_user_id();character public.characters%ROWTYPE;offer public.store_products%ROWTYPE;item public.items%ROWTYPE;request private.store_purchase_requests%ROWTYPE;
 currency TEXT;balance NUMERIC(16,2);unit NUMERIC;amount NUMERIC;purchase UUID;result JSONB;
BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','unauthorized');END IF;
 IF p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 1000000 THEN RETURN jsonb_build_object('status','invalid_quantity');END IF;
 IF p_idempotency_key IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||p_idempotency_key::text,0));
  SELECT * INTO request FROM private.store_purchase_requests WHERE actor_user_id=actor AND request_key=p_idempotency_key;
  IF FOUND THEN IF NOT private.system_participation_allowed(request.game_system_id) OR NOT private.can_access_game_system(request.game_system_id) THEN RETURN jsonb_build_object('status','system_unavailable');END IF;IF request.character_id<>p_character_id OR request.offer_id<>p_store_product_id OR request.quantity<>p_quantity THEN RETURN jsonb_build_object('status','idempotency_conflict');END IF;RETURN request.response;END IF;
 END IF;
 SELECT * INTO character FROM public.characters WHERE id=p_character_id AND user_id=actor AND status='active' FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','invalid_character');END IF;
 IF NOT private.system_participation_allowed(character.game_system_id) OR NOT private.can_access_game_system(character.game_system_id) THEN RETURN jsonb_build_object('status','system_unavailable');END IF;
 SELECT currency_name INTO currency FROM public.game_systems WHERE id=character.game_system_id AND is_active FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','system_unavailable');END IF;
 SELECT * INTO offer FROM public.store_products WHERE id=p_store_product_id FOR UPDATE;
 IF NOT FOUND OR NOT offer.is_available THEN RETURN jsonb_build_object('status','offer_unavailable');END IF;
 IF offer.game_system_id<>character.game_system_id THEN RETURN jsonb_build_object('status','system_mismatch');END IF;
 IF offer.stock_remaining IS NOT NULL AND offer.stock_remaining<p_quantity THEN RETURN jsonb_build_object('status','offer_unavailable');END IF;
 SELECT i.* INTO item FROM public.products p JOIN public.items i ON i.id=p.item_id AND i.game_system_id=p.game_system_id WHERE p.id=offer.product_id AND p.game_system_id=character.game_system_id AND NOT i.is_archived FOR SHARE OF p,i;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','offer_unavailable');END IF;
 SELECT w.balance INTO balance FROM public.character_wallets w WHERE character_id=p_character_id FOR UPDATE;
 unit:=CASE WHEN offer.promotional_price IS NOT NULL AND clock_timestamp()>=offer.promotion_starts_at AND clock_timestamp()<offer.promotion_ends_at THEN offer.promotional_price ELSE offer.price END;
 IF p_expected_unit_price IS NOT NULL AND unit<>p_expected_unit_price THEN RETURN jsonb_build_object('status','price_changed');END IF;
 amount:=unit*p_quantity;IF amount>9999999999.99 THEN RETURN jsonb_build_object('status','invalid_quantity');END IF;
 IF balance<amount THEN RETURN jsonb_build_object('status','insufficient_funds','balance',balance);END IF;
 UPDATE public.character_wallets w SET balance=w.balance-amount WHERE character_id=p_character_id RETURNING w.balance INTO balance;
 IF offer.stock_remaining IS NOT NULL THEN UPDATE public.store_products SET stock_remaining=stock_remaining-p_quantity,updated_at=now() WHERE id=p_store_product_id;END IF;
 INSERT INTO public.purchases(user_id,game_system_id,character_id,total_amount,currency_code) VALUES(actor,character.game_system_id,p_character_id,amount,currency) RETURNING id INTO purchase;
 INSERT INTO public.purchase_items(purchase_id,store_product_id,game_system_id,quantity,unit_price,product_name) VALUES(purchase,p_store_product_id,character.game_system_id,p_quantity,unit,item.name);
 INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES(p_character_id,item.id,p_quantity) ON CONFLICT(character_id,item_id,metadata) DO UPDATE SET quantity=public.character_inventory.quantity+EXCLUDED.quantity;
 IF amount>0 THEN INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,currency_name_snapshot,item_id_snapshot,item_name_snapshot) VALUES(p_character_id,character.game_system_id,-amount,balance,'purchase',purchase,currency,item.id,item.name);END IF;
 result:=jsonb_build_object('status','purchased','balance',balance,'purchase_id',purchase,'item_id',item.id,'item_name',item.name,'quantity',p_quantity,'amount_charged',amount,'currency_name',currency);
 IF p_idempotency_key IS NOT NULL THEN INSERT INTO private.store_purchase_requests(actor_user_id,request_key,game_system_id,character_id,offer_id,quantity,response) VALUES(actor,p_idempotency_key,character.game_system_id,p_character_id,p_store_product_id,p_quantity,result);END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.purchase_store_product(UUID,UUID,INTEGER,UUID,NUMERIC) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.purchase_store_product(UUID,UUID,INTEGER,UUID,NUMERIC) TO authenticated;
CREATE OR REPLACE FUNCTION public.purchase_store_product(p_character_id UUID,p_store_product_id UUID,p_quantity INTEGER,p_idempotency_key UUID) RETURNS JSONB LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT public.purchase_store_product(p_character_id,p_store_product_id,p_quantity,p_idempotency_key,NULL); $$;
REVOKE ALL ON FUNCTION public.purchase_store_product(UUID,UUID,INTEGER,UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.purchase_store_product(UUID,UUID,INTEGER,UUID) TO authenticated;
CREATE OR REPLACE FUNCTION public.purchase_store_product(p_character_id UUID,p_store_product_id UUID,p_quantity INTEGER) RETURNS JSONB LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT public.purchase_store_product(p_character_id,p_store_product_id,p_quantity,NULL); $$;
DO $$ DECLARE f REGPROCEDURE;source TEXT; BEGIN
 FOREACH f IN ARRAY ARRAY['private._set_game_system_store_offer_field(uuid,uuid,text,jsonb)'::regprocedure,'public.replace_game_system_store(uuid,text,jsonb)'::regprocedure] LOOP
  source:=pg_get_functiondef(f);source:=regexp_replace(source,'\mBEGIN\M','BEGIN IF private.has_system_role(p_game_system_id,ARRAY[''owner'']) THEN PERFORM 1 FROM public.game_systems WHERE id=p_game_system_id FOR UPDATE; END IF;','i');EXECUTE source;
 END LOOP;
END $$;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('system-item-images','system-item-images',false,5242880,ARRAY['image/png','image/jpeg','image/webp']);
CREATE FUNCTION private.store_item_image_access(path TEXT,write_access BOOLEAN DEFAULT false) RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE system UUID;item UUID;BEGIN
 IF path !~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(png|jpg|jpeg|webp)$' OR private.system_lobby_user_id() IS NULL THEN RETURN false;END IF;
 system:=split_part(path,'/',1)::uuid;item:=split_part(path,'/',2)::uuid;
 IF private.has_system_role(system,ARRAY['owner']) THEN RETURN true;END IF;
 IF write_access THEN RETURN false;END IF;
 RETURN private.can_access_game_system(system) AND EXISTS(SELECT 1 FROM public.items WHERE id=item AND game_system_id=system AND image_path=path);
EXCEPTION WHEN invalid_text_representation THEN RETURN false;END $$;
REVOKE ALL ON FUNCTION private.store_item_image_access(TEXT,BOOLEAN) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.store_item_image_access(TEXT,BOOLEAN) TO authenticated;
CREATE POLICY store_item_images_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='system-item-images' AND private.store_item_image_access(name,false));
CREATE POLICY store_item_images_write ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='system-item-images' AND private.store_item_image_access(name,true));
CREATE POLICY store_item_images_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='system-item-images' AND private.store_item_image_access(name,true));
CREATE POLICY store_item_images_boundary ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING(bucket_id<>'system-item-images' OR private.store_item_image_access(name,false)) WITH CHECK(bucket_id<>'system-item-images' OR private.store_item_image_access(name,true));
COMMIT;
