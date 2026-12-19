BEGIN;

CREATE TABLE private.storefronts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    description TEXT NOT NULL CHECK (char_length(description) <= 1000),
    location_id UUID,
    access TEXT NOT NULL CHECK (access IN ('members', 'staff')),
    active BOOLEAN NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    UNIQUE (id, game_system_id),
    FOREIGN KEY (location_id, game_system_id) REFERENCES public.chats(id, game_system_id)
);

CREATE TABLE private.storefront_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL,
    store_id UUID NOT NULL,
    item_id UUID,
    service_name TEXT,
    service_description TEXT,
    currency_id UUID NOT NULL,
    price NUMERIC(20,6) NOT NULL CHECK (price >= 0),
    stock INTEGER CHECK (stock >= 0),
    active BOOLEAN NOT NULL,
    promotion_price NUMERIC(20,6),
    promotion_start TIMESTAMPTZ,
    promotion_end TIMESTAMPTZ,
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (
        (item_id IS NOT NULL AND service_name IS NULL AND service_description IS NULL)
        OR (item_id IS NULL AND service_name IS NOT NULL AND char_length(service_name) BETWEEN 1 AND 80
            AND service_description IS NOT NULL AND char_length(service_description) BETWEEN 1 AND 1000)
    ),
    CHECK (
        (promotion_price IS NULL AND promotion_start IS NULL AND promotion_end IS NULL)
        OR (promotion_price IS NOT NULL AND promotion_price BETWEEN 0 AND price AND promotion_start IS NOT NULL
            AND promotion_end IS NOT NULL AND promotion_start < promotion_end)
    ),
    UNIQUE (id, game_system_id),
    FOREIGN KEY (store_id, game_system_id) REFERENCES private.storefronts(id, game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (item_id, game_system_id) REFERENCES public.items(id, game_system_id),
    FOREIGN KEY (game_system_id, currency_id) REFERENCES private.system_currencies(game_system_id, id)
);

