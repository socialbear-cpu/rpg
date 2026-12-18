BEGIN;

CREATE FUNCTION private.valid_equipment_slots(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    slots JSONB := p_definition->'equipment_slots';
    slot JSONB;
    categories JSONB;
BEGIN
    IF slots IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(slots) <> 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(slots) > 20 OR jsonb_array_length(slots) <>
        (SELECT count(DISTINCT item->>'key') FROM jsonb_array_elements(slots) item) THEN RETURN false; END IF;
    FOR slot IN SELECT value FROM jsonb_array_elements(slots) LOOP
        IF jsonb_typeof(slot) <> 'object' OR slot - ARRAY['key','label','category_ids'] <> '{}'::jsonb
            OR jsonb_typeof(slot->'key') IS DISTINCT FROM 'string' OR slot->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR jsonb_typeof(slot->'label') IS DISTINCT FROM 'string' OR length(btrim(slot->>'label')) NOT BETWEEN 1 AND 80
            THEN RETURN false; END IF;
        categories := slot->'category_ids';
        IF categories IS NULL THEN CONTINUE; END IF;
        IF jsonb_typeof(categories) <> 'array' THEN RETURN false; END IF;
        IF jsonb_array_length(categories) NOT BETWEEN 1 AND 20 OR jsonb_array_length(categories) <>
            (SELECT count(DISTINCT lower(value)) FROM jsonb_array_elements_text(categories))
            OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(categories) AS item(value)
                WHERE value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE TABLE private.item_equipment_configuration (
    item_id UUID PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
    configuration JSONB NOT NULL
);
ALTER TABLE private.item_equipment_configuration ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.item_equipment_configuration FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.equipment_configuration_status(p_definition JSONB, p_category UUID, p_equipment JSONB)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    slot JSONB;
    slot_key TEXT;
    slots JSONB := p_equipment->'slot_keys';
BEGIN
    IF p_equipment IS NULL OR p_equipment = 'null'::jsonb THEN RETURN 'not_configured'; END IF;
    IF jsonb_typeof(p_equipment) <> 'object' OR p_equipment - ARRAY['slot_keys','prerequisites'] <> '{}'::jsonb
        OR jsonb_typeof(slots) IS DISTINCT FROM 'array' THEN RETURN 'slot_unavailable'; END IF;
    IF jsonb_array_length(slots) NOT BETWEEN 1 AND 20 OR jsonb_array_length(slots) <>
        (SELECT count(DISTINCT value) FROM jsonb_array_elements_text(slots)) THEN RETURN 'slot_unavailable'; END IF;
    FOR slot_key IN SELECT value FROM jsonb_array_elements_text(slots) LOOP
        SELECT item INTO slot FROM jsonb_array_elements(p_definition->'equipment_slots') item WHERE item->>'key' = slot_key;
        IF NOT FOUND THEN RETURN 'slot_unavailable'; END IF;
        IF slot ? 'category_ids' AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(slot->'category_ids') category WHERE category::uuid = p_category
        ) THEN RETURN 'category_mismatch'; END IF;
    END LOOP;
    IF NOT private.valid_sheet_prerequisites(jsonb_build_object('steps', p_definition->'steps', 'actions', jsonb_build_array(p_equipment)))
        THEN RETURN 'prerequisite_unmet'; END IF;
    RETURN 'eligible';
END;
$$;

CREATE FUNCTION private.character_equipment_eligibility(
    p_character UUID, p_definition JSONB, p_attributes JSONB, p_category UUID, p_archived BOOLEAN, p_equipment JSONB
)
RETURNS TEXT LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
DECLARE
    compatibility TEXT;
BEGIN
    IF p_archived THEN RETURN 'archived'; END IF;
    compatibility := private.equipment_configuration_status(p_definition, p_category, p_equipment);
    IF compatibility <> 'eligible' THEN RETURN compatibility; END IF;
    IF NOT private.sheet_prerequisites_met(p_equipment->'prerequisites', p_attributes,
        private.sheet_prerequisite_level(p_character, jsonb_build_object('actions', jsonb_build_array(p_equipment))))
        THEN RETURN 'prerequisite_unmet'; END IF;
    RETURN 'eligible';
END;
$$;

CREATE FUNCTION public.get_character_equipment(p_system UUID, p_character UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    attributes JSONB;
    candidates JSONB;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor)
        OR NOT private.system_module_enabled(p_system, 'inventory') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    SELECT publication.definition, character.attributes INTO definition, attributes
    FROM public.characters character JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.user_id = actor AND character.status = 'active';
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'stack_id', stack.id, 'item_name', item.name, 'slot_keys', COALESCE(config.configuration->'slot_keys', '[]'::jsonb),
        'eligibility', private.character_equipment_eligibility(
            p_character, definition, attributes, item.category_id, item.is_archived, config.configuration)
    ) ORDER BY lower(item.name), stack.id), '[]'::jsonb) INTO candidates
    FROM public.character_inventory stack
    JOIN public.items item ON item.id = stack.item_id AND item.game_system_id = p_system AND item.item_type = 'equipment'
    LEFT JOIN private.item_equipment_configuration config ON config.item_id = item.id
    WHERE stack.character_id = p_character AND stack.quantity > 0;
    RETURN jsonb_build_object('status','ok','data',jsonb_build_object(
        'slots',COALESCE(definition->'equipment_slots','[]'::jsonb),'candidates',candidates));
END;
$$;

