BEGIN;

CREATE TABLE private.system_currencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
    code TEXT NOT NULL CHECK (code ~ '^[a-z][a-z0-9_-]{0,23}$'),
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    symbol TEXT NOT NULL DEFAULT '' CHECK (length(symbol) <= 12),
    image_url TEXT CHECK (image_url ~ '^https://[^[:space:]]+$' AND length(image_url) <= 2048),
    precision SMALLINT NOT NULL CHECK (precision BETWEEN 0 AND 6),
    active BOOLEAN NOT NULL DEFAULT true,
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (code <> 'primary' OR (precision = 2 AND active)),
    UNIQUE (game_system_id, id),
    UNIQUE (game_system_id, code)
);

INSERT INTO private.system_currencies(game_system_id, code, name, precision)
SELECT id, 'primary', btrim(currency_name), 2 FROM public.game_systems;

CREATE FUNCTION private.create_primary_currency() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    INSERT INTO private.system_currencies(game_system_id, code, name, precision)
    VALUES (NEW.id, 'primary', btrim(NEW.currency_name), 2);
    RETURN NEW;
END;
$$;
CREATE TRIGGER create_primary_currency AFTER INSERT ON public.game_systems
FOR EACH ROW EXECUTE FUNCTION private.create_primary_currency();

CREATE FUNCTION private.revise_primary_currency() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    UPDATE private.system_currencies SET revision = revision + 1 WHERE game_system_id = NEW.id AND code = 'primary';
    RETURN NEW;
END;
$$;
CREATE TRIGGER revise_primary_currency AFTER UPDATE OF currency_name, currency_image_url ON public.game_systems
FOR EACH ROW WHEN (OLD.currency_name IS DISTINCT FROM NEW.currency_name OR OLD.currency_image_url IS DISTINCT FROM NEW.currency_image_url)
EXECUTE FUNCTION private.revise_primary_currency();
CREATE TABLE private.character_currency_balances (
    character_id UUID NOT NULL,
    game_system_id UUID NOT NULL,
    currency_id UUID NOT NULL,
    balance NUMERIC(20,6) NOT NULL CHECK (balance >= 0),
    PRIMARY KEY (character_id, currency_id),
    FOREIGN KEY (character_id, game_system_id) REFERENCES public.character_wallets(character_id, game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (game_system_id, currency_id) REFERENCES private.system_currencies(game_system_id, id) ON DELETE CASCADE
);

CREATE TABLE private.currency_conversion_rates (
    game_system_id UUID NOT NULL,
    from_currency_id UUID NOT NULL,
    to_currency_id UUID NOT NULL,
    rate NUMERIC(20,8) NOT NULL CHECK (rate > 0),
    active BOOLEAN NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (from_currency_id <> to_currency_id),
    PRIMARY KEY (from_currency_id, to_currency_id),
    FOREIGN KEY (game_system_id, from_currency_id) REFERENCES private.system_currencies(game_system_id, id) ON DELETE CASCADE,
    FOREIGN KEY (game_system_id, to_currency_id) REFERENCES private.system_currencies(game_system_id, id) ON DELETE CASCADE
);

CREATE TABLE private.character_currency_exchanges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID NOT NULL,
    game_system_id UUID NOT NULL,
    request_id UUID NOT NULL,
    request JSONB NOT NULL,
    receipt JSONB NOT NULL,
    UNIQUE (character_id, request_id),
    FOREIGN KEY (character_id, game_system_id) REFERENCES public.character_wallets(character_id, game_system_id) ON DELETE CASCADE
);