CREATE TABLE private.storefront_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL,
    offer_id UUID NOT NULL,
    character_id UUID NOT NULL,
    currency_id UUID NOT NULL,
    store_name TEXT NOT NULL,
    offer_name TEXT NOT NULL,
    service_description TEXT,
    currency_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(20,6) NOT NULL CHECK (unit_price >= 0),
    amount NUMERIC(20,6) NOT NULL CHECK (amount = unit_price * quantity),
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (offer_id, game_system_id) REFERENCES private.storefront_offers(id, game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (character_id, game_system_id) REFERENCES public.character_wallets(character_id, game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (game_system_id, currency_id) REFERENCES private.system_currencies(game_system_id, id)
);
CREATE INDEX storefronts_system_idx ON private.storefronts(game_system_id, name, id);
CREATE INDEX storefront_offers_shop_idx ON private.storefront_offers(store_id, id);
CREATE INDEX storefront_orders_system_idx ON private.storefront_orders(game_system_id, purchased_at DESC, id DESC);
CREATE INDEX storefront_orders_character_idx ON private.storefront_orders(character_id, purchased_at DESC, id DESC);

-- Reuse the legacy purchase request namespace, including its actor-scoped advisory lock.
ALTER TABLE private.store_purchase_requests ADD COLUMN storefront_intent JSONB;

ALTER TABLE private.secondary_currency_ledger
    DROP CONSTRAINT secondary_currency_ledger_source_id_fkey,
    DROP CONSTRAINT secondary_currency_ledger_source_type_check,
    ADD CONSTRAINT secondary_currency_ledger_source_type_check CHECK (source_type IN ('exchange_debit', 'exchange_credit', 'purchase')),
    ADD COLUMN exchange_id UUID GENERATED ALWAYS AS (CASE WHEN source_type <> 'purchase' THEN source_id END) STORED
        REFERENCES private.character_currency_exchanges(id) ON DELETE CASCADE,
    ADD COLUMN storefront_order_id UUID GENERATED ALWAYS AS (CASE WHEN source_type = 'purchase' THEN source_id END) STORED
        REFERENCES private.storefront_orders(id) ON DELETE CASCADE,
    ADD COLUMN item_name_snapshot TEXT;

-- Present purchase snapshots through the existing currency history without changing exchange payloads.
DO $$
DECLARE
    definition TEXT := pg_get_functiondef('public.read_system_currencies(uuid,uuid,uuid,integer)'::regprocedure);
    target TEXT := 'currency_name_snapshot, NULL::TEXT, created_at';
BEGIN
    IF strpos(definition, target) = 0 THEN RAISE EXCEPTION 'Could not bind storefront history to wallet'; END IF;
    EXECUTE replace(definition, target, 'currency_name_snapshot, item_name_snapshot, created_at');
END;
$$;

-- Keep the legacy catalog's explicit conflict response for referenced items.
DO $$
DECLARE
    definition TEXT := pg_get_functiondef('private.manage_store_administration(text,uuid,uuid,jsonb)'::regprocedure);
    target TEXT := 'ELSIF p_action=''delete_item'' THEN';
BEGIN
    IF strpos(definition, target) = 0 THEN RAISE EXCEPTION 'Could not bind storefront references to catalog deletion'; END IF;
    EXECUTE replace(definition, target, target || $guard$
        IF EXISTS (SELECT FROM private.storefront_offers WHERE game_system_id = p_system AND item_id = p_resource)
            THEN RETURN jsonb_build_object('status','conflict'); END IF;
    $guard$);
END;
$$;
ALTER TABLE private.storefronts ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.storefront_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.storefront_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.storefronts, private.storefront_offers, private.storefront_orders FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.storefront_access(p_store private.storefronts, p_actor UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT p_store.active
       AND EXISTS (
           SELECT FROM public.game_system_memberships m
           WHERE m.game_system_id = p_store.game_system_id AND m.user_id = p_actor AND m.status = 'active'
             AND (p_store.access = 'members' OR m.role IN ('owner', 'mod'))
       )
       AND (p_store.location_id IS NULL OR (
           private.chat_permission(p_store.location_id, 'enter')
           AND NOT EXISTS (SELECT FROM private.lobby_room_settings l WHERE l.chat_id = p_store.location_id AND l.is_archived)
       ));
$$;

CREATE FUNCTION private.storefront_unit_price(p_offer private.storefront_offers, p_now TIMESTAMPTZ) RETURNS NUMERIC
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    SELECT CASE WHEN p_now >= p_offer.promotion_start AND p_now < p_offer.promotion_end
        THEN p_offer.promotion_price ELSE p_offer.price END;
$$;

CREATE FUNCTION private.storefront_decimal(p_input JSONB) RETURNS NUMERIC
LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$
    SELECT CASE WHEN jsonb_typeof(p_input) = 'string' AND (p_input #>> '{}') ~ '^[0-9]{1,14}(\.[0-9]{1,6})?$'
        THEN (p_input #>> '{}')::NUMERIC END;
$$;

CREATE FUNCTION public.read_system_storefronts(p_system UUID, p_character UUID DEFAULT NULL, p_page INTEGER DEFAULT 1) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    managing BOOLEAN := p_character IS NULL;
    shops JSONB;
    offers JSONB;
    orders JSONB;
BEGIN
    IF NOT private.currency_access(p_system, actor) OR NOT private.system_module_enabled(p_system, 'store')
        THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000 THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF managing AND NOT EXISTS (
        SELECT FROM public.game_systems WHERE id = p_system AND owner_user_id = actor
    ) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF NOT managing AND NOT EXISTS (
        SELECT FROM public.characters WHERE id = p_character AND game_system_id = p_system AND user_id = actor AND status = 'active'
    ) THEN RETURN '{"status":"not_found"}'; END IF;

    WITH visible AS (
        SELECT s.*, c.name AS location_name FROM private.storefronts s
        LEFT JOIN public.chats c ON c.id = s.location_id
        WHERE s.game_system_id = p_system AND (managing OR private.storefront_access(s, actor))
    )
    SELECT COALESCE(jsonb_agg(to_jsonb(v) - 'game_system_id' ORDER BY v.name, v.id), '[]')
    INTO shops FROM visible v;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', o.id, 'store_id', o.store_id, 'item_id', o.item_id, 'name', COALESCE(i.name, o.service_name),
        'description', COALESCE(i.description, o.service_description, ''), 'currency_id', c.id,
        'currency_name', CASE WHEN c.code = 'primary' THEN g.currency_name ELSE c.name END,
        'price', trim_scale(o.price)::TEXT, 'stock', o.stock, 'active', o.active,
        'promotion_price', trim_scale(o.promotion_price)::TEXT, 'promotion_start', o.promotion_start,
        'promotion_end', o.promotion_end, 'revision', o.revision,
        'unit_price', trim_scale(private.storefront_unit_price(o, statement_timestamp()))::TEXT,
        'balance', CASE WHEN NOT managing THEN trim_scale(CASE WHEN c.code = 'primary' THEN w.balance ELSE COALESCE(b.balance, 0) END)::TEXT END
    ) ORDER BY COALESCE(i.name, o.service_name), o.id), '[]')
    INTO offers
    FROM private.storefront_offers o
    JOIN private.storefronts s ON s.id = o.store_id
    JOIN private.system_currencies c ON c.id = o.currency_id
    JOIN public.game_systems g ON g.id = o.game_system_id
    LEFT JOIN public.items i ON i.id = o.item_id
    LEFT JOIN public.character_wallets w ON w.character_id = p_character
    LEFT JOIN private.character_currency_balances b ON b.character_id = p_character AND b.currency_id = c.id
    WHERE o.game_system_id = p_system AND (managing OR
        (private.storefront_access(s, actor) AND o.active AND c.active AND NOT COALESCE(i.is_archived, false)));

    SELECT COALESCE(jsonb_agg(r.document ORDER BY r.purchased_at DESC, r.id DESC), '[]') INTO orders
    FROM (
        SELECT o.id, o.purchased_at, (to_jsonb(o) - ARRAY['game_system_id','character_id','offer_id','currency_id','unit_price'])
            || jsonb_build_object('amount', trim_scale(o.amount)::TEXT, 'character_name', c.character_name) AS document
        FROM private.storefront_orders o JOIN public.characters c ON c.id = o.character_id
        WHERE o.game_system_id = p_system AND (managing OR o.character_id = p_character)
        ORDER BY o.purchased_at DESC, o.id DESC LIMIT 21 OFFSET ((p_page - 1) * 20)
    ) r;
    RETURN jsonb_build_object('status', 'ok', 'stores', shops, 'offers', offers, 'orders', orders - 20,
        'has_more', jsonb_array_length(orders) > 20,
        'items', CASE WHEN managing THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name) ORDER BY i.name, i.id)
            FROM public.items i WHERE i.game_system_id = p_system AND NOT i.is_archived), '[]') ELSE '[]'::JSONB END,
        'locations', CASE WHEN managing THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) ORDER BY c.name, c.id)
            FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id = c.id
            WHERE c.game_system_id = p_system AND c.status = 'active' AND NOT COALESCE(l.is_archived, false)), '[]') ELSE '[]'::JSONB END,
        'currencies', CASE WHEN managing THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
            'id', c.id, 'name', CASE WHEN c.code = 'primary' THEN g.currency_name ELSE c.name END, 'active', c.active) ORDER BY c.code)
            FROM private.system_currencies c JOIN public.game_systems g ON g.id = c.game_system_id WHERE c.game_system_id = p_system), '[]') ELSE '[]'::JSONB END);
