BEGIN;
DO $test$
DECLARE
    definition JSONB := '{
        "version": 1,
        "steps": [{
            "key": "main", "label": "Main", "position": 0,
            "components": [
                {"key":"input","label":"Input","type":"number","width":"full","position":0,"required":false,"show_on_card":false},
                {"key":"total","label":"Total","type":"number","width":"full","position":1,"required":false,"show_on_card":false,
                 "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":10},
                            "right":{"kind":"binary","operator":"-","left":{"kind":"field","key":"input"},"right":{"kind":"number","value":1}}}}
            ]
        }]
    }';
    formula_path TEXT[] := '{steps,0,components,1,formula}';
BEGIN
    IF NOT private.is_valid_character_sheet_definition(definition) THEN
        RAISE EXCEPTION 'Rejected a formula that depends on actual player input';
    END IF;
    IF private.resolve_sheet_values(definition, '{"input": 3, "total": 900}') <> '{"input": 3, "total": 5}' THEN
        RAISE EXCEPTION 'The server did not recalculate the derived attribute';
    END IF;
    BEGIN
        PERFORM private.resolve_sheet_values(definition, '{"input": 1}');
        RAISE EXCEPTION 'Accepted division by zero';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'Division by zero' THEN RAISE; END IF;
    END;
    IF private.is_valid_character_sheet_definition(jsonb_set(definition, formula_path, '{"kind":"field","key":"missing"}'))
       OR private.is_valid_character_sheet_definition(jsonb_set(definition, formula_path, '{"kind":"field","key":"total"}'))
       OR private.is_valid_character_sheet_definition(jsonb_set(definition, '{steps,0,components,0,default_value}', '1'))
    THEN
        RAISE EXCEPTION 'Published a missing reference, a circular formula or a failing default';
    END IF;
END;
$test$;
ROLLBACK;
