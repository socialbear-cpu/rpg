BEGIN;

CREATE FUNCTION private.valid_sheet_prerequisites(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    fields JSONB;
    catalogue JSONB;
    entry JSONB;
    rules JSONB;
    rule JSONB;
    field JSONB;
    minimum NUMERIC;
BEGIN
    FOREACH catalogue IN ARRAY ARRAY[p_definition->'actions', p_definition->'abilities'] LOOP
        IF catalogue IS NOT NULL AND jsonb_typeof(catalogue) <> 'array' THEN RETURN false; END IF;
    END LOOP;
    SELECT COALESCE(jsonb_agg(component), '[]'::jsonb) INTO fields
    FROM jsonb_array_elements(p_definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step->'components') component;
    FOR entry IN SELECT value FROM jsonb_array_elements(
        COALESCE(p_definition->'actions', '[]'::jsonb) || COALESCE(p_definition->'abilities', '[]'::jsonb)
    ) WHERE value ? 'prerequisites' LOOP
        rules := entry->'prerequisites';
        IF jsonb_typeof(rules) <> 'array' THEN RETURN false; END IF;
        IF jsonb_array_length(rules) NOT BETWEEN 1 AND 10 OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(rules) item
            GROUP BY item->>'kind', item->>'field_key' HAVING count(*) > 1
        ) THEN RETURN false; END IF;
        FOR rule IN SELECT value FROM jsonb_array_elements(rules) LOOP
            IF jsonb_typeof(rule) <> 'object' OR jsonb_typeof(rule->'kind') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
            CASE rule->>'kind'
                WHEN 'level' THEN
                    IF rule - ARRAY['kind','minimum'] <> '{}'::jsonb
                        OR jsonb_typeof(rule->'minimum') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
                    minimum := (rule->>'minimum')::numeric;
                    IF minimum NOT BETWEEN 1 AND 1000000 OR minimum <> trunc(minimum) THEN RETURN false; END IF;
                WHEN 'attribute', 'choice' THEN
                    IF jsonb_typeof(rule->'field_key') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
                    SELECT target INTO field FROM jsonb_array_elements(fields) target WHERE target->>'key' = rule->>'field_key';
                    IF NOT FOUND OR field#>>'{access,read}' = 'master' THEN RETURN false; END IF;
                    IF rule->>'kind' = 'attribute' THEN
                        IF rule - ARRAY['kind','field_key','minimum'] <> '{}'::jsonb
                            OR field->>'type' IS DISTINCT FROM 'number' OR field ? 'formula'
                            OR jsonb_typeof(rule->'minimum') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
                        IF (rule->>'minimum')::numeric NOT BETWEEN -1000000 AND 1000000 THEN RETURN false; END IF;
                    ELSE
                        IF rule - ARRAY['kind','field_key','value'] <> '{}'::jsonb
                            OR field->>'type' IS DISTINCT FROM 'single_select'
                            OR jsonb_typeof(field->'options') IS DISTINCT FROM 'array'
                            OR jsonb_typeof(rule->'value') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
                        IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(field->'options') option
                            WHERE COALESCE(option->>'value',option->>'label') = rule->>'value') THEN RETURN false; END IF;
                    END IF;
                ELSE RETURN false;
            END CASE;
        END LOOP;
    END LOOP;
    RETURN true;
END;
$$;

CREATE FUNCTION private.sheet_prerequisite_level(p_character UUID, p_definition JSONB)
RETURNS BIGINT LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT CASE WHEN p_definition @? '$.actions[*].prerequisites[*] ? (@.kind == "level")'
        OR p_definition @? '$.abilities[*].prerequisites[*] ? (@.kind == "level")'
        THEN (
            SELECT (private.progression_values(version.rule, COALESCE((
                SELECT sum(entry.amount) FROM public.character_xp_ledger entry WHERE entry.character_id = c.id
            ), 0)::bigint)->>'level')::bigint
            FROM public.characters c JOIN private.progression_versions version ON version.id = c.progression_version_id
            WHERE c.id = p_character
        ) END;
$$;

CREATE FUNCTION private.sheet_prerequisites_met(p_rules JSONB, p_attributes JSONB, p_level BIGINT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
    SELECT NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_rules) rule
        WHERE (CASE rule->>'kind'
            WHEN 'level' THEN p_level >= (rule->>'minimum')::numeric
            WHEN 'attribute' THEN CASE WHEN jsonb_typeof(p_attributes->(rule->>'field_key')) = 'number'
                THEN (p_attributes->>(rule->>'field_key'))::numeric >= (rule->>'minimum')::numeric ELSE false END
            WHEN 'choice' THEN (p_attributes->(rule->>'field_key')) = rule->'value'
                OR (jsonb_typeof(p_attributes->(rule->>'field_key')) = 'array' AND (p_attributes->(rule->>'field_key')) ? (rule->>'value'))
            ELSE false END) IS DISTINCT FROM true
    );
$$;