CREATE OR REPLACE FUNCTION private.store_catalog_item(p_item UUID)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT jsonb_build_object('id',item.id,'name',item.name,'description',item.description,'item_type',item.item_type,
        'image_url',item.image_url,'image_path',item.image_path,'category_id',item.category_id,'rarity_id',item.rarity_id,
        'status',CASE WHEN item.is_archived THEN 'archived' ELSE 'active' END,'revision',item.revision)
        || CASE WHEN config.configuration IS NOT NULL THEN jsonb_build_object('equipment',config.configuration) ELSE '{}'::jsonb END
    FROM public.items item LEFT JOIN private.item_equipment_configuration config ON config.item_id = item.id WHERE item.id = p_item;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    editor TEXT := pg_get_functiondef('public.manage_character_sheet(text,uuid,uuid,jsonb)'::regprocedure);
    store TEXT := pg_get_functiondef('private.manage_store_administration(text,uuid,uuid,jsonb)'::regprocedure);
    validation_marker CONSTANT TEXT := 'IF NOT private.valid_sheet_prerequisites(p_definition)';
    projection CONSTANT TEXT := $$ARRAY['resources', 'modifiers', 'effects', 'actions', 'rule_events', 'abilities']$$;
    editor_marker CONSTANT TEXT := $$  IF p_action IN ('impact','publish','restore','restore_impact') THEN$$;
    store_declarations CONSTANT TEXT := 'next_stock BIGINT;';
    store_keys CONSTANT TEXT := $$p_payload-ARRAY['name','description','item_type','image_url','image_path','category_id','rarity_id','expected_revision']$$;
    store_category CONSTANT TEXT := $$    IF (category IS NOT NULL AND NOT EXISTS(SELECT 1 FROM private.store_taxonomy t WHERE t.id=category$$;
    store_item_create CONSTANT TEXT := $$    IF p_resource IS NULL THEN
     IF p_payload->>'image_path' IS NOT NULL$$;
    store_duplicate CONSTANT TEXT := $$   ELSIF p_action='duplicate_item' THEN$$;
    store_delete CONSTANT TEXT := $$   ELSIF p_action='delete_item' THEN$$;
BEGIN
    IF strpos(validator,validation_marker)=0 OR strpos(validator,projection)=0 OR strpos(editor,editor_marker)=0
        OR strpos(store,store_declarations)=0 OR strpos(store,store_keys)=0 OR strpos(store,store_category)=0
        OR strpos(store,store_item_create)=0 OR strpos(store,store_duplicate)=0 OR strpos(store,store_delete)=0 THEN
        RAISE EXCEPTION 'Unexpected equipment slots extension point';
    END IF;
    validator := replace(validator,validation_marker,'IF NOT private.valid_equipment_slots(p_definition) THEN RETURN false; END IF; ' || validation_marker);
    EXECUTE replace(validator,projection,$$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots']$$);
    EXECUTE replace(editor,editor_marker,$extension$
        IF p_action IN ('save_draft','impact','publish') AND EXISTS (
            SELECT 1 FROM jsonb_array_elements(definition->'equipment_slots') slot
            CROSS JOIN LATERAL jsonb_array_elements_text(slot->'category_ids') category
            WHERE NOT EXISTS (SELECT 1 FROM private.store_taxonomy term
                WHERE term.id = category::uuid AND term.game_system_id = p_system AND term.kind = 'category')
        ) THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    $extension$ || editor_marker);

    store := replace(store,store_declarations,store_declarations || ' v_equipment JSONB; old_equipment JSONB; active_sheet JSONB;');
    store := replace(store,store_keys,$$p_payload-ARRAY['name','description','item_type','image_url','image_path','category_id','rarity_id','expected_revision','equipment']$$);
    store := replace(store,store_item_create,$extension$
        SELECT configuration INTO old_equipment FROM private.item_equipment_configuration WHERE item_id = p_resource;
        v_equipment := CASE WHEN p_payload ? 'equipment' THEN nullif(p_payload->'equipment','null'::jsonb)
            WHEN p_payload->>'item_type' = 'equipment' THEN old_equipment END;
        IF v_equipment IS NOT NULL THEN
            IF p_payload->>'item_type' IS DISTINCT FROM 'equipment' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
            IF v_equipment IS DISTINCT FROM old_equipment OR category IS DISTINCT FROM row_item.category_id THEN
                SELECT publication.definition INTO active_sheet FROM private.sheet_editorial_state sheet
                JOIN private.sheet_publications publication ON publication.id = sheet.published_id WHERE sheet.game_system_id = p_system;
                IF private.equipment_configuration_status(active_sheet, category, v_equipment) <> 'eligible'
                    THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
            END IF;
        END IF;
    $extension$ || store_item_create);
    store := replace(store,store_duplicate,$extension$
        IF v_equipment IS NULL THEN
            DELETE FROM private.item_equipment_configuration WHERE item_id = id;
        ELSIF v_equipment IS DISTINCT FROM old_equipment THEN
            INSERT INTO private.item_equipment_configuration(item_id,configuration) VALUES(id,v_equipment)
            ON CONFLICT (item_id) DO UPDATE SET configuration = EXCLUDED.configuration;
        END IF;
    $extension$ || store_duplicate);
    EXECUTE replace(store,store_delete,$extension$
        INSERT INTO private.item_equipment_configuration(item_id,configuration)
        SELECT id, configuration FROM private.item_equipment_configuration WHERE item_id = p_resource;
    $extension$ || store_delete);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_equipment_slots(JSONB), private.equipment_configuration_status(JSONB,UUID,JSONB),
    private.character_equipment_eligibility(UUID,JSONB,JSONB,UUID,BOOLEAN,JSONB), public.get_character_equipment(UUID,UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_character_equipment(UUID,UUID) TO authenticated;

COMMIT;
