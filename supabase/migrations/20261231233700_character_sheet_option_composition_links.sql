BEGIN;

ALTER FUNCTION private.is_valid_sheet_before_values(JSONB)
    RENAME TO is_valid_sheet_before_option_composition_links;

CREATE FUNCTION private.is_valid_sheet_before_values(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $function$
DECLARE
    v_step JSONB;
    v_component JSONB;
    v_option JSONB;
    v_composition_keys TEXT[];
    v_options JSONB;
    v_components JSONB;
    v_steps JSONB := '[]'::JSONB;
BEGIN
    FOR v_step IN SELECT value FROM jsonb_array_elements(p_definition->'steps')
    LOOP
        v_composition_keys := ARRAY[]::TEXT[];
        FOR v_component IN SELECT value FROM jsonb_array_elements(v_step->'components')
        LOOP
            IF v_component->>'type' = 'visual_composition' THEN
                v_composition_keys := array_append(v_composition_keys, v_component->>'composition_key');
            END IF;
        END LOOP;

        v_components := '[]'::JSONB;
        FOR v_component IN SELECT value FROM jsonb_array_elements(v_step->'components')
        LOOP
            IF v_component->>'type' = 'single_select'
               AND jsonb_typeof(v_component->'options') = 'array' THEN
                v_options := '[]'::JSONB;
                FOR v_option IN SELECT value FROM jsonb_array_elements(v_component->'options')
                LOOP
                    IF v_option ? 'composition_key' THEN
                        IF v_component->>'presentation' IS DISTINCT FROM 'select'
                           OR v_component ? 'control'
                           OR jsonb_typeof(v_option->'composition_key') IS DISTINCT FROM 'string'
                           OR v_option->>'composition_key' !~ '^[a-z][a-z0-9_]{0,39}$'
                           OR NOT (v_option->>'composition_key' = ANY(v_composition_keys)) THEN
                            RETURN FALSE;
                        END IF;
                        v_option := v_option - 'composition_key';
                    END IF;
                    v_options := v_options || jsonb_build_array(v_option);
                END LOOP;
                v_component := jsonb_set(v_component, '{options}', v_options);
            END IF;
            v_components := v_components || jsonb_build_array(v_component);
        END LOOP;

        v_steps := v_steps || jsonb_build_array(jsonb_set(v_step, '{components}', v_components));
    END LOOP;

    RETURN private.is_valid_sheet_before_option_composition_links(
        jsonb_set(p_definition, '{steps}', v_steps)
    );
EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
END;
$function$;

REVOKE ALL ON FUNCTION private.is_valid_sheet_before_values(JSONB) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION private.is_valid_sheet_before_values(JSONB) IS
    'Validates option-to-composition references, then delegates to the prior sheet validator.';

COMMIT;
