BEGIN;

CREATE OR REPLACE FUNCTION private.prune_sheet_defaults(definition JSONB, answers JSONB, supplied JSONB)
RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    field JSONB;
    field_key TEXT;
    result JSONB := answers;
    available JSONB;
    retained JSONB;
BEGIN
    FOR field IN
        SELECT component.value
        FROM jsonb_array_elements(definition->'steps') step
        CROSS JOIN LATERAL jsonb_array_elements(step.value->'components') component
        ORDER BY (step.value->>'position')::integer, (component.value->>'position')::integer
    LOOP
        field_key := field->>'key';
        IF field->>'type' <> 'single_select' OR supplied ? field_key OR NOT field ? 'default_value' THEN
            CONTINUE;
        END IF;
        IF NOT private.sheet_choice_visible(definition, field, result) THEN
            result := result - field_key;
            CONTINUE;
        END IF;
        SELECT COALESCE(jsonb_agg(to_jsonb(COALESCE(option.value->>'value', option.value->>'label'))), '[]')
        INTO available
        FROM jsonb_array_elements(field->'options') option
        WHERE private.sheet_condition_matches(option.value->'condition', result);

        IF jsonb_typeof(result->field_key) = 'array' THEN
            SELECT jsonb_agg(selection.value ORDER BY selection.position)
            INTO retained
            FROM jsonb_array_elements(result->field_key) WITH ORDINALITY selection(value, position)
            WHERE available @> jsonb_build_array(selection.value);
            IF retained IS NULL THEN
                result := result - field_key;
            ELSE
                result := jsonb_set(result, ARRAY[field_key], retained);
            END IF;
        ELSIF NOT available @> jsonb_build_array(result->field_key) THEN
            result := result - field_key;
        END IF;
    END LOOP;
    RETURN result;
END;
$$;

COMMIT;
