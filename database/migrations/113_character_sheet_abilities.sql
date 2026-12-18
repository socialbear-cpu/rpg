BEGIN;

CREATE FUNCTION private.valid_sheet_abilities(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    abilities JSONB := p_definition->'abilities';
    ability JSONB;
BEGIN
    IF abilities IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(abilities) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(abilities) = 0 THEN RETURN true; END IF;
    IF jsonb_typeof(p_definition->'actions') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(abilities) > 20 OR jsonb_array_length(abilities) <>
        (SELECT count(DISTINCT item->>'key') FROM jsonb_array_elements(abilities) item)
        THEN RETURN false; END IF;
    FOR ability IN SELECT value FROM jsonb_array_elements(abilities) LOOP
        IF jsonb_typeof(ability) IS DISTINCT FROM 'object'
            OR ability - ARRAY['key','label','description','action_keys','grant_on_creation'] <> '{}'::jsonb
            OR jsonb_typeof(ability->'key') IS DISTINCT FROM 'string' OR ability->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR jsonb_typeof(ability->'label') IS DISTINCT FROM 'string' OR length(btrim(ability->>'label')) NOT BETWEEN 1 AND 80
            OR (ability ? 'description' AND (jsonb_typeof(ability->'description') <> 'string' OR length(ability->>'description') > 500))
            OR (ability ? 'grant_on_creation' AND jsonb_typeof(ability->'grant_on_creation') <> 'boolean')
            OR jsonb_typeof(ability->'action_keys') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
        IF jsonb_array_length(ability->'action_keys') NOT BETWEEN 1 AND 20
            OR jsonb_array_length(ability->'action_keys') <>
                (SELECT count(DISTINCT value) FROM jsonb_array_elements(ability->'action_keys'))
            OR EXISTS (
                SELECT 1 FROM jsonb_array_elements(ability->'action_keys') wanted
                WHERE NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'actions') action WHERE action->'key' = wanted
                )
            ) THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE TABLE private.character_sheet_ability_grants (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    publication_id UUID NOT NULL REFERENCES private.sheet_publications(id) ON DELETE CASCADE,
    ability_key TEXT NOT NULL CHECK (ability_key ~ '^[a-z][a-z0-9_]{0,39}$'),
    source TEXT NOT NULL CHECK (source IN ('creation','choice','progression','equipment','consumable','reward','effect','administrative')),
    source_key TEXT NOT NULL CHECK (length(btrim(source_key)) BETWEEN 1 AND 120),
    expires_at TIMESTAMPTZ,
    PRIMARY KEY (character_id, publication_id, ability_key, source, source_key)
);
ALTER TABLE private.character_sheet_ability_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_sheet_ability_grants FROM PUBLIC, anon, authenticated;

