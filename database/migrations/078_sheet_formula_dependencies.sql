BEGIN;

CREATE FUNCTION private.validate_sheet_formula_dependencies(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    field JSONB;
    field_key TEXT;
    pending JSONB := '{}';
    numeric_keys TEXT[] := ARRAY[]::text[];
    resolved TEXT[] := ARRAY[]::text[];
    initial_values JSONB := '{}';
    refs TEXT[];
    progress BOOLEAN;
BEGIN
    FOR field IN
        SELECT component.value
        FROM jsonb_array_elements(p_definition->'steps') step
        CROSS JOIN LATERAL jsonb_array_elements(step.value->'components') component
    LOOP
        field_key := field->>'key';
        IF field->>'type' = 'number' THEN
            numeric_keys := array_append(numeric_keys, field_key);
        END IF;
        IF field ? 'formula' THEN
            IF field->>'type' <> 'number' THEN RETURN false; END IF;
            pending := pending || jsonb_build_object(field_key, jsonb_build_object(
                'formula', field->'formula', 'refs', private.sheet_expression_refs(field->'formula')
            ));
        ELSIF field->>'type' = 'number' THEN
            resolved := array_append(resolved, field_key);
            IF field ? 'default_value' THEN
                initial_values := initial_values || jsonb_build_object(field_key, field->'default_value');
            END IF;
        END IF;
    END LOOP;

    WHILE pending <> '{}'::jsonb LOOP
        progress := false;
        FOR field_key, field IN SELECT key, value FROM jsonb_each(pending) LOOP
            refs := ARRAY(SELECT jsonb_array_elements_text(field->'refs'));
            IF NOT refs <@ numeric_keys THEN RETURN false; END IF;
            IF NOT refs <@ resolved THEN CONTINUE; END IF;
            IF initial_values ?& refs THEN
                initial_values := initial_values || jsonb_build_object(
                    field_key, private.evaluate_sheet_expression(field->'formula', initial_values)
                );
            END IF;
            resolved := array_append(resolved, field_key);
            pending := pending - field_key;
            progress := true;
        END LOOP;
        IF NOT progress THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_valid_character_sheet_definition(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    field JSONB;
    step JSONB;
    steps JSONB := '[]';
    components JSONB;
    v_default JSONB;
BEGIN
    FOR step IN SELECT jsonb_array_elements(p_definition->'steps') LOOP
        components := '[]';
        FOR field IN SELECT jsonb_array_elements(step->'components') LOOP
            IF field ? 'default_value' THEN
                v_default := field->'default_value';
                IF field->>'required' = 'true' AND (
                    (jsonb_typeof(v_default) = 'string' AND btrim(v_default#>>'{}') = '') OR v_default = '[]'::jsonb
                ) THEN RETURN false; END IF;
                CASE field->>'type'
                WHEN 'number' THEN
                    IF jsonb_typeof(v_default) <> 'number'
                        OR abs((v_default#>>'{}')::numeric) > 9007199254740991 THEN RETURN false; END IF;
                WHEN 'short_text', 'long_text' THEN
                    IF jsonb_typeof(v_default) <> 'string' OR length(v_default#>>'{}') > 10000
                    THEN RETURN false; END IF;
                WHEN 'single_select' THEN
                    IF field->>'selection_mode' = 'multiple' THEN
                        IF jsonb_typeof(v_default) <> 'array' OR EXISTS (
                            SELECT 1 FROM jsonb_array_elements(v_default) choice
                            WHERE jsonb_typeof(choice) <> 'string' OR NOT EXISTS (
                                SELECT 1 FROM jsonb_array_elements(field->'options') option
                                WHERE to_jsonb(COALESCE(option->>'value', option->>'label')) = choice
                            )
                        ) OR (SELECT count(DISTINCT value) FROM jsonb_array_elements(v_default)) <> jsonb_array_length(v_default)
                        THEN RETURN false; END IF;
                    ELSIF jsonb_typeof(v_default) <> 'string' OR NOT EXISTS (
                        SELECT 1 FROM jsonb_array_elements(field->'options') option
                        WHERE to_jsonb(COALESCE(option->>'value', option->>'label')) = v_default
                    ) THEN RETURN false; END IF;
                ELSE RETURN false;
                END CASE;
            END IF;
            components := components || jsonb_build_array(field - ARRAY['formula', 'default_value']);
        END LOOP;
        steps := steps || jsonb_build_array(jsonb_set(step, '{components}', components));
    END LOOP;
    IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition, '{steps}', steps))
    THEN RETURN false; END IF;
    RETURN private.validate_sheet_formula_dependencies(p_definition);
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_sheet_formula_dependencies(JSONB) FROM PUBLIC, anon, authenticated;

COMMIT;
