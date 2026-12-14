BEGIN;
DO $test$
DECLARE
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Main","position":0,"components":[
            {"key":"region","label":"Region","type":"single_select","width":"full","position":0,"required":true,"show_on_card":false,
             "options":[{"label":"Coast","value":"coast"},{"label":"Hills","value":"hills"}]},
            {"key":"tools","label":"Tools","type":"single_select","selection_mode":"multiple","width":"full","position":1,
             "required":true,"show_on_card":false,"default_value":["map","boat"],
             "options":[{"label":"Map","value":"map"},
                        {"label":"Boat","value":"boat","condition":{"logic":"all","rules":[{"component_key":"region","operator":"equals","value":"coast"}]}}]}
        ]}]
    }';
BEGIN
    IF private.resolve_sheet_values(definition, '{"region":"hills"}') <> '{"region":"hills","tools":["map"]}'
       OR private.resolve_sheet_values(definition, '{"region":"coast"}') <> '{"region":"coast","tools":["map","boat"]}' THEN
        RAISE EXCEPTION 'Previewed defaults differ from resolved defaults';
    END IF;

    -- The resolver leaves explicit answers to the existing validation trigger.
    IF private.resolve_sheet_values(definition, '{"region":"hills","tools":["map","boat"]}')
        <> '{"region":"hills","tools":["map","boat"]}' THEN
        RAISE EXCEPTION 'Choice normalization changed explicitly supplied answers';
    END IF;
END;
$test$;
ROLLBACK;
