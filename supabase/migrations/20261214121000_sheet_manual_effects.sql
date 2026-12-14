BEGIN;

CREATE TABLE private.character_effect_states (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    effect_key TEXT NOT NULL CHECK (effect_key ~ '^[a-z][a-z0-9_]{0,39}$'),
    active BOOLEAN NOT NULL,
    revision BIGINT NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
    changed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (character_id, effect_key)
);
ALTER TABLE private.character_effect_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_effect_states FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.sheet_expression_refs(p_expression JSONB, p_choices JSONB, p_modifiers JSONB, p_conditions JSONB,
    OUT numeric_refs TEXT[], OUT uses_selection BOOLEAN)
RETURNS RECORD
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    entry RECORD;
    node JSONB;
    total INTEGER := 0;
    source_length INTEGER := 0;
    function_name TEXT;
    argument_count INTEGER;
BEGIN
    numeric_refs := ARRAY[]::text[];
    uses_selection := false;
    IF p_expression IS NULL OR length(p_expression::text) > 16000 THEN
        RAISE EXCEPTION 'Invalid expression' USING ERRCODE = '22023';
    END IF;
    FOR entry IN
        WITH RECURSIVE nodes(value, depth) AS (
            SELECT p_expression, 0
            UNION ALL
            SELECT child.value, nodes.depth + 1
            FROM nodes
            CROSS JOIN LATERAL jsonb_array_elements(CASE
                WHEN nodes.value->>'kind' = 'binary' THEN jsonb_build_array(nodes.value->'left', nodes.value->'right')
                WHEN nodes.value->>'kind' = 'call' AND jsonb_typeof(nodes.value->'args') = 'array' THEN nodes.value->'args'
                ELSE '[]'::jsonb END) child
            WHERE nodes.depth <= 16
        )
        SELECT * FROM nodes
    LOOP
        total := total + 1;
        node := entry.value;
        IF total > 256 OR entry.depth > 16 OR jsonb_typeof(node) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Expression limit' USING ERRCODE = '22023';
        END IF;
        CASE node->>'kind'
        WHEN 'number' THEN
            IF jsonb_typeof(node->'value') IS DISTINCT FROM 'number' OR node - ARRAY['kind','value'] <> '{}'::jsonb
                OR abs((node->>'value')::numeric) > 9007199254740991 THEN
                RAISE EXCEPTION 'Invalid number' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(node->>'value');
        WHEN 'field' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR node - ARRAY['kind','key'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid reference' USING ERRCODE = '22023';
            END IF;
            numeric_refs := array_append(numeric_refs, node->>'key');
            source_length := source_length + length(node->>'key');
        WHEN 'condition' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR node - ARRAY['kind','key'] <> '{}'::jsonb OR NOT p_conditions ? (node->>'key') THEN
                RAISE EXCEPTION 'Unknown or invalid condition' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + 18 + length(node->>'key');
        WHEN 'modifier' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(node->'reference') IS DISTINCT FROM 'string'
                OR node->>'reference' NOT IN ('modifier', 'effective')
                OR node - ARRAY['kind','key','reference'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid modifier reference' USING ERRCODE = '22023';
            END IF;
            IF node->>'reference' = 'effective' THEN
                numeric_refs := array_append(numeric_refs, node->>'key');
            ELSIF NOT p_modifiers ? (node->>'key') THEN
                RAISE EXCEPTION 'Unknown modifier' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(node->>'reference') + length(node->>'key') + 2;
        WHEN 'progression' THEN
            IF jsonb_typeof(node->'reference') IS DISTINCT FROM 'string'
                OR node->>'reference' NOT IN ('progression_level', 'progression_xp')
                OR node - ARRAY['kind','reference'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid progression reference' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(node->>'reference') + 2;
        WHEN 'resource' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(node->'reference') IS DISTINCT FROM 'string'
                OR node->>'reference' NOT IN ('resource_current', 'resource_max')
                OR node - ARRAY['kind','key','reference'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid resource reference' USING ERRCODE = '22023';
            END IF;
            numeric_refs := array_append(numeric_refs, '@resource:' || (node->>'key'));
            uses_selection := true; -- Resource values also depend on the character.
            source_length := source_length + length(node->>'reference') + 2 + length(node->>'key');
        WHEN 'selection' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(node->'option') IS DISTINCT FROM 'string'
                OR length(node->>'option') NOT BETWEEN 1 AND 80
                OR node - ARRAY['kind','key','option'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid choice reference' USING ERRCODE = '22023';
            END IF;
            IF jsonb_typeof(p_choices->(node->>'key')) IS DISTINCT FROM 'array'
                OR NOT (p_choices->(node->>'key')) ? (node->>'option') THEN
                RAISE EXCEPTION 'Unknown choice option' USING ERRCODE = '22023';
            END IF;
            uses_selection := true;
            source_length := source_length + 12 + length(node->>'key') + length((node->'option')::text);
        WHEN 'binary' THEN
            IF NOT node ?& ARRAY['kind','left','right','operator']
                OR jsonb_typeof(node->'operator') IS DISTINCT FROM 'string'
                OR node->>'operator' NOT IN ('+','-','*','/','<','<=','>','>=','==','!=','&&','||')
                OR node - ARRAY['kind','left','right','operator'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid operator' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + 4 + length(node->>'operator');
        WHEN 'call' THEN
            function_name := node->>'name';
            IF NOT node ?& ARRAY['kind','name','args'] OR jsonb_typeof(node->'name') IS DISTINCT FROM 'string'
                OR function_name NOT IN ('min','max','floor','ceil','not','if')
                OR jsonb_typeof(node->'args') IS DISTINCT FROM 'array'
                OR node - ARRAY['kind','name','args'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid function' USING ERRCODE = '22023';
            END IF;
            argument_count := jsonb_array_length(node->'args');
            IF argument_count NOT BETWEEN 1 AND 20
                OR (function_name IN ('floor','ceil','not') AND argument_count <> 1)
                OR (function_name = 'if' AND argument_count <> 3) THEN
                RAISE EXCEPTION 'Invalid function arguments' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(function_name) + 2 + 2 * (argument_count - 1);
        ELSE RAISE EXCEPTION 'Invalid expression node' USING ERRCODE = '22023';
        END CASE;
        IF source_length > 1000 THEN
            RAISE EXCEPTION 'Expression source limit' USING ERRCODE = '22023';
        END IF;
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION private.sheet_expression_refs(p_expression JSONB, p_choices JSONB, p_modifiers JSONB,
    OUT numeric_refs TEXT[], OUT uses_selection BOOLEAN)
RETURNS RECORD LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
    SELECT refs.numeric_refs, refs.uses_selection
    FROM private.sheet_expression_refs(p_expression, p_choices, p_modifiers, '{}'::jsonb) refs
$$;

CREATE OR REPLACE FUNCTION private.evaluate_sheet_expression(node JSONB, answers JSONB, depth INTEGER DEFAULT 0)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    value DOUBLE PRECISION;
    l DOUBLE PRECISION;
    r DOUBLE PRECISION;
    arg JSONB;
    selection JSONB;
    operator TEXT := node->>'operator';
    function_name TEXT := node->>'name';
BEGIN
    IF depth > 16 THEN RAISE EXCEPTION 'Expression depth' USING ERRCODE = '22023'; END IF;
    CASE node->>'kind'
    WHEN 'number' THEN value := (node->>'value')::numeric;
    WHEN 'field' THEN
        IF jsonb_typeof(answers->(node->>'key')) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing numeric answer' USING ERRCODE = '22023';
        END IF;
        value := (answers->>(node->>'key'))::numeric;
    WHEN 'condition' THEN
        selection := answers->'@conditions'->(node->>'key');
        IF jsonb_typeof(selection) IS DISTINCT FROM 'boolean' THEN
            RAISE EXCEPTION 'Missing condition state' USING ERRCODE = '22023';
        END IF;
        RETURN (selection::boolean)::integer;
    WHEN 'modifier' THEN
        IF node->>'reference' = 'modifier' THEN
            selection := answers->'@modifiers'->(node->>'key');
        ELSE
            selection := answers->(node->>'key');
        END IF;
        IF jsonb_typeof(selection) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing modifier or numeric answer' USING ERRCODE = '22023';
        END IF;
        value := selection::numeric;
        IF node->>'reference' = 'effective' THEN
            value := value + COALESCE((answers->'@modifier_totals'->>(node->>'key'))::double precision, 0);
        END IF;
    WHEN 'progression' THEN
        selection := answers->'@progression'->
            (CASE node->>'reference' WHEN 'progression_level' THEN 'level' WHEN 'progression_xp' THEN 'total_xp' END);
        IF jsonb_typeof(selection) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing progression value' USING ERRCODE = '22023';
        END IF;
        value := selection::numeric;
    WHEN 'resource' THEN
        selection := answers->'@resources'->(node->>'key')->
            (CASE node->>'reference' WHEN 'resource_current' THEN 'current' WHEN 'resource_max' THEN 'maximum' END);
        IF jsonb_typeof(selection) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing resource value' USING ERRCODE = '22023';
        END IF;
        value := selection::numeric;
    WHEN 'selection' THEN
        selection := answers->(node->>'key');
        RETURN CASE jsonb_typeof(selection)
            WHEN 'string' THEN (selection = node->'option')::integer
            WHEN 'array' THEN (selection ? (node->>'option'))::integer
            ELSE 0
        END;
    WHEN 'binary' THEN
        l := private.evaluate_sheet_expression(node->'left', answers, depth + 1);
        IF operator = '&&' AND l = 0 THEN RETURN 0; END IF;
        IF operator = '||' AND l <> 0 THEN RETURN 1; END IF;
        r := private.evaluate_sheet_expression(node->'right', answers, depth + 1);
        CASE operator
        WHEN '+' THEN value := l + r;
        WHEN '-' THEN value := l - r;
        WHEN '*' THEN value := l * r;
        WHEN '/' THEN
            IF r = 0 THEN RAISE EXCEPTION 'Division by zero' USING ERRCODE = '22023'; END IF;
            value := l / r;
        WHEN '<' THEN value := (l < r)::integer;
        WHEN '<=' THEN value := (l <= r)::integer;
        WHEN '>' THEN value := (l > r)::integer;
        WHEN '>=' THEN value := (l >= r)::integer;
        WHEN '==' THEN value := (l = r)::integer;
        WHEN '!=' THEN value := (l <> r)::integer;
        WHEN '&&', '||' THEN value := (r <> 0)::integer;
        ELSE RAISE EXCEPTION 'Invalid operator' USING ERRCODE = '22023';
        END CASE;
    WHEN 'call' THEN
        IF function_name = 'if' THEN
            l := private.evaluate_sheet_expression(node->'args'->0, answers, depth + 1);
            RETURN private.evaluate_sheet_expression(node->'args'->(CASE WHEN l <> 0 THEN 1 ELSE 2 END), answers, depth + 1);
        END IF;
        FOR arg IN SELECT jsonb_array_elements(node->'args') LOOP
            r := private.evaluate_sheet_expression(arg, answers, depth + 1);
            value := CASE WHEN value IS NULL THEN r WHEN function_name = 'min' THEN least(value, r) ELSE greatest(value, r) END;
        END LOOP;
        CASE function_name
        WHEN 'floor' THEN value := floor(value);
        WHEN 'ceil' THEN value := ceil(value);
        WHEN 'not' THEN value := (value = 0)::integer;
        ELSE NULL;
        END CASE;
    ELSE RAISE EXCEPTION 'Invalid expression' USING ERRCODE = '22023';
    END CASE;
    IF value IS NULL OR abs(value) > 9007199254740991 THEN
        RAISE EXCEPTION 'Expression overflow' USING ERRCODE = '22023';
    END IF;
    RETURN value;
END;
$$;

CREATE FUNCTION private.sheet_effect_values(p_effects JSONB, p_fields JSONB, p_active JSONB,
    OUT states JSONB, OUT totals JSONB)
RETURNS RECORD LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    entry JSONB;
    effect_key TEXT;
    modifier JSONB;
    active BOOLEAN;
    modifiers JSONB := '[]';
    active_modifiers JSONB := '[]';
BEGIN
    states := '{}';
    IF jsonb_typeof(p_effects) IS DISTINCT FROM 'array' OR jsonb_array_length(p_effects) > 20 THEN
        RAISE EXCEPTION 'Invalid sheet effects' USING ERRCODE = '22023';
    END IF;
    FOR entry IN SELECT value FROM jsonb_array_elements(p_effects) LOOP
        effect_key := entry->>'key';
        IF jsonb_typeof(entry) IS DISTINCT FROM 'object'
            OR jsonb_typeof(entry->'key') IS DISTINCT FROM 'string' OR effect_key !~ '^[a-z][a-z0-9_]{0,39}$'
            OR states ? effect_key
            OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string' OR length(btrim(entry->>'label')) NOT BETWEEN 1 AND 80
            OR (entry ? 'description' AND (jsonb_typeof(entry->'description') IS DISTINCT FROM 'string'
                OR length(btrim(entry->>'description')) > 500))
            OR entry - ARRAY['key','label','description','modifier'] <> '{}'::jsonb THEN
            RAISE EXCEPTION 'Invalid sheet effect' USING ERRCODE = '22023';
        END IF;
        active := p_active ? effect_key;
        states := states || jsonb_build_object(effect_key, active);
        IF entry ? 'modifier' THEN
            modifier := entry->'modifier';
            IF jsonb_typeof(modifier) IS DISTINCT FROM 'object' OR modifier - ARRAY['target_key','amount'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid effect modifier' USING ERRCODE = '22023';
            END IF;
            modifier := jsonb_build_array(modifier || jsonb_build_object('key', effect_key, 'label', entry->'label'));
            modifiers := modifiers || modifier;
            IF active THEN active_modifiers := active_modifiers || modifier; END IF;
        END IF;
    END LOOP;
    PERFORM private.sheet_modifier_values(modifiers, p_fields);
    SELECT validated.totals INTO totals FROM private.sheet_modifier_values(active_modifiers, p_fields) validated;
END;
$$;

CREATE OR REPLACE FUNCTION private.resolve_sheet_state(p_definition JSONB, p_answers JSONB, p_only_defaults BOOLEAN, p_current JSONB)
RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    fields JSONB;
    field JSONB;
    resource JSONB;
    resource_key TEXT;
    resource_states JSONB := '{}';
    progression JSONB := COALESCE(p_current->'@progression', '{"level":1,"total_xp":0}'::jsonb);
    evaluation_context JSONB;
    modifier_amounts JSONB := '{}';
    modifier_totals JSONB := '{}';
    conditions JSONB := '{}';
    temporary_totals JSONB;
    capacity INTEGER;
    field_key TEXT;
    pending JSONB := '{}';
    choices JSONB := '{}';
    numeric_keys TEXT[] := ARRAY[]::text[];
    resolved TEXT[] := ARRAY[]::text[];
    result JSONB := p_answers;
    refs TEXT[];
    depends_on_selection BOOLEAN;
    progress BOOLEAN;
BEGIN
    IF jsonb_typeof(p_answers) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Invalid answers' USING ERRCODE = '22023';
    END IF;
    SELECT COALESCE(jsonb_agg(component.value), '[]')
    INTO fields
    FROM jsonb_array_elements(p_definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step.value->'components') component;

    IF p_definition ? 'modifiers' THEN
        SELECT amounts, totals INTO modifier_amounts, modifier_totals
        FROM private.sheet_modifier_values(p_definition->'modifiers', fields);
    END IF;

    IF p_definition ? 'effects' THEN
        SELECT states, totals INTO conditions, temporary_totals
        FROM private.sheet_effect_values(p_definition->'effects', fields, COALESCE(p_current->'@effects', '{}'::jsonb));
        SELECT COALESCE(jsonb_object_agg(amounts.key, amounts.total), '{}'::jsonb) INTO modifier_totals
        FROM (
            SELECT key, sum(value::numeric) AS total
            FROM (
                SELECT * FROM jsonb_each(modifier_totals)
                UNION ALL
                SELECT * FROM jsonb_each(temporary_totals)
            ) entries GROUP BY key
        ) amounts;
    END IF;

    FOR field IN SELECT value FROM jsonb_array_elements(fields) LOOP
        field_key := field->>'key';
        IF field->>'type' = 'number' THEN
            numeric_keys := array_append(numeric_keys, field_key);
        ELSIF field->>'type' = 'single_select' THEN
            choices := choices || jsonb_build_object(field_key, (
                SELECT COALESCE(jsonb_agg(COALESCE(value->>'value', value->>'label')), '[]')
                FROM jsonb_array_elements(field->'options')
            ));
        END IF;
        IF field ? 'formula' THEN
            IF field->>'type' <> 'number' THEN
                RAISE EXCEPTION 'Formula requires numeric field' USING ERRCODE = '22023';
            END IF;
            result := result - field_key;
        ELSE
            resolved := array_append(resolved, field_key);
            IF NOT result ? field_key AND field ? 'default_value' THEN
                result := result || jsonb_build_object(field_key, field->'default_value');
            END IF;
        END IF;
    END LOOP;

    IF NOT p_only_defaults THEN
        result := private.prune_sheet_defaults(p_definition, result, p_answers);
    END IF;

    FOR resource IN SELECT value FROM jsonb_array_elements(p_definition->'resources') LOOP
        resource_key := '@resource:' || (resource->>'key');
        numeric_keys := array_append(numeric_keys, resource_key);
        refs := ARRAY[]::text[];
        depends_on_selection := false;
        IF resource ? 'maximum_formula' THEN
            SELECT numeric_refs, uses_selection INTO refs, depends_on_selection
            FROM private.sheet_expression_refs(resource->'maximum_formula', choices, modifier_amounts, conditions);
        END IF;
        pending := pending || jsonb_build_object(resource_key, jsonb_build_object(
            'formula', resource->'maximum_formula', 'refs', refs, 'uses_selection', depends_on_selection, 'resource', resource
        ));
    END LOOP;

    FOR field IN SELECT value FROM jsonb_array_elements(fields) WHERE value ? 'formula' LOOP
        SELECT numeric_refs, uses_selection INTO refs, depends_on_selection
        FROM private.sheet_expression_refs(field->'formula', choices, modifier_amounts, conditions);
        pending := pending || jsonb_build_object(field->>'key', jsonb_build_object(
            'formula', field->'formula', 'refs', refs, 'uses_selection', depends_on_selection
        ));
    END LOOP;

    IF EXISTS (
        SELECT 1 FROM jsonb_each(pending) entry
        WHERE NOT ARRAY(SELECT jsonb_array_elements_text(entry.value->'refs')) <@ numeric_keys
    ) THEN
        RAISE EXCEPTION 'Unknown numeric or resource reference' USING ERRCODE = '22023';
    END IF;

    WHILE pending <> '{}'::jsonb LOOP
        progress := false;
        FOR field_key, field IN SELECT key, value FROM jsonb_each(pending) LOOP
            refs := ARRAY(SELECT jsonb_array_elements_text(field->'refs'));
            IF NOT refs <@ resolved THEN CONTINUE; END IF;
            IF NOT p_only_defaults OR (NOT (field->>'uses_selection')::boolean AND result ?& refs) THEN
                evaluation_context := result || jsonb_build_object('@resources', resource_states, '@progression', progression,
                    '@modifiers', modifier_amounts, '@modifier_totals', modifier_totals, '@conditions', conditions);
                IF field ? 'resource' THEN
                    resource := field->'resource';
                    resource_key := resource->>'key';
                    capacity := private.sheet_resource_capacity(resource, evaluation_context);
                    resource_states := resource_states || jsonb_build_object(resource_key, jsonb_build_object(
                        'maximum', capacity, 'current', least(capacity, COALESCE((p_current->>resource_key)::integer, (resource->'initial')::integer))
                    ));
                ELSE
                    result := result || jsonb_build_object(field_key,
                        private.evaluate_sheet_expression(field->'formula', evaluation_context));
                END IF;
            END IF;
            resolved := array_append(resolved, field_key);
            pending := pending - field_key;
            progress := true;
        END LOOP;
        IF NOT progress THEN
            RAISE EXCEPTION 'Circular expression' USING ERRCODE = '22023';
        END IF;
    END LOOP;
    -- Check effective values even when no published formula refers to them.
    FOR field_key IN SELECT jsonb_object_keys(modifier_totals) LOOP
        IF jsonb_typeof(result->field_key) = 'number' THEN
            PERFORM private.evaluate_sheet_expression(
                jsonb_build_object('kind', 'modifier', 'reference', 'effective', 'key', field_key),
                result || jsonb_build_object('@modifier_totals', modifier_totals));
        END IF;
    END LOOP;
    RETURN jsonb_build_object('attributes', result, 'resources', resource_states);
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
    IF p_definition ? 'resources' AND NOT private.valid_sheet_resources(p_definition->'resources') THEN
        RETURN false;
    END IF;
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

CREATE OR REPLACE FUNCTION private.character_sheet_context(p_definition JSONB, p_character UUID, p_version UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
DECLARE
    context JSONB := private.character_resource_values(p_character);
    total_xp BIGINT;
    progression JSONB;
BEGIN
    IF jsonb_path_exists(p_definition, '$.**.kind ? (@ == "progression")') THEN
        SELECT COALESCE(sum(amount), 0) INTO total_xp
        FROM public.character_xp_ledger WHERE character_id = p_character;
        SELECT private.progression_values(rule, total_xp) INTO STRICT progression
        FROM private.progression_versions WHERE id = p_version;

        -- Reserved keys are never part of the character's answers or resource definitions.
        context := context || jsonb_build_object('@progression',
            jsonb_build_object('level', progression->'level', 'total_xp', total_xp));
    END IF;
    IF p_definition ? 'effects' THEN
        context := context || jsonb_build_object('@effects', (
            SELECT COALESCE(jsonb_object_agg(effect_key, true), '{}'::jsonb)
            FROM private.character_effect_states WHERE character_id = p_character AND active
        ));
    END IF;
    RETURN context;
END;
$$;

CREATE FUNCTION public.character_effect_state(
    p_system UUID, p_character UUID, p_key TEXT DEFAULT NULL,
    p_active BOOLEAN DEFAULT NULL, p_expected_revision BIGINT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    can_edit BOOLEAN;
    definition JSONB;
    revision BIGINT;
    active BOOLEAN;
    data JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NOT NULL THEN
        IF p_key !~ '^[a-z][a-z0-9_]{0,39}$' OR p_active IS NULL OR p_expected_revision IS NULL
            OR p_expected_revision NOT BETWEEN 0 AND 9007199254740991 THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    ELSIF p_active IS NOT NULL OR p_expected_revision IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    can_edit := private.has_system_role(p_system, ARRAY['owner']);
    IF p_key IS NOT NULL THEN
        IF NOT can_edit THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
        -- The same character lock also orders resource mutations and XP recalculations.
        PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system FOR NO KEY UPDATE;
    END IF;
    SELECT publication.definition INTO definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.status = 'active'
        AND (character.user_id = actor OR can_edit);
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    IF p_key IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(definition->'effects') WHERE value->>'key' = p_key) THEN
            RETURN jsonb_build_object('status', 'not_found');
        END IF;
        SELECT state.revision, state.active INTO revision, active FROM private.character_effect_states state
        WHERE character_id = p_character AND effect_key = p_key;
        revision := COALESCE(revision, 0);
        active := COALESCE(active, false);
        IF p_expected_revision <> revision THEN RETURN jsonb_build_object('status', 'conflict'); END IF;

        IF p_active <> active THEN
            IF revision = 9007199254740991 THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
            BEGIN
                INSERT INTO private.character_effect_states(character_id, effect_key, active, revision, changed_by)
                VALUES (p_character, p_key, p_active, revision + 1, actor)
                ON CONFLICT (character_id, effect_key) DO UPDATE
                SET active = EXCLUDED.active, revision = EXCLUDED.revision, changed_by = EXCLUDED.changed_by,
                    changed_at = EXCLUDED.changed_at;
                UPDATE public.characters SET attributes = attributes WHERE id = p_character;
            EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
                RETURN jsonb_build_object('status', 'formula_error');
            END;
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg(effect.value || jsonb_build_object(
        'active', COALESCE(state.active, false), 'revision', COALESCE(state.revision, 0)
    ) ORDER BY effect.position), '[]'::jsonb) INTO data
    FROM jsonb_array_elements(definition->'effects') WITH ORDINALITY effect(value, position)
    LEFT JOIN private.character_effect_states state
      ON state.character_id = p_character AND state.effect_key = effect.value->>'key';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('effects', data, 'can_edit', can_edit));
END;
$$;

REVOKE ALL ON FUNCTION private.sheet_expression_refs(JSONB, JSONB, JSONB, JSONB),
    private.sheet_effect_values(JSONB, JSONB, JSONB),
    public.character_effect_state(UUID, UUID, TEXT, BOOLEAN, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.character_effect_state(UUID, UUID, TEXT, BOOLEAN, BIGINT) TO authenticated;

COMMIT;
