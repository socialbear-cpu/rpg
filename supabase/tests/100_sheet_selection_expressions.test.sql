BEGIN;
DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    saved JSONB;
    option_path TEXT[] := '{steps,0,components,2,formula,right,option}';
    definition JSONB := '{
        "version":1,
        "steps":[{"key":"main","label":"Main","position":0,"components":[
            {"key":"region","label":"Region","type":"single_select","presentation":"select","position":0,
             "width":"full","show_on_card":false,"required":false,"options":[{"label":"Coast"},{"label":"Hills"}]},
            {"key":"tools","label":"Tools","type":"single_select","presentation":"select","selection_mode":"multiple",
             "position":1,"width":"full","show_on_card":false,"required":false,"default_value":["map","boat"],
             "options":[{"label":"Map","value":"map"},{"label":"Boat","value":"boat",
              "condition":{"logic":"all","rules":[{"component_key":"region","operator":"equals","value":"Coast"}]}}]},
            {"key":"total","label":"Total","type":"number","position":2,"width":"full","show_on_card":false,
             "required":false,"formula":{"kind":"binary","operator":"+",
              "left":{"kind":"call","name":"if","args":[{"kind":"selection","key":"region","option":"Coast"},
                      {"kind":"number","value":10},{"kind":"number","value":0}]},
              "right":{"kind":"selection","key":"tools","option":"boat"}}}
        ]}]
    }';
BEGIN
    IF NOT private.is_valid_character_sheet_definition(definition) THEN
        RAISE EXCEPTION 'Valid selection formula rejected';
    END IF;
    IF private.is_valid_character_sheet_definition(jsonb_set(definition, option_path, '"unknown"'))
       OR private.is_valid_character_sheet_definition(
           jsonb_set(definition, '{steps,0,components,2,formula,right,key}', '"total"')) THEN
        RAISE EXCEPTION 'Invalid choice reference accepted for publication';
    END IF;

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'selection-' || system_id, 'Selection formula', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition)
    VALUES (system_id, definition)
    ON CONFLICT (game_system_id) DO UPDATE SET definition = EXCLUDED.definition;

    INSERT INTO public.characters(user_id, game_system_id, character_name, attributes)
    VALUES (owner_id, system_id, 'Coast', '{"region":"Coast","total":999}')
    RETURNING attributes INTO saved;
    IF saved <> '{"region":"Coast","tools":["map","boat"],"total":11}' THEN
        RAISE EXCEPTION 'Wrong result for selected values: %', saved;
    END IF;

    INSERT INTO public.characters(user_id, game_system_id, character_name, attributes)
    VALUES (owner_id, system_id, 'Hills', '{"region":"Hills"}')
    RETURNING attributes INTO saved;
    IF saved <> '{"region":"Hills","tools":["map"],"total":0}' THEN
        RAISE EXCEPTION 'Hidden default influenced a formula: %', saved;
    END IF;

    BEGIN
        INSERT INTO public.characters(user_id, game_system_id, character_name, attributes)
        VALUES (owner_id, system_id, 'Invalid', '{"region":"Hills","tools":["boat"]}');
        RAISE EXCEPTION 'Hidden explicit choice was stored';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        NULL;
    END;
END;
$$;
ROLLBACK;