CREATE TABLE private.secondary_currency_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID NOT NULL,
    game_system_id UUID NOT NULL,
    currency_id UUID NOT NULL,
    amount NUMERIC(20,6) NOT NULL CHECK (amount <> 0),
    balance_after NUMERIC(20,6) NOT NULL CHECK (balance_after >= 0),
    source_type TEXT NOT NULL CHECK (source_type IN ('exchange_debit', 'exchange_credit')),
    source_id UUID NOT NULL REFERENCES private.character_currency_exchanges(id) ON DELETE CASCADE,
    currency_name_snapshot TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source_type, source_id),
    FOREIGN KEY (character_id, game_system_id) REFERENCES public.character_wallets(character_id, game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (game_system_id, currency_id) REFERENCES private.system_currencies(game_system_id, id) ON DELETE CASCADE
);
CREATE INDEX secondary_currency_ledger_history_idx ON private.secondary_currency_ledger(character_id, currency_id, created_at DESC, id DESC);
CREATE INDEX secondary_currency_ledger_recent_idx ON private.secondary_currency_ledger(character_id, created_at DESC, id DESC);

ALTER TABLE private.system_currencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.character_currency_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.currency_conversion_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.character_currency_exchanges ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.secondary_currency_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_currencies, private.character_currency_balances, private.currency_conversion_rates,
    private.character_currency_exchanges, private.secondary_currency_ledger FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.currency_access(p_system UUID, p_actor UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT p_actor IS NOT NULL AND private.system_entry_allowed(p_system, p_actor)
        AND private.system_module_enabled(p_system, 'economy')
        AND EXISTS (SELECT FROM public.game_system_memberships
            WHERE game_system_id = p_system AND user_id = p_actor AND status = 'active');
$$;

CREATE FUNCTION public.read_system_currencies(p_system UUID, p_character UUID DEFAULT NULL,
    p_currency UUID DEFAULT NULL, p_page INTEGER DEFAULT 1) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    catalog JSONB;
    rates JSONB;
    entries JSONB;
    primary_id UUID;
    is_owner BOOLEAN;
BEGIN
    IF NOT private.currency_access(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000 OR (p_character IS NULL AND p_currency IS NOT NULL) THEN
        RETURN '{"status":"invalid_input"}';
    END IF;
    IF p_character IS NOT NULL AND NOT EXISTS (
        SELECT FROM public.characters WHERE id = p_character AND game_system_id = p_system
            AND user_id = actor AND status = 'active'
    ) THEN RETURN '{"status":"not_found"}'; END IF;
    IF p_currency IS NOT NULL AND NOT EXISTS (
        SELECT FROM private.system_currencies WHERE id = p_currency AND game_system_id = p_system
    ) THEN RETURN '{"status":"not_found"}'; END IF;

    SELECT owner_user_id = actor INTO is_owner FROM public.game_systems WHERE id = p_system;
    SELECT id INTO primary_id FROM private.system_currencies WHERE game_system_id = p_system AND code = 'primary';
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', c.id, 'code', c.code, 'name', CASE WHEN c.code = 'primary' THEN s.currency_name ELSE c.name END,
        'symbol', c.symbol, 'image_url', CASE WHEN c.code = 'primary' THEN s.currency_image_url ELSE c.image_url END,
        'precision', c.precision, 'active', c.active, 'revision', c.revision,
        'balance', CASE WHEN p_character IS NOT NULL THEN
            trim_scale(CASE WHEN c.code = 'primary' THEN w.balance ELSE COALESCE(b.balance, 0) END)::TEXT END
    ) ORDER BY (c.code <> 'primary'), c.code), '[]'::JSONB) INTO catalog
    FROM private.system_currencies c JOIN public.game_systems s ON s.id = c.game_system_id
    LEFT JOIN public.character_wallets w ON w.character_id = p_character AND w.game_system_id = s.id
    LEFT JOIN private.character_currency_balances b ON b.character_id = p_character AND b.currency_id = c.id
    WHERE c.game_system_id = p_system;
    SELECT COALESCE(jsonb_agg(jsonb_build_object('from_currency_id', r.from_currency_id, 'to_currency_id', r.to_currency_id,
        'rate', trim_scale(r.rate)::TEXT, 'active', r.active, 'revision', r.revision)
        ORDER BY r.from_currency_id, r.to_currency_id), '[]'::JSONB) INTO rates
    FROM private.currency_conversion_rates r
    JOIN private.system_currencies f ON f.id = r.from_currency_id
    JOIN private.system_currencies t ON t.id = r.to_currency_id
    WHERE r.game_system_id = p_system AND ((p_character IS NULL AND is_owner) OR (r.active AND f.active AND t.active));
    IF p_character IS NOT NULL THEN
        SELECT COALESCE(jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC, h.id DESC), '[]'::JSONB) INTO entries
        FROM (
            SELECT * FROM (
                SELECT id, primary_id AS currency_id, trim_scale(amount)::TEXT AS amount,
                    trim_scale(balance_after)::TEXT AS balance_after, source_type, source_id, currency_name_snapshot,
                    item_name_snapshot, created_at
                FROM public.character_currency_ledger
                WHERE character_id = p_character AND game_system_id = p_system AND (p_currency IS NULL OR p_currency = primary_id)
                UNION ALL
                SELECT id, currency_id, trim_scale(amount)::TEXT, trim_scale(balance_after)::TEXT, source_type, source_id,
                    currency_name_snapshot, NULL::TEXT, created_at
                FROM private.secondary_currency_ledger
                WHERE character_id = p_character AND game_system_id = p_system AND (p_currency IS NULL OR currency_id = p_currency)
            ) history ORDER BY created_at DESC, id DESC LIMIT 21 OFFSET ((p_page - 1) * 20)
        ) h;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'currencies', catalog, 'rates', rates,
        'entries', COALESCE(entries - 20, '[]'::JSONB), 'has_more', COALESCE(jsonb_array_length(entries) > 20, false));
