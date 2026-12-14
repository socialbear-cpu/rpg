BEGIN;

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
    activation JSONB;
    resource JSONB;
    threshold NUMERIC;
    lower_limit NUMERIC;
    upper_limit NUMERIC;
BEGIN
    IF p_definition ? 'resources' AND NOT private.valid_sheet_resources(p_definition->'resources') THEN
        RETURN false;
    END IF;
    -- Both trigger targets are resolved against this publication.
    FOR activation IN SELECT value->'activate_on' FROM jsonb_array_elements(p_definition->'effects')
        WHERE value ? 'activate_on'
    LOOP
        IF activation IN ('"level_up"'::jsonb, '"rest"'::jsonb) THEN CONTINUE; END IF;
        IF jsonb_typeof(activation) IS DISTINCT FROM 'object'
            OR jsonb_typeof(activation->'direction') IS DISTINCT FROM 'string'
            OR activation->>'direction' NOT IN ('at_or_below', 'at_or_above')
            OR jsonb_typeof(activation->'threshold') IS DISTINCT FROM 'number' THEN
            RETURN false;
        END IF;
        threshold := (activation->'threshold')::numeric;

        CASE activation->>'event'
        WHEN 'resource_threshold' THEN
            IF jsonb_typeof(activation->'resource_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event','resource_key','direction','threshold'] <> '{}'::jsonb
                OR trunc(threshold) <> threshold THEN RETURN false; END IF;
            SELECT value INTO resource FROM jsonb_array_elements(p_definition->'resources')
            WHERE value->>'key' = activation->>'resource_key';
            IF NOT FOUND THEN RETURN false; END IF;
            lower_limit := (resource->'minimum')::integer;
            upper_limit := (resource->'maximum')::integer;
        WHEN 'attribute_threshold' THEN
            IF jsonb_typeof(activation->'attribute_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event','attribute_key','direction','threshold'] <> '{}'::jsonb
                OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'steps') s
                    CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f
                    WHERE f.value->>'key' = activation->>'attribute_key'
                      AND f.value->>'type' = 'number' AND NOT f.value ? 'formula'
                ) THEN RETURN false; END IF;
            lower_limit := -9007199254740991;
            upper_limit := 9007199254740991;
        ELSE RETURN false;
        END CASE;

        IF threshold NOT BETWEEN lower_limit AND upper_limit
            OR (activation->>'direction' = 'at_or_below' AND threshold = upper_limit)
            OR (activation->>'direction' = 'at_or_above' AND threshold = lower_limit) THEN
            RETURN false;
        END IF;
    END LOOP;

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
    IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition - ARRAY['resources', 'modifiers', 'effects'], '{steps}', steps))
    THEN RETURN false; END IF;
    RETURN private.validate_sheet_formula_dependencies(p_definition);
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

CREATE TABLE private.character_rest_requests (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    applied BOOLEAN NOT NULL,
    PRIMARY KEY (character_id, request_id)
);
ALTER TABLE private.character_rest_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_rest_requests FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.rest_character(p_system UUID, p_character UUID, p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    effects JSONB;
    applied BOOLEAN;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_request IS NULL THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;

    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    SELECT p.definition INTO definition
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.user_id = actor AND c.status = 'active'
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    -- The character lock serializes receipts with other sheet changes and retries.
    SELECT r.applied INTO applied FROM private.character_rest_requests r
    WHERE r.character_id = p_character AND r.request_id = p_request;
    IF NOT FOUND THEN
        SELECT jsonb_agg(effect) INTO effects
        FROM jsonb_array_elements(definition->'effects') effect
        WHERE effect->'activate_on' = '"rest"'::jsonb;
        IF effects IS NULL THEN RETURN jsonb_build_object('status', 'unavailable'); END IF;

        BEGIN
            applied := private.activate_character_conditions(p_character, effects);
            IF applied THEN
                UPDATE public.characters SET attributes = attributes WHERE id = p_character;
            END IF;
            INSERT INTO private.character_rest_requests(character_id, request_id, applied)
            VALUES (p_character, p_request, applied);
        EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
            RETURN jsonb_build_object('status', 'formula_error');
        END;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('applied', applied));
END;
$$;

REVOKE ALL ON FUNCTION public.rest_character(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rest_character(UUID, UUID, UUID) TO authenticated;

COMMIT;
