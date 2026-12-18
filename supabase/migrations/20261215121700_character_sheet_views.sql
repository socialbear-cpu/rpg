BEGIN;

CREATE FUNCTION private.valid_sheet_views(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    step JSONB;
    field JSONB;
    views JSONB;
    composition JSONB;
BEGIN
    FOR step IN SELECT value FROM jsonb_array_elements(p_definition->'steps') LOOP
        FOR field IN SELECT value FROM jsonb_array_elements(step->'components') LOOP
            IF field ? 'views' THEN
                views := field->'views';
                IF jsonb_typeof(views) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
                IF jsonb_array_length(views) NOT BETWEEN 1 AND 5
                    OR NOT views <@ '["creation","overview","session","evolution","master"]'::jsonb
                    OR jsonb_array_length(views) <> (SELECT count(DISTINCT value) FROM jsonb_array_elements(views))
                    THEN RETURN false; END IF;
            END IF;
            IF field->>'required' <> 'true' OR field ? 'formula' OR field ? 'default_value'
                OR field->>'type' = 'visual_composition' THEN CONTINUE; END IF;
            IF field ? 'views' AND NOT field->'views' ? 'creation' THEN RETURN false; END IF;
            IF field->>'type' = 'single_select' AND field->>'presentation' = 'canvas' THEN
                SELECT item.value INTO composition
                FROM jsonb_array_elements(step->'components') WITH ORDINALITY item(value, position)
                WHERE item.value->>'type' = 'visual_composition'
                    AND (NOT field ? 'composition_key' OR item.value->>'composition_key' = field->>'composition_key')
                ORDER BY item.position LIMIT 1;
                IF composition ? 'views' AND NOT composition->'views' ? 'creation' THEN RETURN false; END IF;
            END IF;
        END LOOP;
    END LOOP;
    RETURN true;
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    marker CONSTANT TEXT := 'IF NOT private.valid_sheet_field_controls(p_definition)';
    projection CONSTANT TEXT := $$field - ARRAY['formula', 'default_value', 'access', 'control']$$;
BEGIN
    IF strpos(validator, marker) = 0 OR strpos(validator, projection) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet views extension point';
    END IF;
    validator := replace(validator, marker, 'IF NOT private.valid_sheet_views(p_definition) THEN RETURN false; END IF; ' || marker);
    EXECUTE replace(validator, projection, $$field - ARRAY['formula', 'default_value', 'access', 'control', 'views']$$);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_sheet_views(JSONB) FROM PUBLIC, anon, authenticated;

COMMIT;