CREATE FUNCTION private.sheet_action_prerequisites_met(
    p_character UUID, p_publication UUID, p_abilities JSONB, p_action JSONB, p_attributes JSONB, p_level BIGINT
)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = ''
AS $$
    WITH linked AS (
        SELECT ability FROM jsonb_array_elements(p_abilities) ability WHERE ability->'action_keys' ? (p_action->>'key')
    )
    SELECT private.sheet_prerequisites_met(p_action->'prerequisites', p_attributes, p_level) AND (
        NOT EXISTS (SELECT 1 FROM linked) OR EXISTS (
            SELECT 1 FROM linked
            WHERE private.character_ability_is_active(p_character, p_publication, ability->>'key')
                AND private.sheet_prerequisites_met(ability->'prerequisites', p_attributes, p_level)
        )
    );
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    ability_validator TEXT := pg_get_functiondef('private.valid_sheet_abilities(jsonb)'::regprocedure);
    action_validator TEXT := pg_get_functiondef('private.valid_sheet_actions(jsonb,jsonb,jsonb,jsonb)'::regprocedure);
    executor TEXT := pg_get_functiondef('public.execute_character_sheet_action(uuid,uuid,text,uuid,uuid,uuid)'::regprocedure);
    reader TEXT := pg_get_functiondef('public.character_sheet_abilities(uuid,uuid,text,boolean)'::regprocedure);
    validation_marker CONSTANT TEXT := 'IF NOT private.valid_sheet_abilities(p_definition)';
    ability_keys CONSTANT TEXT := $$ARRAY['key','label','description','action_keys','grant_on_creation']$$;
    action_keys CONSTANT TEXT := $$ARRAY['requires_target', 'field_change']$$;
    executor_source CONSTANT TEXT := 'SELECT p.definition INTO definition';
    reader_source CONSTANT TEXT := 'SELECT p.id, p.definition INTO publication, definition';
    executor_declarations CONSTANT TEXT := 'configured_action JSONB;';
    reader_declarations CONSTANT TEXT := 'available JSONB;';
    execution_marker CONSTANT TEXT := $$IF configured_action->'requires_target' = 'true'::jsonb THEN$$;
    reader_marker CONSTANT TEXT := $$WHERE private.character_ability_allows_action(p_character, publication, definition->'abilities', action->>'key');$$;
    reader_aggregate CONSTANT TEXT := $$    SELECT COALESCE(jsonb_agg(jsonb_build_object('key', ability->>'key',$$;
    ability_marker CONSTANT TEXT := $$'manual', master AND EXISTS ($$;
BEGIN
    IF strpos(validator, validation_marker) = 0 OR strpos(ability_validator, ability_keys) = 0 OR strpos(action_validator, action_keys) = 0
        OR strpos(executor, executor_source) = 0 OR strpos(executor, executor_declarations) = 0 OR strpos(executor, execution_marker) = 0
        OR strpos(reader, reader_source) = 0 OR strpos(reader, reader_declarations) = 0
        OR strpos(reader, reader_marker) = 0 OR strpos(reader, reader_aggregate) = 0 OR strpos(reader, ability_marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet prerequisites extension point';
    END IF;
    EXECUTE replace(validator, validation_marker,
        'IF NOT private.valid_sheet_prerequisites(p_definition) THEN RETURN false; END IF; ' || validation_marker);
    EXECUTE replace(ability_validator, ability_keys, $$ARRAY['key','label','description','action_keys','grant_on_creation','prerequisites']$$);
    EXECUTE replace(action_validator, action_keys, $$ARRAY['requires_target', 'field_change', 'prerequisites']$$);
    executor := replace(executor, executor_declarations, executor_declarations || ' attributes JSONB; publication UUID;');
    executor := replace(executor, executor_source, 'SELECT p.definition, c.attributes, p.id INTO definition, attributes, publication');
    EXECUTE replace(executor, execution_marker, $extension$
        IF NOT private.sheet_action_prerequisites_met(p_character, publication, definition->'abilities',
            configured_action, attributes, private.sheet_prerequisite_level(p_character, definition))
            THEN RETURN jsonb_build_object('status', 'prerequisite_unmet'); END IF;
        $extension$ || execution_marker);
    reader := replace(reader, reader_declarations, reader_declarations || ' attributes JSONB; current_level BIGINT;');
    reader := replace(reader, reader_source, 'SELECT p.id, p.definition, c.attributes INTO publication, definition, attributes');
    reader := replace(reader, reader_aggregate,
        '    current_level := private.sheet_prerequisite_level(p_character, definition);' || chr(10)
        || reader_aggregate);
    reader := replace(reader, ability_marker, $extension$
        'eligible', private.sheet_prerequisites_met(ability->'prerequisites', attributes, current_level),
        $extension$ || ability_marker);
    EXECUTE replace(reader, reader_marker, $extension$
        WHERE private.sheet_action_prerequisites_met(p_character, publication, definition->'abilities', action, attributes, current_level);
        $extension$);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_sheet_prerequisites(JSONB), private.sheet_prerequisite_level(UUID,JSONB),
    private.sheet_prerequisites_met(JSONB,JSONB,BIGINT),
    private.sheet_action_prerequisites_met(UUID,UUID,JSONB,JSONB,JSONB,BIGINT) FROM PUBLIC, anon, authenticated;

COMMIT;