END;
$$;

CREATE FUNCTION public.configure_system_currency(p_system UUID, p_action TEXT, p_input JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    owner_id UUID;
    currency private.system_currencies;
    current_rate private.currency_conversion_rates;
    revision_expected INTEGER;
    from_id UUID;
    to_id UUID;
    code_value TEXT;
    name_value TEXT;
    symbol_value TEXT;
    image_value TEXT;
    precision_value INTEGER;
    decimal_value NUMERIC;
    active_value BOOLEAN;
    changed_id UUID;
    new_revision INTEGER;
BEGIN
    IF NOT private.currency_access(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT owner_user_id INTO owner_id FROM public.game_systems WHERE id = p_system AND owner_user_id = actor FOR NO KEY UPDATE;
    IF owner_id IS DISTINCT FROM actor OR NOT private.currency_access(p_system, actor) OR NOT EXISTS (
        SELECT FROM public.game_system_memberships
        WHERE game_system_id = p_system AND user_id = actor AND status = 'active' AND role = 'owner'
    ) THEN RETURN '{"status":"forbidden"}'; END IF;

    IF jsonb_typeof(p_input) IS DISTINCT FROM 'object'
        OR jsonb_typeof(p_input->'active') IS DISTINCT FROM 'boolean'
        OR jsonb_typeof(p_input->'expected_revision') IS DISTINCT FROM 'number'
        OR COALESCE(p_input->>'expected_revision', '') !~ '^[0-9]{1,9}$' THEN RETURN '{"status":"invalid_input"}'; END IF;
    revision_expected := (p_input->>'expected_revision')::INTEGER;
    active_value := (p_input->>'active')::BOOLEAN;
    IF p_action = 'currency' THEN
        IF p_input - ARRAY['code','name','symbol','image_url','precision','active','expected_revision'] <> '{}'::JSONB
            OR jsonb_typeof(p_input->'code') IS DISTINCT FROM 'string'
            OR jsonb_typeof(p_input->'name') IS DISTINCT FROM 'string'
            OR jsonb_typeof(p_input->'symbol') IS DISTINCT FROM 'string'
            OR COALESCE(jsonb_typeof(p_input->'image_url'), '') NOT IN ('null','string')
            OR jsonb_typeof(p_input->'precision') IS DISTINCT FROM 'number'
            OR COALESCE(p_input->>'precision', '') !~ '^[0-6]$' THEN RETURN '{"status":"invalid_input"}'; END IF;
        code_value := p_input->>'code';
        name_value := btrim(p_input->>'name');
        symbol_value := btrim(p_input->>'symbol');
        image_value := p_input->>'image_url';
        precision_value := (p_input->>'precision')::INTEGER;
        IF code_value !~ '^[a-z][a-z0-9_-]{0,23}$' OR length(name_value) NOT BETWEEN 1 AND 80
            OR length(symbol_value) > 12 OR (image_value IS NOT NULL AND
                (image_value !~ '^https://[^[:space:]]+$' OR length(image_value) > 2048)) THEN RETURN '{"status":"invalid_input"}'; END IF;
        SELECT * INTO currency FROM private.system_currencies WHERE game_system_id = p_system AND code = code_value;
        IF COALESCE(currency.revision, 0) <> revision_expected THEN RETURN '{"status":"conflict"}'; END IF;
        IF currency.id IS NOT NULL AND (precision_value <> currency.precision OR (code_value = 'primary' AND NOT active_value))
            THEN RETURN '{"status":"invalid_input"}'; END IF;
        IF currency.id IS NULL THEN
            INSERT INTO private.system_currencies(game_system_id, code, name, symbol, image_url, precision, active)
            VALUES (p_system, code_value, name_value, symbol_value, image_value, precision_value, active_value)
            RETURNING id, revision INTO changed_id, new_revision;
        ELSE
            IF code_value = 'primary' THEN
                UPDATE public.game_systems SET currency_name = name_value, currency_image_url = image_value WHERE id = p_system;
            END IF;
            UPDATE private.system_currencies SET name = name_value, symbol = symbol_value,
                image_url = image_value, active = active_value, revision = currency.revision + 1
            WHERE id = currency.id RETURNING id, revision INTO changed_id, new_revision;
        END IF;
    ELSIF p_action = 'rate' THEN
        IF p_input - ARRAY['from_currency_id','to_currency_id','rate','active','expected_revision'] <> '{}'::JSONB
            OR jsonb_typeof(p_input->'rate') IS DISTINCT FROM 'string'
            OR COALESCE(p_input->>'rate', '') !~ '^[0-9]{1,12}(\.[0-9]{1,8})?$'
            OR COALESCE(p_input->>'from_currency_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
            OR COALESCE(p_input->>'to_currency_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
            THEN RETURN '{"status":"invalid_input"}'; END IF;
        from_id := (p_input->>'from_currency_id')::UUID;
        to_id := (p_input->>'to_currency_id')::UUID;
        decimal_value := (p_input->>'rate')::NUMERIC;
        IF from_id = to_id OR decimal_value <= 0 THEN RETURN '{"status":"invalid_input"}'; END IF;
        IF (SELECT count(*) FROM private.system_currencies WHERE game_system_id = p_system
            AND id IN (from_id, to_id)) <> 2 THEN RETURN '{"status":"not_found"}'; END IF;
        SELECT * INTO current_rate FROM private.currency_conversion_rates
        WHERE game_system_id = p_system AND from_currency_id = from_id AND to_currency_id = to_id;
        IF COALESCE(current_rate.revision, 0) <> revision_expected THEN RETURN '{"status":"conflict"}'; END IF;
        INSERT INTO private.currency_conversion_rates AS r (game_system_id, from_currency_id, to_currency_id, rate, active)
        VALUES (p_system, from_id, to_id, decimal_value, active_value)
        ON CONFLICT (from_currency_id, to_currency_id) DO UPDATE SET rate = EXCLUDED.rate,
            active = EXCLUDED.active, revision = r.revision + 1
        RETURNING revision INTO new_revision;
        changed_id := from_id;
    ELSE
        RETURN '{"status":"invalid_input"}';
    END IF;
    PERFORM private.write_system_audit(p_system, 'currency.' || p_action, 'currency', changed_id,
        jsonb_build_object('revision', revision_expected),
        jsonb_build_object('revision', new_revision, 'is_active', active_value));
    RETURN jsonb_build_object('status','ok','revision',new_revision);
END;
$$;

-- The primary wallet lock is shared with purchases, event and daily rewards.
CREATE FUNCTION public.exchange_character_currency(p_system UUID, p_character UUID, p_input JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    source_currency private.system_currencies;
    target_currency private.system_currencies;
    quote private.currency_conversion_rates;
    previous private.character_currency_exchanges;
    exchange_id UUID := gen_random_uuid();
    request_id_value UUID;
    from_id UUID;
    to_id UUID;
    rate_revision INTEGER;
    debit NUMERIC;
    credit NUMERIC;
    primary_balance NUMERIC;
    source_balance NUMERIC;
    target_balance NUMERIC;
    request_data JSONB;
    receipt JSONB;
    entry_time TIMESTAMPTZ;
BEGIN
    IF NOT private.currency_access(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF jsonb_typeof(p_input) IS DISTINCT FROM 'object'
        OR p_input - ARRAY['request_id','from_currency_id','to_currency_id','amount','rate_revision'] <> '{}'::JSONB
        OR COALESCE(p_input->>'request_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        OR COALESCE(p_input->>'from_currency_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        OR COALESCE(p_input->>'to_currency_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        OR jsonb_typeof(p_input->'amount') IS DISTINCT FROM 'string'
        OR COALESCE(p_input->>'amount', '') !~ '^[0-9]{1,14}(\.[0-9]{1,6})?$'
        OR jsonb_typeof(p_input->'rate_revision') IS DISTINCT FROM 'number'
        OR COALESCE(p_input->>'rate_revision', '') !~ '^[1-9][0-9]{0,8}$'
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    request_id_value := (p_input->>'request_id')::UUID;
    from_id := (p_input->>'from_currency_id')::UUID;
    to_id := (p_input->>'to_currency_id')::UUID;
    rate_revision := (p_input->>'rate_revision')::INTEGER;
    debit := (p_input->>'amount')::NUMERIC;
    IF from_id = to_id OR debit <= 0 THEN RETURN '{"status":"invalid_input"}'; END IF;

    PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system
        AND user_id = actor AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.currency_access(p_system, actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT balance INTO primary_balance FROM public.character_wallets
        WHERE character_id = p_character AND game_system_id = p_system FOR UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;

    request_data := jsonb_build_object('from_currency_id', from_id, 'to_currency_id', to_id,
        'amount', debit, 'rate_revision', rate_revision);
    SELECT * INTO previous FROM private.character_currency_exchanges
        WHERE character_id = p_character AND request_id = request_id_value;
    IF FOUND THEN
        IF previous.request IS DISTINCT FROM request_data THEN RETURN '{"status":"idempotency_conflict"}'; END IF;
        RETURN previous.receipt;
    END IF;

    SELECT * INTO source_currency FROM private.system_currencies WHERE game_system_id = p_system AND id = from_id;
    SELECT * INTO target_currency FROM private.system_currencies WHERE game_system_id = p_system AND id = to_id;
    IF source_currency.id IS NULL OR target_currency.id IS NULL THEN RETURN '{"status":"not_found"}'; END IF;
    IF NOT source_currency.active OR NOT target_currency.active THEN RETURN '{"status":"unavailable"}'; END IF;
    SELECT * INTO quote FROM private.currency_conversion_rates WHERE game_system_id = p_system
        AND from_currency_id = from_id AND to_currency_id = to_id AND active;
    IF NOT FOUND THEN RETURN '{"status":"unavailable"}'; END IF;
    IF quote.revision <> rate_revision THEN RETURN '{"status":"conflict"}'; END IF;
    IF trunc(debit, source_currency.precision) <> debit THEN RETURN '{"status":"invalid_amount"}'; END IF;
    credit := trunc(debit * quote.rate, target_currency.precision);
    IF credit <= 0 THEN RETURN '{"status":"invalid_amount"}'; END IF;

    SELECT CASE WHEN source_currency.code = 'primary' THEN primary_balance ELSE COALESCE((
        SELECT balance FROM private.character_currency_balances WHERE character_id = p_character AND currency_id = from_id
    ), 0) END INTO source_balance;
    IF source_balance < debit THEN RETURN '{"status":"insufficient_funds"}'; END IF;
    SELECT CASE WHEN target_currency.code = 'primary' THEN primary_balance ELSE COALESCE((
        SELECT balance FROM private.character_currency_balances WHERE character_id = p_character AND currency_id = to_id
    ), 0) END INTO target_balance;
    source_balance := source_balance - debit;
    target_balance := target_balance + credit;
    IF target_balance >= 100000000000000 THEN RETURN '{"status":"invalid_amount"}'; END IF;

    receipt := jsonb_build_object('status', 'exchanged', 'exchange_id', exchange_id, 'debited', trim_scale(debit)::TEXT,
        'credited', trim_scale(credit)::TEXT, 'from_balance', trim_scale(source_balance)::TEXT,
        'to_balance', trim_scale(target_balance)::TEXT);
    INSERT INTO private.character_currency_exchanges(id, character_id, game_system_id, request_id, request, receipt)
        VALUES (exchange_id, p_character, p_system, request_id_value, request_data, receipt);
    entry_time := clock_timestamp();
    INSERT INTO private.character_currency_balances(character_id, game_system_id, currency_id, balance)
        SELECT p_character, p_system, move.currency_id, move.balance
        FROM (VALUES (from_id, source_balance, source_currency.code), (to_id, target_balance, target_currency.code))
            AS move(currency_id, balance, code)
        WHERE move.code <> 'primary'
        ON CONFLICT (character_id, currency_id) DO UPDATE SET balance = EXCLUDED.balance;
    INSERT INTO private.secondary_currency_ledger(
        character_id, game_system_id, currency_id, amount, balance_after, source_type, source_id, currency_name_snapshot, created_at
    )
        SELECT p_character, p_system, move.currency_id, move.amount, move.balance, move.kind, exchange_id, move.currency_name, entry_time
        FROM (VALUES
            (from_id, -debit, source_balance, 'exchange_debit', source_currency.code, source_currency.name),
            (to_id, credit, target_balance, 'exchange_credit', target_currency.code, target_currency.name)
        ) AS move(currency_id, amount, balance, kind, code, currency_name)
        WHERE move.code <> 'primary';
    IF 'primary' IN (source_currency.code, target_currency.code) THEN
        UPDATE public.character_wallets SET balance = CASE WHEN source_currency.code = 'primary' THEN source_balance ELSE target_balance END
            WHERE character_id = p_character AND game_system_id = p_system;
        INSERT INTO public.character_currency_ledger(
            character_id, game_system_id, amount, balance_after, source_type, source_id, currency_name_snapshot, created_at
        )
            SELECT p_character, p_system, CASE WHEN source_currency.code = 'primary' THEN -debit ELSE credit END,
                CASE WHEN source_currency.code = 'primary' THEN source_balance ELSE target_balance END,
                CASE WHEN source_currency.code = 'primary' THEN 'exchange_debit' ELSE 'exchange_credit' END,
                exchange_id, currency_name, entry_time FROM public.game_systems WHERE id = p_system;
    END IF;
    RETURN receipt;
END;
$$;

REVOKE ALL ON FUNCTION private.create_primary_currency(), private.revise_primary_currency(), private.currency_access(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_system_currencies(UUID, UUID, UUID, INTEGER),
    public.configure_system_currency(UUID, TEXT, JSONB), public.exchange_character_currency(UUID, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_system_currencies(UUID, UUID, UUID, INTEGER),
    public.configure_system_currency(UUID, TEXT, JSONB), public.exchange_character_currency(UUID, UUID, JSONB) TO authenticated;

COMMIT;
