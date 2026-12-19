BEGIN;

CREATE TABLE private.entity_templates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id uuid NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
    sheet_publication_id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('npc', 'creature')),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    description text NOT NULL CHECK (length(description) <= 2000),
    private_notes text NOT NULL CHECK (length(private_notes) <= 4000),
    image_url text CHECK (length(image_url) <= 2048 AND image_url ~ '^https://[^[:space:]]+$'),
    locality_id uuid REFERENCES public.chats(id) ON DELETE SET NULL,
    visibility text NOT NULL CHECK (visibility IN ('master', 'members')),
    profile jsonb NOT NULL CHECK (jsonb_typeof(profile) = 'object'),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    archived boolean NOT NULL DEFAULT false,
    FOREIGN KEY (game_system_id, sheet_publication_id)
        REFERENCES private.sheet_publications(game_system_id, id)
);
CREATE INDEX entity_templates_by_system ON private.entity_templates(game_system_id, name, id);
CREATE INDEX entity_templates_by_locality ON private.entity_templates(locality_id) WHERE locality_id IS NOT NULL;
ALTER TABLE private.entity_templates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.entity_templates FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.valid_entity_item_stacks(p_system uuid, p_items jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
    IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(p_items) > 30 THEN RETURN false; END IF;
    RETURN jsonb_array_length(p_items) = (
        SELECT count(DISTINCT i.id)
        FROM jsonb_array_elements(p_items) entry
        JOIN public.items i ON lower(entry->>'item_id') = i.id::text AND i.game_system_id = p_system AND NOT i.is_archived
        WHERE jsonb_typeof(entry) = 'object' AND entry - ARRAY['item_id', 'quantity'] = '{}'::jsonb
          AND jsonb_typeof(entry->'item_id') = 'string'
          AND CASE WHEN jsonb_typeof(entry->'quantity') = 'number' THEN
                (entry->>'quantity')::numeric BETWEEN 1 AND 9999
                AND trunc((entry->>'quantity')::numeric) = (entry->>'quantity')::numeric
              ELSE false END
    );
END;
$$;

CREATE FUNCTION private.valid_entity_profile(p_system uuid, p_definition jsonb, p_profile jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
    attributes jsonb := COALESCE(p_profile->'attributes', '{}');
    resources jsonb := COALESCE(p_profile->'resources', '{}');
    abilities jsonb := COALESCE(p_profile->'abilities', '[]');
    effects jsonb := COALESCE(p_profile->'effects', '[]');
    rewards jsonb := COALESCE(p_profile->'rewards', '{}');
    fields jsonb;
    resolved jsonb;
    active_effects jsonb;
BEGIN
    IF jsonb_typeof(p_profile) IS DISTINCT FROM 'object'
       OR p_profile - ARRAY['attributes', 'resources', 'inventory', 'abilities', 'effects', 'rewards'] <> '{}'::jsonb
       OR octet_length(p_profile::text) > 32768
       OR jsonb_typeof(attributes) <> 'object' OR jsonb_typeof(resources) <> 'object'
       OR jsonb_typeof(abilities) <> 'array' OR jsonb_typeof(effects) <> 'array'
       OR jsonb_typeof(rewards) <> 'object' OR rewards - ARRAY['xp', 'currency', 'items'] <> '{}'::jsonb THEN
        RETURN false;
    END IF;

    IF NOT private.valid_entity_item_stacks(p_system, COALESCE(p_profile->'inventory', '[]'))
       OR NOT private.valid_entity_item_stacks(p_system, COALESCE(rewards->'items', '[]'))
       OR EXISTS (
           SELECT 1 FROM jsonb_each(rewards - 'items') amount
           WHERE NOT CASE WHEN jsonb_typeof(amount.value) = 'number' THEN
               amount.value::numeric BETWEEN 0 AND 1000000 AND trunc(amount.value::numeric) = amount.value::numeric
           ELSE false END
       ) THEN RETURN false; END IF;

    IF jsonb_array_length(abilities) <> (
        SELECT count(DISTINCT entry.value) FROM jsonb_array_elements(abilities) entry
        JOIN jsonb_array_elements(p_definition->'abilities') definition ON entry.value = definition->'key'
    ) OR jsonb_array_length(effects) <> (
        SELECT count(DISTINCT entry.value) FROM jsonb_array_elements(effects) entry
        JOIN jsonb_array_elements(p_definition->'effects') definition ON entry.value = definition->'key'
    ) THEN RETURN false; END IF;

    SELECT COALESCE(jsonb_agg(component), '[]') INTO fields
    FROM jsonb_array_elements(p_definition->'steps') step, LATERAL jsonb_array_elements(step->'components') component;
    IF EXISTS (
        SELECT 1 FROM jsonb_each(attributes) answer
        WHERE NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(fields) field
            WHERE field->>'key' = answer.key AND NOT field ? 'formula' AND CASE field->>'type'
                WHEN 'number' THEN CASE WHEN jsonb_typeof(answer.value) = 'number'
                    THEN abs(answer.value::numeric) <= 9007199254740991 ELSE false END
                WHEN 'short_text' THEN jsonb_typeof(answer.value) = 'string' AND length(answer.value #>> '{}') <= 10000
                WHEN 'long_text' THEN jsonb_typeof(answer.value) = 'string' AND length(answer.value #>> '{}') <= 10000
                    AND (field#>>'{control,kind}' IS DISTINCT FROM 'repeater' OR private.valid_sheet_repeater(answer.value))
                WHEN 'single_select' THEN
                    CASE WHEN field->>'selection_mode' = 'multiple' THEN jsonb_typeof(answer.value) = 'array'
                    ELSE jsonb_typeof(answer.value) = 'string' END
                ELSE false END
        )
    ) OR EXISTS (
        SELECT 1 FROM jsonb_each(resources) balance WHERE NOT CASE WHEN jsonb_typeof(balance.value) = 'number' THEN
            balance.value::numeric BETWEEN -1000000 AND 1000000 AND trunc(balance.value::numeric) = balance.value::numeric
        ELSE false END
    ) THEN RETURN false; END IF;

    SELECT COALESCE(jsonb_object_agg(entry.value, true), '{}') INTO active_effects
    FROM jsonb_array_elements_text(effects) entry;
    -- Resolve formulas and capacities through the character engine, with the same initial conditions.
    resolved := private.resolve_sheet_state(p_definition, attributes, false, resources || jsonb_build_object('@effects', active_effects));
    RETURN NOT EXISTS (
        SELECT 1 FROM jsonb_each(resources) balance
        LEFT JOIN LATERAL (
            SELECT resource FROM jsonb_array_elements(p_definition->'resources') resource WHERE resource->>'key' = balance.key
        ) defined ON true
        WHERE defined.resource IS NULL OR (balance.value #>> '{}')::numeric NOT BETWEEN
            (defined.resource->>'minimum')::integer AND (resolved->'resources'->balance.key->>'maximum')::integer
            OR resolved->'resources'->balance.key->>'maximum' IS NULL
    ) AND NOT EXISTS (
        SELECT 1 FROM jsonb_each(attributes) answer JOIN jsonb_array_elements(fields) field
            ON field->>'key' = answer.key AND field->>'type' = 'single_select'
        WHERE NOT private.sheet_choice_visible(p_definition, field, resolved->'attributes') OR NOT EXISTS (
            SELECT 1 FROM (
                SELECT COALESCE(jsonb_agg(to_jsonb(COALESCE(option->>'value', option->>'label'))), '[]') AS options
                FROM jsonb_array_elements(field->'options') option
                WHERE private.sheet_condition_matches(option->'condition', resolved->'attributes')
            ) available
            WHERE available.options @> CASE WHEN jsonb_typeof(answer.value) = 'array'
                THEN answer.value ELSE jsonb_build_array(answer.value) END
        )
    );
EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
    RETURN false;
END;
$$;

CREATE FUNCTION private.entity_template_json(p_template private.entity_templates, p_master boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT jsonb_build_object(
        'id', p_template.id, 'kind', p_template.kind, 'name', p_template.name,
        'description', p_template.description, 'image_url', p_template.image_url,
        'locality_id', CASE WHEN p_master OR private.chat_permission(p_template.locality_id, 'view') THEN p_template.locality_id END
    ) || CASE WHEN p_master THEN jsonb_build_object(
        'visibility', p_template.visibility, 'private_notes', p_template.private_notes,
        'profile', p_template.profile, 'revision', p_template.revision, 'archived', p_template.archived,
        'sheet_publication_id', p_template.sheet_publication_id
    ) ELSE '{}'::jsonb END;
$$;

CREATE FUNCTION public.manage_entity_library(p_system uuid, p_action text, p_entity uuid, p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor uuid := private.system_lobby_user_id();
    member_role text;
    master boolean;
    entity private.entity_templates%ROWTYPE;
    publication uuid;
    definition jsonb;
    locality uuid;
    expected integer;
    result jsonb;
    localities jsonb := '[]';
    audit_before jsonb;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    SELECT m.role INTO member_role FROM public.game_system_memberships m
    WHERE m.game_system_id = p_system AND m.user_id = actor AND m.status = 'active';
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    master := member_role = 'owner';

    IF p_action = 'list' AND p_entity IS NULL AND p_payload = '{}'::jsonb THEN
        SELECT COALESCE(jsonb_agg(private.entity_template_json(t, master) ORDER BY t.name, t.id), '[]') INTO result
        FROM private.entity_templates t
        WHERE t.game_system_id = p_system AND (master OR (t.visibility = 'members' AND NOT t.archived));
        IF master THEN
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) ORDER BY c.name, c.id), '[]') INTO localities
            FROM public.chats c JOIN private.lobby_room_settings s ON s.chat_id = c.id
            WHERE c.game_system_id = p_system AND s.kind = 'locality' AND NOT s.is_archived;
        END IF;
        RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('can_manage', master, 'entries', result)
            || CASE WHEN master THEN jsonb_build_object('localities', localities) ELSE '{}'::jsonb END);
    END IF;
    IF NOT master THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_action IS NULL OR p_action NOT IN ('create', 'update') OR (p_action = 'create') <> (p_entity IS NULL)
       OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
       OR NOT p_payload ?& ARRAY['kind', 'name', 'description', 'private_notes', 'image_url', 'locality_id', 'visibility', 'profile', 'archived']
       OR p_payload - ARRAY['kind', 'name', 'description', 'private_notes', 'image_url', 'locality_id', 'visibility', 'profile', 'archived', 'expected_revision'] <> '{}'::jsonb
       OR (p_action = 'update') <> (p_payload ? 'expected_revision')
       OR COALESCE(p_payload->>'kind', '') NOT IN ('npc', 'creature')
       OR COALESCE(p_payload->>'visibility', '') NOT IN ('master', 'members')
       OR jsonb_typeof(p_payload->'name') <> 'string' OR length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 80
       OR jsonb_typeof(p_payload->'description') <> 'string' OR length(p_payload->>'description') > 2000
       OR jsonb_typeof(p_payload->'private_notes') <> 'string' OR length(p_payload->>'private_notes') > 4000
       OR jsonb_typeof(p_payload->'image_url') NOT IN ('string', 'null')
       OR (p_payload->>'image_url' IS NOT NULL AND (
           length(p_payload->>'image_url') > 2048 OR p_payload->>'image_url' !~ '^https://[^[:space:]]+$'
       ))
       OR jsonb_typeof(p_payload->'locality_id') NOT IN ('string', 'null')
       OR jsonb_typeof(p_payload->'archived') <> 'boolean'
       OR (p_action = 'update' AND (
           jsonb_typeof(p_payload->'expected_revision') <> 'number'
           OR p_payload->>'expected_revision' !~ '^[1-9][0-9]{0,9}$'
       )) THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;

    PERFORM private.system_lobby_consume_quota('mutations');
    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR NO KEY UPDATE;
    IF NOT private.system_entry_allowed(p_system, actor) OR NOT EXISTS (
        SELECT 1 FROM public.game_system_memberships m
        WHERE m.game_system_id = p_system AND m.user_id = actor AND m.status = 'active' AND m.role = 'owner'
    ) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;

    locality := (p_payload->>'locality_id')::uuid;
    IF locality IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.chats c JOIN private.lobby_room_settings s ON s.chat_id = c.id
        WHERE c.id = locality AND c.game_system_id = p_system AND s.kind = 'locality' AND NOT s.is_archived
    ) THEN RETURN jsonb_build_object('status', 'invalid_reference'); END IF;

    IF p_action = 'update' THEN
        expected := (p_payload->>'expected_revision')::integer;
        SELECT t.* INTO entity FROM private.entity_templates t WHERE t.game_system_id = p_system AND t.id = p_entity FOR UPDATE;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
        IF entity.revision <> expected THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
        publication := entity.sheet_publication_id;
        audit_before := jsonb_build_object(
            'revision', entity.revision, 'is_visible', entity.visibility = 'members', 'is_archived', entity.archived
        );
    ELSE
        IF (SELECT count(*) FROM private.entity_templates t WHERE t.game_system_id = p_system) >= 200 THEN
            RETURN jsonb_build_object('status', 'library_full');
        END IF;
        SELECT s.published_id INTO publication FROM private.sheet_editorial_state s WHERE s.game_system_id = p_system;
    END IF;

    SELECT s.definition INTO definition FROM private.sheet_publications s WHERE s.game_system_id = p_system AND s.id = publication;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'sheet_unavailable'); END IF;
    IF NOT private.valid_entity_profile(p_system, definition, p_payload->'profile') THEN
        RETURN jsonb_build_object('status', 'invalid_reference');
    END IF;

    IF p_action = 'create' THEN
        INSERT INTO private.entity_templates (
            game_system_id, sheet_publication_id, kind, name, description, private_notes, image_url, locality_id, visibility, profile, archived
        ) VALUES (
            p_system, publication, p_payload->>'kind', btrim(p_payload->>'name'), p_payload->>'description',
            p_payload->>'private_notes', p_payload->>'image_url', locality, p_payload->>'visibility', p_payload->'profile', (p_payload->>'archived')::boolean
        ) RETURNING * INTO entity;
    ELSE
        UPDATE private.entity_templates t SET kind = p_payload->>'kind', name = btrim(p_payload->>'name'),
            description = p_payload->>'description', private_notes = p_payload->>'private_notes', image_url = p_payload->>'image_url',
            locality_id = locality, visibility = p_payload->>'visibility', profile = p_payload->'profile',
            archived = (p_payload->>'archived')::boolean, revision = t.revision + 1
        WHERE t.id = entity.id RETURNING * INTO entity;
    END IF;
    PERFORM private.write_system_audit(p_system, p_action || '_entity_template', 'administration', entity.id, audit_before,
        jsonb_build_object('revision', entity.revision, 'is_visible', entity.visibility = 'members', 'is_archived', entity.archived));
    RETURN jsonb_build_object('status', 'ok', 'data', private.entity_template_json(entity, true));
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
    RETURN jsonb_build_object('status', 'invalid_input');
END;
$$;

REVOKE ALL ON FUNCTION private.valid_entity_item_stacks(uuid,jsonb), private.valid_entity_profile(uuid,jsonb,jsonb),
    private.entity_template_json(private.entity_templates,boolean), public.manage_entity_library(uuid,text,uuid,jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_entity_library(uuid,text,uuid,jsonb) TO authenticated;

COMMIT;
