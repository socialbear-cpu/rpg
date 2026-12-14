BEGIN;

CREATE OR REPLACE FUNCTION private.sheet_expression_refs(p_expression JSONB)
RETURNS TEXT[]
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    entry RECORD;
    node JSONB;
    total INTEGER := 0;
    source_length INTEGER := 0;
    refs TEXT[] := ARRAY[]::text[];
    function_name TEXT;
    argument_count INTEGER;
BEGIN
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
            refs := array_append(refs, node->>'key');
            source_length := source_length + length(node->>'key');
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
    RETURN refs;
END;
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

COMMIT;