END;
$$;

CREATE FUNCTION public.configure_system_storefront(p_system UUID, p_action TEXT, p_input JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    row_store private.storefronts;
    row_offer private.storefront_offers;
    currency private.system_currencies;
    target UUID;
    shop_id UUID;
    room_id UUID;
    catalog_item UUID;
    currency_key UUID;
    expected INTEGER;
    active_value BOOLEAN;
    name_value TEXT;
    description_value TEXT;
    access_value TEXT;
    price_value NUMERIC;
    stock_value INTEGER;
    promotion_value NUMERIC;
    starts TIMESTAMPTZ;
    ends TIMESTAMPTZ;
    new_revision INTEGER;
BEGIN
    IF NOT private.currency_access(p_system, actor) OR NOT private.system_module_enabled(p_system, 'store')
        THEN RETURN '{"status":"forbidden"}'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id = p_system AND owner_user_id = actor FOR NO KEY UPDATE;
    IF NOT FOUND OR NOT private.currency_access(p_system, actor) OR NOT private.system_module_enabled(p_system, 'store')
        THEN RETURN '{"status":"forbidden"}'; END IF;

    IF jsonb_typeof(p_input) IS DISTINCT FROM 'object'
        OR jsonb_typeof(p_input->'active') IS DISTINCT FROM 'boolean'
        OR jsonb_typeof(p_input->'expected_revision') IS DISTINCT FROM 'number'
        OR COALESCE(p_input->>'expected_revision','') !~ '^[0-9]{1,9}$'
        OR COALESCE(jsonb_typeof(p_input->'id'),'') NOT IN ('string','null')
        THEN RETURN '{"status":"invalid_input"}'; END IF;

    target := (p_input->>'id')::UUID;
    expected := (p_input->>'expected_revision')::INTEGER;
    active_value := (p_input->>'active')::BOOLEAN;
    IF (target IS NULL) <> (expected = 0) THEN RETURN '{"status":"invalid_input"}'; END IF;

    IF p_action = 'store' THEN
        IF p_input - ARRAY['id','name','description','location_id','access','active','expected_revision'] <> '{}'::JSONB
            OR jsonb_typeof(p_input->'name') IS DISTINCT FROM 'string'
            OR jsonb_typeof(p_input->'description') IS DISTINCT FROM 'string'
            OR COALESCE(jsonb_typeof(p_input->'location_id'),'') NOT IN ('string','null')
            OR COALESCE(p_input->>'access','') NOT IN ('members','staff') THEN RETURN '{"status":"invalid_input"}'; END IF;
        name_value := btrim(p_input->>'name');
        description_value := btrim(p_input->>'description');
        room_id := (p_input->>'location_id')::UUID;
        access_value := p_input->>'access';
        IF length(name_value) NOT BETWEEN 1 AND 80 OR length(description_value) > 1000
            THEN RETURN '{"status":"invalid_input"}'; END IF;
        SELECT * INTO row_store FROM private.storefronts WHERE game_system_id = p_system AND id = target;
        IF target IS NOT NULL AND row_store.id IS NULL THEN RETURN '{"status":"not_found"}'; END IF;
        IF row_store.id IS NOT NULL AND row_store.revision <> expected THEN RETURN '{"status":"conflict"}'; END IF;
        IF room_id IS NOT NULL AND room_id IS DISTINCT FROM row_store.location_id AND NOT EXISTS (
            SELECT FROM public.chats ch LEFT JOIN private.lobby_room_settings l ON l.chat_id = ch.id
            WHERE ch.id = room_id AND ch.game_system_id = p_system AND ch.status = 'active' AND NOT COALESCE(l.is_archived, false)
        ) THEN RETURN '{"status":"not_found"}'; END IF;

        IF target IS NULL THEN
            INSERT INTO private.storefronts(game_system_id, name, description, location_id, access, active)
            VALUES (p_system, name_value, description_value, room_id, access_value, active_value)
            RETURNING id, revision INTO target, new_revision;
        ELSE
            UPDATE private.storefronts SET name = name_value, description = description_value, location_id = room_id,
                access = access_value, active = active_value, revision = revision + 1
            WHERE id = target RETURNING revision INTO new_revision;
        END IF;
    ELSIF p_action = 'offer' THEN
        IF NOT p_input ?& ARRAY['store_id','currency_id','item_id','service_name','service_description','price','stock',
                'promotion_price','promotion_start','promotion_end']
            OR p_input - ARRAY['id','store_id','currency_id','item_id','service_name','service_description','price','stock',
                'promotion_price','promotion_start','promotion_end','expected_revision','active'] <> '{}'::JSONB
            OR jsonb_typeof(p_input->'store_id') IS DISTINCT FROM 'string'
            OR jsonb_typeof(p_input->'currency_id') IS DISTINCT FROM 'string'
            OR EXISTS (SELECT FROM jsonb_each(p_input) e WHERE e.key IN ('item_id','service_name','service_description',
                'promotion_price','promotion_start','promotion_end') AND jsonb_typeof(e.value) NOT IN ('null','string'))
            OR (p_input->'stock' <> 'null' AND (jsonb_typeof(p_input->'stock') <> 'number'
                OR (p_input->>'stock') !~ '^[0-9]{1,10}$')) THEN RETURN '{"status":"invalid_input"}'; END IF;
        shop_id := (p_input->>'store_id')::UUID;
        currency_key := (p_input->>'currency_id')::UUID;
        catalog_item := (p_input->>'item_id')::UUID;
        name_value := btrim(p_input->>'service_name');
        description_value := btrim(p_input->>'service_description');
        price_value := private.storefront_decimal(p_input->'price');
        promotion_value := private.storefront_decimal(p_input->'promotion_price');
        stock_value := (p_input->>'stock')::INTEGER;
        starts := (p_input->>'promotion_start')::TIMESTAMPTZ;
        ends := (p_input->>'promotion_end')::TIMESTAMPTZ;

        IF price_value IS NULL OR (catalog_item IS NULL AND (
                COALESCE(length(name_value), 0) NOT BETWEEN 1 AND 80
                OR COALESCE(length(description_value), 0) NOT BETWEEN 1 AND 1000
            )) OR (catalog_item IS NOT NULL AND (name_value IS NOT NULL OR description_value IS NOT NULL))
            OR (p_input->'promotion_price' = 'null' AND (starts IS NOT NULL OR ends IS NOT NULL))
            OR (p_input->'promotion_price' <> 'null' AND (promotion_value IS NULL OR promotion_value > price_value
                OR starts IS NULL OR ends IS NULL OR NOT isfinite(starts) OR NOT isfinite(ends) OR starts >= ends))
            THEN RETURN '{"status":"invalid_input"}'; END IF;

        IF NOT EXISTS (SELECT FROM private.storefronts WHERE id = shop_id AND game_system_id = p_system)
            THEN RETURN '{"status":"not_found"}'; END IF;
        SELECT * INTO row_offer FROM private.storefront_offers WHERE game_system_id = p_system AND store_id = shop_id AND id = target;
        IF target IS NOT NULL AND row_offer.id IS NULL THEN RETURN '{"status":"not_found"}'; END IF;
        IF row_offer.id IS NOT NULL AND row_offer.revision <> expected THEN RETURN '{"status":"conflict"}'; END IF;
        SELECT * INTO currency FROM private.system_currencies WHERE game_system_id = p_system AND id = currency_key;
        IF currency.id IS NULL OR (active_value AND NOT currency.active) OR (catalog_item IS NOT NULL AND NOT EXISTS (
            SELECT FROM public.items WHERE id = catalog_item AND game_system_id = p_system AND (NOT active_value OR NOT is_archived)
        )) THEN RETURN '{"status":"not_found"}'; END IF;
        IF trunc(price_value, currency.precision) <> price_value
            OR trunc(promotion_value, currency.precision) <> promotion_value THEN RETURN '{"status":"invalid_input"}'; END IF;

        IF target IS NULL THEN
            INSERT INTO private.storefront_offers(game_system_id, store_id, item_id, service_name, service_description,
                currency_id, price, stock, active, promotion_price, promotion_start, promotion_end)
            VALUES (p_system, shop_id, catalog_item, name_value, description_value,
                currency_key, price_value, stock_value, active_value, promotion_value, starts, ends)
            RETURNING id, revision INTO target, new_revision;
        ELSE
            UPDATE private.storefront_offers SET item_id = catalog_item, service_name = name_value, service_description = description_value,
                currency_id = currency_key, price = price_value, stock = stock_value, active = active_value,
                promotion_price = promotion_value, promotion_start = starts, promotion_end = ends, revision = revision + 1
            WHERE id = target RETURNING revision INTO new_revision;
        END IF;
    ELSE
        RETURN '{"status":"invalid_input"}';
    END IF;

    PERFORM private.write_system_audit(p_system, 'save_storefront_' || p_action, 'storefront', target,
        jsonb_build_object('revision', expected), jsonb_build_object('revision', new_revision, 'is_active', active_value));
    RETURN jsonb_build_object('status','ok','id',target,'revision',new_revision);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR invalid_datetime_format OR datetime_field_overflow THEN
    RETURN '{"status":"invalid_input"}';
END;
$$;

CREATE FUNCTION public.purchase_storefront_offer(p_system UUID, p_character UUID, p_offer UUID, p_request UUID,
    p_quantity INTEGER, p_revision INTEGER, p_price TEXT, p_currency UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    previous private.store_purchase_requests;
    shop private.storefronts;
    offer private.storefront_offers;
    item public.items;
    currency private.system_currencies;
    currency_label TEXT;
    offer_label TEXT;
    unit_price NUMERIC;
    amount NUMERIC;
    remaining NUMERIC;
    expected NUMERIC := private.storefront_decimal(to_jsonb(p_price));
    purchase UUID;
    purchased_time TIMESTAMPTZ;
    intent JSONB;
    receipt JSONB;
BEGIN
    IF NOT private.currency_access(p_system, actor) OR NOT private.system_module_enabled(p_system, 'store')
        THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_request IS NULL OR p_offer IS NULL OR p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 1000000
        OR p_revision IS NULL OR p_revision < 1 OR expected IS NULL OR p_currency IS NULL
        THEN RETURN '{"status":"invalid_input"}'; END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(actor::TEXT || p_request::TEXT, 0));
    PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system
        AND user_id = actor AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.currency_access(p_system, actor) OR NOT private.system_module_enabled(p_system, 'store')
        THEN RETURN '{"status":"forbidden"}'; END IF;

    intent := jsonb_build_object('revision', p_revision, 'price', expected, 'currency_id', p_currency);
    SELECT * INTO previous FROM private.store_purchase_requests WHERE actor_user_id = actor AND request_key = p_request;
    IF FOUND THEN
        IF previous.game_system_id <> p_system OR previous.character_id <> p_character OR previous.offer_id <> p_offer
            OR previous.quantity <> p_quantity OR previous.storefront_intent IS DISTINCT FROM intent
            THEN RETURN '{"status":"idempotency_conflict"}'; END IF;
        RETURN previous.response;
    END IF;

    SELECT * INTO offer FROM private.storefront_offers WHERE id = p_offer AND game_system_id = p_system FOR UPDATE;
    IF NOT FOUND OR NOT offer.active THEN RETURN '{"status":"unavailable"}'; END IF;
    SELECT * INTO shop FROM private.storefronts WHERE id = offer.store_id AND game_system_id = p_system;
    IF NOT private.storefront_access(shop, actor) THEN RETURN '{"status":"unavailable"}'; END IF;
    IF offer.stock IS NOT NULL AND offer.stock < p_quantity THEN RETURN '{"status":"unavailable"}'; END IF;
    IF offer.item_id IS NOT NULL THEN
        SELECT * INTO item FROM public.items WHERE id = offer.item_id AND game_system_id = p_system AND NOT is_archived FOR SHARE;
        IF NOT FOUND THEN RETURN '{"status":"unavailable"}'; END IF;
    END IF;
    offer_label := COALESCE(item.name, offer.service_name);
    SELECT * INTO currency FROM private.system_currencies WHERE id = offer.currency_id AND game_system_id = p_system AND active;
    IF NOT FOUND THEN RETURN '{"status":"unavailable"}'; END IF;
    currency_label := currency.name;
    IF currency.code = 'primary' THEN SELECT currency_name INTO currency_label FROM public.game_systems WHERE id = p_system; END IF;

    -- Use the wallet row that serializes legacy purchases and conversions, including secondary currencies.
    SELECT w.balance INTO remaining FROM public.character_wallets w
    WHERE w.character_id = p_character AND w.game_system_id = p_system FOR UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    IF currency.code <> 'primary' THEN
        SELECT COALESCE((SELECT b.balance FROM private.character_currency_balances b
            WHERE b.character_id = p_character AND b.currency_id = currency.id), 0) INTO remaining;
    END IF;
    unit_price := private.storefront_unit_price(offer, clock_timestamp());
    IF offer.revision <> p_revision OR currency.id <> p_currency OR unit_price <> expected
        THEN RETURN '{"status":"price_changed"}'; END IF;
    amount := unit_price * p_quantity;
    IF amount > remaining THEN RETURN '{"status":"insufficient_funds"}'; END IF;

    IF offer.item_id IS NOT NULL THEN
        INSERT INTO public.character_inventory(character_id, item_id, quantity)
        VALUES (p_character, offer.item_id, p_quantity)
        ON CONFLICT (character_id, item_id, metadata)
        DO UPDATE SET quantity = public.character_inventory.quantity + EXCLUDED.quantity;
    END IF;
    IF offer.stock IS NOT NULL THEN
        UPDATE private.storefront_offers SET stock = stock - p_quantity, revision = revision + 1 WHERE id = p_offer;
    END IF;
    INSERT INTO private.storefront_orders(game_system_id, offer_id, character_id, currency_id,
        store_name, offer_name, service_description, currency_name, quantity, unit_price, amount)
    VALUES (p_system, p_offer, p_character, currency.id, shop.name, offer_label, offer.service_description, currency_label,
        p_quantity, unit_price, amount) RETURNING id, purchased_at INTO purchase, purchased_time;

    remaining := remaining - amount;
    IF amount > 0 AND currency.code = 'primary' THEN
        UPDATE public.character_wallets SET balance = remaining WHERE character_id = p_character;
        INSERT INTO public.character_currency_ledger(character_id, game_system_id, amount, balance_after, source_type, source_id,
            currency_name_snapshot, item_id_snapshot, item_name_snapshot, created_at)
        VALUES (p_character, p_system, -amount, remaining, 'purchase', purchase, currency_label, item.id, offer_label, purchased_time);
    ELSIF amount > 0 THEN
        UPDATE private.character_currency_balances SET balance = remaining
            WHERE character_id = p_character AND currency_id = currency.id;
        INSERT INTO private.secondary_currency_ledger(character_id, game_system_id, currency_id, amount, balance_after, source_type,
            source_id, currency_name_snapshot, item_name_snapshot, created_at)
        VALUES (p_character, p_system, currency.id, -amount, remaining, 'purchase', purchase, currency_label, offer_label, purchased_time);
    END IF;

    receipt := jsonb_build_object('status','purchased','purchase_id',purchase,'name',offer_label,'item_id',item.id,
        'currency_name',currency_label,'quantity',p_quantity,'amount',trim_scale(amount)::TEXT,'balance',trim_scale(remaining)::TEXT);
    INSERT INTO private.store_purchase_requests(actor_user_id, request_key, game_system_id, character_id, offer_id, quantity, response, storefront_intent)
    VALUES (actor, p_request, p_system, p_character, p_offer, p_quantity, receipt, intent);
    RETURN receipt;
EXCEPTION WHEN numeric_value_out_of_range THEN
    RETURN '{"status":"invalid_input"}';
END;
$$;

REVOKE ALL ON FUNCTION private.storefront_access(private.storefronts, UUID),
    private.storefront_unit_price(private.storefront_offers, TIMESTAMPTZ), private.storefront_decimal(JSONB)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_system_storefronts(UUID, UUID, INTEGER),
    public.configure_system_storefront(UUID, TEXT, JSONB),
    public.purchase_storefront_offer(UUID, UUID, UUID, UUID, INTEGER, INTEGER, TEXT, UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_system_storefronts(UUID, UUID, INTEGER),
    public.configure_system_storefront(UUID, TEXT, JSONB),
    public.purchase_storefront_offer(UUID, UUID, UUID, UUID, INTEGER, INTEGER, TEXT, UUID) TO authenticated;

COMMIT;