-- Trusted feature workflows call this with the origin of their grant. The public RPC only manages the manual origin.
CREATE FUNCTION private.set_character_ability_grant(
    p_system UUID, p_character UUID, p_key TEXT, p_source TEXT, p_source_key TEXT,
    p_granted BOOLEAN, p_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS BOOLEAN LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    publication UUID;
BEGIN
    SELECT c.sheet_publication_id INTO publication
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.status = 'active'
        AND EXISTS (SELECT 1 FROM jsonb_array_elements(p.definition->'abilities') ability WHERE ability->>'key' = p_key)
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN false; END IF;
    IF p_granted THEN
        INSERT INTO private.character_sheet_ability_grants AS existing
            (character_id, publication_id, ability_key, source, source_key, expires_at)
        VALUES (p_character, publication, p_key, p_source, p_source_key, p_expires_at)
        ON CONFLICT (character_id, publication_id, ability_key, source, source_key) DO UPDATE
        SET expires_at = EXCLUDED.expires_at WHERE existing.expires_at IS DISTINCT FROM EXCLUDED.expires_at;
    ELSE
        DELETE FROM private.character_sheet_ability_grants
        WHERE character_id = p_character AND publication_id = publication AND ability_key = p_key
            AND source = p_source AND source_key = p_source_key;
    END IF;
    RETURN true;
END;
$$;

CREATE FUNCTION private.initialize_character_sheet_abilities()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    INSERT INTO private.character_sheet_ability_grants(character_id, publication_id, ability_key, source, source_key)
    SELECT NEW.id, NEW.sheet_publication_id, ability->>'key', 'creation', 'initial'
    FROM private.sheet_publications publication
    CROSS JOIN LATERAL jsonb_array_elements(publication.definition->'abilities') ability
    WHERE publication.id = NEW.sheet_publication_id AND NEW.status = 'active'
        AND ability->'grant_on_creation' = 'true'::jsonb;
    RETURN NEW;
END;
$$;
CREATE TRIGGER initialize_character_sheet_abilities AFTER INSERT ON public.characters
FOR EACH ROW EXECUTE FUNCTION private.initialize_character_sheet_abilities();

CREATE FUNCTION private.character_ability_is_active(p_character UUID, p_publication UUID, p_key TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM private.character_sheet_ability_grants grant_entry
        WHERE grant_entry.character_id = p_character AND grant_entry.publication_id = p_publication AND grant_entry.ability_key = p_key
            AND (grant_entry.expires_at IS NULL OR grant_entry.expires_at > statement_timestamp())
    );
$$;

CREATE FUNCTION private.character_ability_allows_action(
    p_character UUID, p_publication UUID, p_abilities JSONB, p_key TEXT
)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = ''
AS $$
    WITH linked AS (
        SELECT ability->>'key' AS key FROM jsonb_array_elements(p_abilities) ability
        WHERE ability->'action_keys' ? p_key
    )
    SELECT NOT EXISTS (SELECT 1 FROM linked) OR EXISTS (
        SELECT 1 FROM linked WHERE private.character_ability_is_active(p_character, p_publication, linked.key)
    );
$$;

CREATE FUNCTION public.character_sheet_abilities(
    p_system UUID, p_character UUID, p_key TEXT DEFAULT NULL, p_granted BOOLEAN DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    master BOOLEAN;
    publication UUID;
    definition JSONB;
    abilities JSONB;
    available JSONB;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    IF (p_key IS NULL) <> (p_granted IS NULL) OR (p_key IS NOT NULL AND p_key !~ '^[a-z][a-z0-9_]{0,39}$') THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;
    master := private.has_system_role(p_system, ARRAY['owner']);
    IF p_granted IS NOT NULL THEN
        IF NOT master THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
        IF NOT private.system_entry_allowed(p_system, actor) OR NOT private.has_system_role(p_system, ARRAY['owner']) THEN
            RETURN jsonb_build_object('status', 'forbidden');
        END IF;
        IF NOT private.set_character_ability_grant(p_system, p_character, p_key, 'administrative', 'manual', p_granted)
            THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
    END IF;
    SELECT p.id, p.definition INTO publication, definition
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.status = 'active' AND (c.user_id = actor OR master);
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
    SELECT COALESCE(jsonb_agg(jsonb_build_object('key', ability->>'key',
        'active', private.character_ability_is_active(p_character, publication, ability->>'key'),
        'manual', master AND EXISTS (
            SELECT 1 FROM private.character_sheet_ability_grants grant_entry
            WHERE grant_entry.character_id = p_character AND grant_entry.publication_id = publication
                AND grant_entry.ability_key = ability->>'key' AND source = 'administrative' AND source_key = 'manual'
                AND (expires_at IS NULL OR expires_at > statement_timestamp())
        )) ORDER BY position), '[]'::jsonb)
    INTO abilities FROM jsonb_array_elements(definition->'abilities') WITH ORDINALITY item(ability, position);
    SELECT COALESCE(jsonb_agg(action->>'key' ORDER BY position), '[]'::jsonb)
    INTO available FROM jsonb_array_elements(definition->'actions') WITH ORDINALITY item(action, position)
    WHERE private.character_ability_allows_action(p_character, publication, definition->'abilities', action->>'key');
    RETURN jsonb_build_object('status', 'ok', 'data',
        jsonb_build_object('abilities', abilities, 'can_manage', master, 'available_action_keys', available));
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    executor TEXT := pg_get_functiondef('public.execute_character_sheet_action(uuid,uuid,text,uuid,uuid,uuid)'::regprocedure);
    validation_marker CONSTANT TEXT := 'IF NOT private.valid_sheet_views(p_definition)';
    projection CONSTANT TEXT := $$ARRAY['resources', 'modifiers', 'effects', 'actions', 'rule_events']$$;
    action_marker CONSTANT TEXT := $$IF configured_action->'requires_target' = 'true'::jsonb THEN$$;
BEGIN
    IF strpos(validator, validation_marker) = 0 OR strpos(validator, projection) = 0 OR strpos(executor, action_marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet ability extension point';
    END IF;
    validator := replace(validator, validation_marker, 'IF NOT private.valid_sheet_abilities(p_definition) THEN RETURN false; END IF; ' || validation_marker);
    EXECUTE replace(validator, projection, $$ARRAY['resources', 'modifiers', 'effects', 'actions', 'rule_events', 'abilities']$$);
    EXECUTE replace(executor, action_marker, $extension$
        IF NOT private.character_ability_allows_action(p_character,
            (SELECT sheet_publication_id FROM public.characters WHERE id = p_character), definition->'abilities', p_key)
            THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
        $extension$ || action_marker);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_sheet_abilities(JSONB), private.initialize_character_sheet_abilities(),
    private.set_character_ability_grant(UUID,UUID,TEXT,TEXT,TEXT,BOOLEAN,TIMESTAMPTZ),
    private.character_ability_is_active(UUID,UUID,TEXT), private.character_ability_allows_action(UUID,UUID,JSONB,TEXT),
    public.character_sheet_abilities(UUID,UUID,TEXT,BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.character_sheet_abilities(UUID,UUID,TEXT,BOOLEAN) TO authenticated;

COMMIT;
