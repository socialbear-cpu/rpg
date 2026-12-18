BEGIN;

CREATE FUNCTION private.is_valid_character_sheet_composition_associations(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
    v_step JSONB;
    v_component JSONB;
    v_element JSONB;
    v_composition_keys TEXT[];
    v_composition_key TEXT;
BEGIN
    IF pg_catalog.jsonb_typeof(p_definition) IS DISTINCT FROM 'object'
       OR pg_catalog.jsonb_typeof(p_definition->'steps') IS DISTINCT FROM 'array' THEN
        RETURN FALSE;
    END IF;

    FOR v_step IN
        SELECT value FROM pg_catalog.jsonb_array_elements(p_definition->'steps') AS entry(value)
    LOOP
        IF pg_catalog.jsonb_typeof(v_step->'components') IS DISTINCT FROM 'array'
           OR (v_step ? 'elements' AND pg_catalog.jsonb_typeof(v_step->'elements') IS DISTINCT FROM 'array') THEN
            RETURN FALSE;
        END IF;

        v_composition_keys := ARRAY[]::TEXT[];
        FOR v_component IN
            SELECT value FROM pg_catalog.jsonb_array_elements(v_step->'components') AS entry(value)
        LOOP
            IF v_component->>'type' = 'visual_composition' THEN
                v_composition_keys := pg_catalog.array_append(v_composition_keys, v_component->>'composition_key');
            END IF;
        END LOOP;

        IF pg_catalog.cardinality(v_composition_keys) = 0 THEN
            CONTINUE;
        END IF;

        FOR v_element IN
            SELECT value FROM pg_catalog.jsonb_array_elements(COALESCE(v_step->'elements', '[]'::JSONB)) AS entry(value)
        LOOP
            v_composition_key := v_element->>'composition_key';
            IF v_composition_key IS NULL THEN
                IF pg_catalog.cardinality(v_composition_keys) > 1 THEN
                    RETURN FALSE;
                END IF;
            ELSIF NOT (v_composition_key = ANY(v_composition_keys)) THEN
                RETURN FALSE;
            END IF;
        END LOOP;

        FOR v_component IN
            SELECT value FROM pg_catalog.jsonb_array_elements(v_step->'components') AS entry(value)
        LOOP
            IF v_component->>'type' = 'single_select'
               AND v_component->>'presentation' = 'canvas' THEN
                v_composition_key := v_component->>'composition_key';
                IF v_composition_key IS NULL THEN
                    IF pg_catalog.cardinality(v_composition_keys) > 1 THEN
                        RETURN FALSE;
                    END IF;
                ELSIF NOT (v_composition_key = ANY(v_composition_keys)) THEN
                    RETURN FALSE;
                END IF;
            END IF;
        END LOOP;
    END LOOP;

    RETURN TRUE;
END;
$function$;

REVOKE ALL ON FUNCTION private.is_valid_character_sheet_composition_associations(JSONB) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.enforce_character_sheet_composition_associations()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF private.is_valid_character_sheet_composition_associations(NEW.definition) THEN
        RETURN NEW;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM private.sheet_publications AS publication
        WHERE publication.game_system_id = NEW.game_system_id
          AND publication.definition = NEW.definition
    ) THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Invalid character sheet composition associations'
        USING ERRCODE = '22023';
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_character_sheet_composition_associations() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER validate_sheet_publication_composition_associations
    BEFORE INSERT OR UPDATE OF definition ON private.sheet_publications
    FOR EACH ROW EXECUTE FUNCTION private.enforce_character_sheet_composition_associations();

CREATE TRIGGER validate_sheet_editorial_state_composition_associations
    BEFORE INSERT OR UPDATE OF definition ON private.sheet_editorial_state
    FOR EACH ROW EXECUTE FUNCTION private.enforce_character_sheet_composition_associations();

COMMIT;
