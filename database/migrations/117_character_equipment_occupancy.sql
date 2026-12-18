BEGIN;

CREATE TABLE private.character_equipped_items (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    stack_id UUID NOT NULL REFERENCES public.character_inventory(id) ON DELETE CASCADE,
    configuration JSONB NOT NULL,
    PRIMARY KEY(character_id, stack_id),
    UNIQUE(stack_id)
);
CREATE TABLE private.character_equipped_slots (
    character_id UUID NOT NULL,
    stack_id UUID NOT NULL,
    slot_key TEXT NOT NULL,
    PRIMARY KEY(character_id, slot_key),
    FOREIGN KEY(character_id, stack_id) REFERENCES private.character_equipped_items(character_id, stack_id) ON DELETE CASCADE
);
CREATE INDEX character_equipped_slots_stack_idx ON private.character_equipped_slots(character_id, stack_id);
CREATE TABLE private.character_equipment_requests (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    stack_id UUID NOT NULL,
    equipped BOOLEAN NOT NULL,
    PRIMARY KEY(character_id, request_id)
);
ALTER TABLE private.character_equipped_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.character_equipped_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.character_equipment_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_equipped_items, private.character_equipped_slots, private.character_equipment_requests
    FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.equipment_bonuses_valid(p_definition JSONB, p_bonuses JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    field TEXT;
    entries JSONB;
    modifier_entry JSONB;
    catalogue TEXT;
BEGIN
    FOREACH field IN ARRAY ARRAY['modifiers','ability_keys','effect_keys'] LOOP
        entries := p_bonuses->field;
        IF entries IS NULL THEN CONTINUE; END IF;
        IF jsonb_typeof(entries) <> 'array' THEN RETURN false; END IF;
        IF jsonb_array_length(entries) NOT BETWEEN 1 AND 20 THEN RETURN false; END IF;
        IF field = 'modifiers' THEN
            IF (SELECT count(DISTINCT item->>'target_key') FROM jsonb_array_elements(entries) item) <> jsonb_array_length(entries)
                THEN RETURN false; END IF;
            FOR modifier_entry IN SELECT item FROM jsonb_array_elements(entries) item LOOP
                IF jsonb_typeof(modifier_entry) <> 'object' OR modifier_entry - ARRAY['target_key','amount'] <> '{}'::jsonb
                    OR jsonb_typeof(modifier_entry->'target_key') IS DISTINCT FROM 'string'
                    OR jsonb_typeof(modifier_entry->'amount') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
                IF (modifier_entry->>'amount')::numeric NOT BETWEEN -1000000 AND 1000000
                    OR trunc((modifier_entry->>'amount')::numeric) <> (modifier_entry->>'amount')::numeric
                    OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'steps') step
                        CROSS JOIN LATERAL jsonb_array_elements(step->'components') component
                        WHERE component->'key'=modifier_entry->'target_key' AND component->>'type'='number'
                            AND NOT component ? 'formula' AND component#>>'{access,read}' IS DISTINCT FROM 'master')
                    THEN RETURN false; END IF;
            END LOOP;
        ELSE
            catalogue := CASE field WHEN 'ability_keys' THEN 'abilities' ELSE 'effects' END;
            IF (SELECT count(DISTINCT item) FROM jsonb_array_elements(entries) item) <> jsonb_array_length(entries)
                OR EXISTS (SELECT 1 FROM jsonb_array_elements(entries) item WHERE NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->catalogue) entry WHERE entry->'key'=item))
                THEN RETURN false; END IF;
        END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE FUNCTION private.valid_equipment_sets(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    sets JSONB := p_definition->'equipment_sets';
    entry JSONB;
BEGIN
    IF sets IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(sets) <> 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(sets) > 20 OR jsonb_array_length(sets) <>
        (SELECT count(DISTINCT item->>'key') FROM jsonb_array_elements(sets) item) THEN RETURN false; END IF;
    FOR entry IN SELECT item FROM jsonb_array_elements(sets) item LOOP
        IF jsonb_typeof(entry) <> 'object' OR entry-ARRAY['key','label','pieces','modifiers','ability_keys','effect_keys'] <> '{}'::jsonb
            OR jsonb_typeof(entry->'pieces') IS DISTINCT FROM 'number'
            OR jsonb_typeof(entry->'key') IS DISTINCT FROM 'string' OR entry->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string' OR length(btrim(entry->>'label')) NOT BETWEEN 1 AND 80
            THEN RETURN false; END IF;
        IF (entry->>'pieces')::numeric NOT BETWEEN 2 AND 20 OR (entry->>'pieces')::numeric <> trunc((entry->>'pieces')::numeric)
            OR NOT private.equipment_bonuses_valid(p_definition, entry) THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE FUNCTION private.character_equipment_bonuses(p_character UUID, p_definition JSONB)
RETURNS TABLE(source_key TEXT, configuration JSONB)
LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT 'stack:'||item.stack_id::text, item.configuration
    FROM private.character_equipped_items item WHERE item.character_id=p_character
    UNION ALL
    SELECT 'set:'||(entry->>'key'), entry FROM jsonb_array_elements(p_definition->'equipment_sets') entry
    JOIN (SELECT item.configuration->>'set_key' AS key, count(*) AS pieces FROM private.character_equipped_items item
        WHERE item.character_id=p_character GROUP BY item.configuration->>'set_key') worn
    ON worn.key=entry->>'key' AND worn.pieces >= (entry->>'pieces')::integer;
$$;

CREATE FUNCTION private.character_equipment_modifiers(p_character UUID, p_definition JSONB)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT COALESCE(jsonb_object_agg(target, amount), '{}'::jsonb) FROM (
        SELECT modifier->>'target_key' AS target, sum((modifier->>'amount')::numeric) AS amount
        FROM private.character_equipment_bonuses(p_character,p_definition) bonus
        CROSS JOIN LATERAL jsonb_array_elements(bonus.configuration->'modifiers') modifier GROUP BY 1
    ) totals;
$$;

CREATE FUNCTION private.character_equipment_effects(p_character UUID, p_definition JSONB)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT COALESCE(jsonb_object_agg(key, true), '{}'::jsonb)
    FROM private.character_equipment_bonuses(p_character,p_definition) bonus
    CROSS JOIN LATERAL jsonb_array_elements_text(bonus.configuration->'effect_keys') entry(key);
$$;

CREATE FUNCTION private.character_active_effect_keys(p_character UUID, p_definition JSONB)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT private.character_equipment_effects(p_character,p_definition) ||
        COALESCE((SELECT jsonb_object_agg(effect_key,true) FROM private.character_effect_states
            WHERE character_id=p_character AND active), '{}'::jsonb);
$$;

CREATE FUNCTION private.refresh_character_equipment(p_character UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    definition JSONB;
    version UUID;
BEGIN
    SELECT p.definition,p.id INTO STRICT definition,version
    FROM public.characters c JOIN private.sheet_publications p ON p.id=c.sheet_publication_id WHERE c.id=p_character;
    DELETE FROM private.character_sheet_ability_grants g
    WHERE g.character_id=p_character AND g.source='equipment'
        AND NOT EXISTS (SELECT 1 FROM private.character_equipment_bonuses(p_character,definition) bonus
            WHERE bonus.source_key=g.source_key AND bonus.configuration->'ability_keys' ? g.ability_key);
    INSERT INTO private.character_sheet_ability_grants(character_id,publication_id,ability_key,source,source_key)
    SELECT p_character,version,entry.key,'equipment',bonus.source_key
    FROM private.character_equipment_bonuses(p_character,definition) bonus
    CROSS JOIN LATERAL jsonb_array_elements_text(bonus.configuration->'ability_keys') entry(key)
    ON CONFLICT DO NOTHING;
    UPDATE public.characters SET attributes=attributes WHERE id=p_character;
END;
$$;

CREATE FUNCTION public.change_character_equipment(p_system UUID,p_character UUID,p_stack UUID,p_request UUID,p_equipped BOOLEAN)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    basis RECORD;
    item RECORD;
    receipt RECORD;
BEGIN
    IF p_stack IS NULL OR p_request IS NULL OR p_equipped IS NULL THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor)
        OR NOT private.system_module_enabled(p_system,'inventory') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    SELECT c.attributes,p.definition INTO basis FROM public.characters c
    JOIN private.sheet_publications p ON p.id=c.sheet_publication_id
    WHERE c.id=p_character AND c.game_system_id=p_system AND c.user_id=actor AND c.status='active' FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
    SELECT stack_id,equipped INTO receipt FROM private.character_equipment_requests
    WHERE character_id=p_character AND request_id=p_request;
    IF FOUND THEN
        IF receipt.stack_id<>p_stack OR receipt.equipped<>p_equipped THEN RETURN jsonb_build_object('status','conflict'); END IF;
        RETURN jsonb_build_object('status','ok','data',jsonb_build_object('equipped',receipt.equipped));
    END IF;
    SELECT catalog.category_id,catalog.is_archived,catalog.item_type,config.configuration INTO item FROM public.character_inventory stock
    JOIN public.items catalog ON catalog.id=stock.item_id AND catalog.game_system_id=p_system
    LEFT JOIN private.item_equipment_configuration config ON config.item_id=catalog.id
    WHERE stock.id=p_stack AND stock.character_id=p_character AND stock.quantity>0 FOR UPDATE OF stock;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
    BEGIN
        IF p_equipped AND NOT EXISTS (SELECT 1 FROM private.character_equipped_items WHERE stack_id=p_stack) THEN
            IF item.item_type <> 'equipment'
                OR private.character_equipment_eligibility(p_character,basis.definition,basis.attributes,item.category_id,item.is_archived,item.configuration) <> 'eligible'
                THEN RETURN jsonb_build_object('status','ineligible'); END IF;
            IF EXISTS (SELECT 1 FROM private.character_equipped_slots s WHERE s.character_id=p_character
                AND item.configuration->'slot_keys' ? s.slot_key) THEN RETURN jsonb_build_object('status','slot_occupied'); END IF;
            INSERT INTO private.character_equipped_items VALUES(p_character,p_stack,item.configuration);
            INSERT INTO private.character_equipped_slots SELECT p_character,p_stack,key FROM jsonb_array_elements_text(item.configuration->'slot_keys') s(key);
            PERFORM private.refresh_character_equipment(p_character);
        ELSIF NOT p_equipped THEN
            DELETE FROM private.character_equipped_items WHERE character_id=p_character AND stack_id=p_stack;
            IF FOUND THEN PERFORM private.refresh_character_equipment(p_character); END IF;
        END IF;
        INSERT INTO private.character_equipment_requests VALUES(p_character,p_request,p_stack,p_equipped);
    EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
        RETURN jsonb_build_object('status','formula_error');
    END;
    RETURN jsonb_build_object('status','ok','data',jsonb_build_object('equipped',p_equipped));
END;
$$;

CREATE FUNCTION private.release_traded_equipment(p_offer UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    affected UUID;
BEGIN
    FOR affected IN WITH removed AS (
        DELETE FROM private.character_equipped_items worn
        USING public.trade_offer_lines line, public.character_inventory stock
        WHERE line.offer_id=p_offer AND line.stack_id=worn.stack_id AND stock.id=line.stack_id AND stock.quantity=line.quantity
        RETURNING worn.character_id
    ) SELECT DISTINCT character_id FROM removed ORDER BY character_id
    LOOP
        PERFORM private.refresh_character_equipment(affected);
    END LOOP;
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    configuration TEXT := pg_get_functiondef('private.equipment_configuration_status(jsonb,uuid,jsonb)'::regprocedure);
    context TEXT := pg_get_functiondef('private.character_sheet_context(jsonb,uuid,uuid)'::regprocedure);
    resolver TEXT := pg_get_functiondef('private.resolve_sheet_state(jsonb,jsonb,boolean,jsonb)'::regprocedure);
    executor TEXT := pg_get_functiondef('private.execute_character_sheet_action(uuid,uuid,text,uuid)'::regprocedure);
    reader TEXT := pg_get_functiondef('public.get_character_equipment(uuid,uuid)'::regprocedure);
    trade TEXT := pg_get_functiondef('public.respond_to_trade_offer(uuid,text)'::regprocedure);
    validation_marker CONSTANT TEXT := 'IF NOT private.valid_equipment_slots(p_definition)';
    projection CONSTANT TEXT := $$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots']$$;
    config_keys CONSTANT TEXT := $$p_equipment - ARRAY['slot_keys','prerequisites']$$;
    config_marker CONSTANT TEXT := $$    RETURN 'eligible';$$;
    context_effects CONSTANT TEXT := $old$(
            SELECT COALESCE(jsonb_object_agg(effect_key, true), '{}'::jsonb)
            FROM private.character_effect_states WHERE character_id = p_character AND active
        )$old$;
    resolver_marker CONSTANT TEXT := '    FOR field IN SELECT value FROM jsonb_array_elements(fields) LOOP';
    roll_effects CONSTANT TEXT := $old$                    JOIN private.character_effect_states state ON state.character_id = p_character
                        AND state.effect_key = effect->>'key' AND state.active
                    WHERE effect#>>'{modifier,target_key}' = attribute_key$old$;
    plain_eligibility CONSTANT TEXT := $$'eligibility', private.character_equipment_eligibility(
            p_character, definition, attributes, item.category_id, item.is_archived, config.configuration)$$;
    item_type_marker CONSTANT TEXT := $$AND item.item_type = 'equipment'$$;
    read_marker CONSTANT TEXT := $$'slots',COALESCE(definition->'equipment_slots','[]'::jsonb),'candidates',candidates$$;
    trade_lock CONSTANT TEXT := '    PERFORM inventory.id';
    trade_delete CONSTANT TEXT := '    DELETE FROM public.character_inventory AS inventory';
BEGIN
    IF strpos(validator,validation_marker)=0 OR strpos(validator,projection)=0 OR strpos(configuration,config_keys)=0
        OR strpos(configuration,config_marker)=0 OR strpos(context,context_effects)=0 OR strpos(resolver,resolver_marker)=0
        OR strpos(executor,roll_effects)=0 OR strpos(reader,plain_eligibility)=0 OR strpos(reader,read_marker)=0
        OR strpos(reader,item_type_marker)=0
        OR strpos(trade,trade_lock)=0 OR strpos(trade,trade_delete)=0 THEN
        RAISE EXCEPTION 'Unexpected equipment occupancy extension point';
    END IF;
    validator := replace(validator,validation_marker,'IF NOT private.valid_equipment_sets(p_definition) THEN RETURN false; END IF; '||validation_marker);
    EXECUTE replace(validator,projection,$$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots','equipment_sets']$$);
    configuration := replace(configuration,config_keys,$$p_equipment - ARRAY['slot_keys','prerequisites','set_key','bound','modifiers','ability_keys','effect_keys']$$);
    EXECUTE replace(configuration,config_marker,$extension$
        IF (p_equipment ? 'bound' AND jsonb_typeof(p_equipment->'bound') <> 'boolean')
            OR (p_equipment ? 'set_key' AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'equipment_sets') entry
                WHERE entry->'key'=p_equipment->'set_key'))
            OR NOT private.equipment_bonuses_valid(p_definition,p_equipment) THEN RETURN 'prerequisite_unmet'; END IF;
    $extension$||config_marker);
    context := replace(context,context_effects,'private.character_active_effect_keys(p_character,p_definition)');
    EXECUTE replace(context,'    RETURN context;', $extension$
        RETURN context || jsonb_build_object('@equipment_modifiers',private.character_equipment_modifiers(p_character,p_definition));
    $extension$);
    EXECUTE replace(resolver,resolver_marker,$extension$
        IF p_current ? '@equipment_modifiers' THEN
            SELECT COALESCE(jsonb_object_agg(entry.key,entry.amount),'{}'::jsonb) INTO modifier_totals FROM (
                SELECT key,sum(value::numeric) AS amount FROM (
                    SELECT * FROM jsonb_each(modifier_totals)
                    UNION ALL SELECT * FROM jsonb_each(p_current->'@equipment_modifiers')
                ) values_by_source GROUP BY key
            ) entry;
        END IF;
    $extension$||resolver_marker);
    EXECUTE replace(executor,roll_effects,$extension$
                    WHERE effect#>>'{modifier,target_key}' = attribute_key
                        AND private.character_active_effect_keys(p_character,definition) ? (effect->>'key')
                    UNION ALL
                    SELECT (private.character_equipment_modifiers(p_character,definition)->>attribute_key)::numeric
    $extension$);
    reader := replace(reader,item_type_marker,$extension$
        AND (item.item_type='equipment' OR EXISTS (
            SELECT 1 FROM private.character_equipped_items worn WHERE worn.character_id=p_character AND worn.stack_id=stack.id))
    $extension$);
    reader := replace(reader,plain_eligibility,$extension$
        'eligibility', CASE WHEN EXISTS (SELECT 1 FROM private.character_equipped_slots s WHERE s.character_id=p_character
                AND s.stack_id<>stack.id AND config.configuration->'slot_keys' ? s.slot_key)
            THEN 'slot_occupied' ELSE private.character_equipment_eligibility(
                p_character,definition,attributes,item.category_id,item.is_archived,config.configuration) END
    $extension$);
    EXECUTE replace(reader,read_marker,$extension$
        'slots',COALESCE(definition->'equipment_slots','[]'::jsonb),'candidates',candidates,
        'equipped',COALESCE((SELECT jsonb_agg(jsonb_build_object('stack_id',worn.stack_id,'slot_keys',worn.configuration->'slot_keys'))
            FROM private.character_equipped_items worn WHERE worn.character_id=p_character),'[]'::jsonb),
        'active_sets',COALESCE((SELECT jsonb_agg(bonus.configuration->>'label')
            FROM private.character_equipment_bonuses(p_character,definition) bonus WHERE bonus.source_key LIKE 'set:%'),'[]'::jsonb),
        'modifiers',COALESCE((SELECT jsonb_agg(jsonb_build_object('target_key',target,'amount',amount)) FROM (
            SELECT target,sum(amount) AS amount FROM (
                SELECT key AS target,value::numeric AS amount FROM jsonb_each(private.character_equipment_modifiers(p_character,definition))
                UNION ALL SELECT effect#>>'{modifier,target_key}', (effect#>>'{modifier,amount}')::numeric
                FROM jsonb_array_elements(definition->'effects') effect
                WHERE effect ? 'modifier' AND private.character_equipment_effects(p_character,definition) ? (effect->>'key')
                    AND NOT EXISTS (SELECT 1 FROM private.character_effect_states manual WHERE manual.character_id=p_character
                        AND manual.effect_key=effect->>'key' AND manual.active)
            ) gear_sources GROUP BY target
        ) gear_totals),'[]'::jsonb)
    $extension$);
    trade := replace(trade,trade_lock,$extension$
        PERFORM 1 FROM public.characters c WHERE c.id IN (v_offer.sender_character_id,v_offer.recipient_character_id)
        ORDER BY c.id FOR NO KEY UPDATE;
    $extension$||trade_lock);
    EXECUTE replace(trade,trade_delete,$extension$
        IF EXISTS (SELECT 1 FROM public.trade_offer_lines line
            JOIN public.character_inventory stock ON stock.id=line.stack_id
            LEFT JOIN private.item_equipment_configuration config ON config.item_id=stock.item_id
            LEFT JOIN private.character_equipped_items equipped ON equipped.stack_id=stock.id
            WHERE line.offer_id=v_offer.id AND (stock.metadata->'bound'='true'::jsonb
                OR config.configuration->'bound'='true'::jsonb OR equipped.configuration->'bound'='true'::jsonb)) THEN
            UPDATE public.trade_offers SET status='invalidated',responded_at=clock_timestamp() WHERE id=v_offer.id;
            RETURN jsonb_build_object('status','invalidated','offer_id',v_offer.id);
        END IF;
        PERFORM private.release_traded_equipment(v_offer.id);
    $extension$||trade_delete);
END;
$migration$;

REVOKE ALL ON FUNCTION private.equipment_bonuses_valid(JSONB,JSONB), private.valid_equipment_sets(JSONB),
    private.character_equipment_bonuses(UUID,JSONB), private.character_equipment_modifiers(UUID,JSONB),
    private.character_equipment_effects(UUID,JSONB), private.character_active_effect_keys(UUID,JSONB),
    private.refresh_character_equipment(UUID), private.release_traded_equipment(UUID),
    public.change_character_equipment(UUID,UUID,UUID,UUID,BOOLEAN) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.change_character_equipment(UUID,UUID,UUID,UUID,BOOLEAN) TO authenticated;

COMMIT;
