-- Permanent adjustments read base numbers after defaults, before derived fields.
-- Keep the existing fixed-amount validator for effects and equipment.
CREATE FUNCTION private.sheet_adjustment(formula jsonb, answers jsonb)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
    adjustment numeric := private.evaluate_sheet_expression(formula, answers);
BEGIN
    IF adjustment IS NULL OR abs(adjustment) > 1000000 THEN
        RAISE EXCEPTION 'Invalid adjustment' USING ERRCODE = '22023';
    END IF;
    RETURN adjustment;
END;
$$;
REVOKE ALL ON FUNCTION private.sheet_adjustment(jsonb,jsonb) FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
    resolver text := pg_get_functiondef('private.resolve_sheet_state(jsonb,jsonb,boolean,jsonb)'::regprocedure);
    executor text := pg_get_functiondef('private.execute_character_sheet_action(uuid,uuid,text,uuid)'::regprocedure);
    fixed_call text := $sql$private.sheet_modifier_values(p_definition->'modifiers', fields)$sql$;
    resources text := $sql$    FOR resource IN SELECT value FROM jsonb_array_elements(p_definition->'resources') LOOP$sql$;
    roll text := $sql$(modifier->'amount')::numeric AS amount$sql$;
    defaults_check text := 'AND result ?& refs';
BEGIN
    IF strpos(resolver, fixed_call) = 0 OR strpos(resolver, resources) = 0
        OR strpos(resolver, defaults_check) = 0 OR strpos(executor, roll) = 0 THEN
        RAISE EXCEPTION 'Unexpected sheet modifier functions';
    END IF;
    resolver := replace(resolver, fixed_call, $sql$private.sheet_modifier_values(
            (SELECT COALESCE(jsonb_agg(item - 'formula'), '[]'::jsonb)
             FROM jsonb_array_elements(p_definition->'modifiers') item), fields)$sql$);
    resolver := replace(resolver, 'modifier_amounts JSONB', 'missing_adjustments jsonb := ''[]''; modifier_amounts JSONB');
    resolver := replace(resolver, resources, $sql$
    FOR field IN SELECT value FROM jsonb_array_elements(p_definition->'modifiers') WHERE value ? 'formula' LOOP
        SELECT numeric_refs INTO refs FROM private.sheet_expression_refs(field->'formula', '{}', '{}', '{}');
        IF (field->>'amount')::numeric <> 0
            OR jsonb_path_exists(field->'formula', '$.**.kind ? (@ == "modifier" || @ == "progression")')
            OR EXISTS (SELECT 1 FROM unnest(refs) ref WHERE NOT EXISTS (
                SELECT 1 FROM jsonb_array_elements(fields) component
                WHERE component->>'key' = ref AND component->>'type' = 'number' AND NOT component ? 'formula'
            )) THEN
            RAISE EXCEPTION 'Adjustment requires base numbers' USING ERRCODE = '22023';
        END IF;
        field_key := field->>'target_key';
        IF p_only_defaults AND NOT result ?& refs THEN
            missing_adjustments := missing_adjustments || jsonb_build_array(
                jsonb_build_object('kind','modifier','reference','modifier','key',field->>'key'),
                jsonb_build_object('kind','modifier','reference','effective','key',field_key));
            CONTINUE;
        END IF;
        modifier_amounts := modifier_amounts || jsonb_build_object(field->>'key',
            private.sheet_adjustment(field->'formula', result));
        modifier_totals := modifier_totals || jsonb_build_object(field_key,
            (modifier_totals->>field_key)::numeric + (modifier_amounts->>(field->>'key'))::numeric);
    END LOOP;

$sql$ || resources);
    resolver := replace(resolver, defaults_check, defaults_check || $sql$
                AND NOT EXISTS (SELECT 1 FROM jsonb_path_query(field->'formula', '$.** ? (@.kind == "modifier")') node
                    WHERE missing_adjustments @> jsonb_build_array(node))$sql$);
    EXECUTE resolver;
    EXECUTE replace(executor, roll, $sql$CASE WHEN modifier ? 'formula'
                        THEN private.sheet_adjustment(modifier->'formula', answers)
                        ELSE (modifier->'amount')::numeric END AS amount$sql$);
END;
$migration$;
