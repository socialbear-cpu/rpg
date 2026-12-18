BEGIN;

CREATE FUNCTION private.valid_sheet_repeater(p_value JSONB)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
    SELECT jsonb_typeof(p_value) = 'string' AND (
        p_value#>>'{}' = '' OR (
            replace(p_value#>>'{}', E'\n', '') !~ '[[:cntrl:]]'
            AND cardinality(string_to_array(p_value#>>'{}', E'\n')) <= 20
            AND NOT EXISTS (
                SELECT 1 FROM unnest(string_to_array(p_value#>>'{}', E'\n')) AS item(value)
                WHERE btrim(item.value) = '' OR char_length(item.value) > 120
            )
        )
    );
$$;

CREATE FUNCTION private.valid_sheet_field_controls(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    field JSONB;
    config JSONB;
    kind TEXT;
    source TEXT;
BEGIN
    FOR field IN
        SELECT component FROM jsonb_array_elements(p_definition->'steps') step
        CROSS JOIN LATERAL jsonb_array_elements(step->'components') component
        WHERE component ? 'control'
    LOOP
        config := field->'control';
        kind := config->>'kind';
        IF jsonb_typeof(config) IS DISTINCT FROM 'object' OR jsonb_typeof(config->'kind') IS DISTINCT FROM 'string'
            THEN RETURN false; END IF;
        IF kind = 'repeater' THEN
            IF config - 'kind' <> '{}'::jsonb OR field->>'type' IS DISTINCT FROM 'long_text'
                OR (field ? 'default_value' AND NOT private.valid_sheet_repeater(field->'default_value'))
                THEN RETURN false; END IF;
            CONTINUE;
        END IF;
        IF field->>'type' IS DISTINCT FROM 'single_select' OR field->>'presentation' IS DISTINCT FROM 'select'
            OR jsonb_typeof(field->'options') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
        IF kind = 'checkbox' THEN
            IF config - 'kind' <> '{}'::jsonb OR field->>'selection_mode' = 'multiple'
                OR jsonb_array_length(field->'options') <> 2 OR NOT field->'options' @> '[{"value":"on"},{"value":"off"}]'::jsonb
                OR EXISTS (SELECT 1 FROM jsonb_array_elements(field->'options') option WHERE option ? 'condition')
                THEN RETURN false; END IF;
        ELSIF kind IN ('reference','collection') THEN
            source := config->>'source';
            IF jsonb_typeof(config->'source') IS DISTINCT FROM 'string' OR source NOT IN ('actions','effects','resources')
                OR config - ARRAY['kind','source'] <> '{}'::jsonb
                OR (COALESCE(field->>'selection_mode','single') = 'multiple') <> (kind = 'collection')
                OR EXISTS (
                    SELECT 1 FROM jsonb_array_elements(field->'options') option
                    WHERE jsonb_typeof(option->'value') IS DISTINCT FROM 'string' OR NOT EXISTS (
                        SELECT 1 FROM jsonb_array_elements(p_definition->source) entity WHERE entity->>'key' = option->>'value'
                    )
                ) THEN RETURN false; END IF;
        ELSE
            RETURN false;
        END IF;
    END LOOP;
    RETURN true;
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    answers TEXT := pg_get_functiondef('private.validate_character_sheet_answers()'::regprocedure);
    impact TEXT := pg_get_functiondef('private.sheet_publication_impact(uuid,jsonb)'::regprocedure);
    validation_marker CONSTANT TEXT := 'IF NOT private.valid_sheet_field_access(p_definition)';
    projection_marker CONSTANT TEXT := $$field - ARRAY['formula', 'default_value', 'access']$$;
    answer_marker CONSTANT TEXT := '  empty_answer:=';
    impact_marker CONSTANT TEXT := $$ELSIF old_field->>'type'='single_select'$$;
BEGIN
    IF strpos(validator, validation_marker) = 0 OR strpos(validator, projection_marker) = 0
        OR strpos(answers, answer_marker) = 0 OR strpos(impact, impact_marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet field control extension point';
    END IF;
    validator := replace(validator, validation_marker,
        'IF NOT private.valid_sheet_field_controls(p_definition) THEN RETURN false; END IF; ' || validation_marker);
    EXECUTE replace(validator, projection_marker, $$field - ARRAY['formula', 'default_value', 'access', 'control']$$);
    EXECUTE replace(answers, answer_marker, $extension$
        IF field#>>'{control,kind}' = 'repeater' AND v_answer IS NOT NULL AND v_answer <> 'null'::jsonb
            AND NOT private.valid_sheet_repeater(v_answer) THEN
            RAISE EXCEPTION 'Invalid repeated field' USING ERRCODE = '22023';
        END IF;
    $extension$ || answer_marker);
    EXECUTE replace(impact, impact_marker, $extension$
        ELSIF new_field->'control' IS DISTINCT FROM old_field->'control' THEN reason := 'used_control_changed';
        $extension$ || impact_marker);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_sheet_repeater(JSONB), private.valid_sheet_field_controls(JSONB)
    FROM PUBLIC, anon, authenticated;

COMMIT;
