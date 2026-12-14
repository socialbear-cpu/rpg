BEGIN;
DO $test$
DECLARE
    guarded JSONB := '{
        "kind":"call","name":"if","args":[
            {"kind":"binary","operator":"||",
             "left":{"kind":"binary","operator":"==","left":{"kind":"field","key":"input"},"right":{"kind":"number","value":0}},
             "right":{"kind":"binary","operator":">",
                      "left":{"kind":"binary","operator":"/","left":{"kind":"number","value":10},"right":{"kind":"field","key":"input"}},
                      "right":{"kind":"number","value":1}}},
            {"kind":"number","value":7},
            {"kind":"number","value":2}
        ]
    }';
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Main","position":0,"components":[
            {"key":"input","label":"Input","type":"number","width":"full","position":0,"required":false,"show_on_card":false},
            {"key":"total","label":"Total","type":"number","width":"full","position":1,"required":false,"show_on_card":false}
        ]}]
    }';
BEGIN
    definition := jsonb_set(definition, '{steps,0,components,1,formula}', guarded);
    IF NOT private.is_valid_character_sheet_definition(definition) THEN
        RAISE EXCEPTION 'Rejected a valid conditional formula';
    END IF;
    IF private.resolve_sheet_values(definition, '{"input":0,"total":999}') <> '{"input":0,"total":7}'
        OR private.resolve_sheet_values(definition, '{"input":20}') <> '{"input":20,"total":2}' THEN
        RAISE EXCEPTION 'Incorrect conditional results or failed short circuit';
    END IF;

    IF private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{steps,0,components,1,formula,args,2}', '{"kind":"field","key":"missing"}')
    ) OR private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{steps,0,components,1,formula}', guarded #- '{args,2}')
    ) THEN
        RAISE EXCEPTION 'Accepted a missing reference or invalid function arity';
    END IF;
END;
$test$;
ROLLBACK;
