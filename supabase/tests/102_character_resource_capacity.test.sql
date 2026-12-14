BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN, message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
        "version":1,
        "steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"level","label":"Nível","type":"number","position":0,"width":"full","show_on_card":false,"required":false},
            {"key":"mode","label":"Postura","type":"single_select","presentation":"select","position":1,
             "width":"full","show_on_card":false,"required":false,"options":[{"label":"Guarda","value":"guard"}]}
        ]}],
        "resources":[
            {"key":"energy","label":"Energia","minimum":2,"initial":8,"maximum":10,"edit_mode":"player",
             "maximum_formula":{"kind":"call","name":"if","args":[
                {"kind":"selection","key":"mode","option":"guard"},
                {"kind":"binary","operator":"*","left":{"kind":"field","key":"level"},"right":{"kind":"number","value":2}},
                {"kind":"binary","operator":"/","left":{"kind":"field","key":"level"},"right":{"kind":"number","value":2}}
             ]}},
            {"key":"focus","label":"Foco","minimum":0,"initial":10,"maximum":10,"edit_mode":"player",
             "maximum_formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":12},"right":{"kind":"field","key":"level"}}}
        ]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid capacity formula rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,maximum_formula,args,0,option}', '"unknown"')), 'Unknown capacity choice accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,1,maximum_formula,right,key}', '"energy"')), 'Resource dependency accepted in a field formula');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,1,maximum_formula,right}', '{"kind":"number","value":0}')), 'Invalid constant capacity accepted');

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'capacity-' || system_id, 'Calculated capacity', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES (system_id, definition);
    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (hero, owner_id, system_id, 'Hero', '{"level":3,"mode":"guard"}');
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,maximum}' = '6'
        AND result#>>'{data,resources,0,current}' = '6'
        AND result#>>'{data,resources,1,current}' = '4', 'Initial values were not clamped');
    PERFORM pg_temp.verify(NOT (result#>'{data,resources,0}') ? 'maximum_formula', 'State included definition-only formula');

    UPDATE public.characters SET attributes = '{"level":2,"mode":"guard"}' WHERE id = hero;
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '4'
        AND result#>>'{data,resources,0,revision}' = '2', 'Capacity drop did not clamp current value or update revision');
    result := public.character_resource_state(system_id, hero, 'energy', 5, 2);
    PERFORM pg_temp.verify(result->>'status' = 'invalid_input', 'Write exceeded computed maximum');
    result := public.character_resource_state(system_id, hero, 'energy', 3, 1);
    PERFORM pg_temp.verify(result->>'status' = 'conflict', 'Capacity change did not invalidate the previous revision');
    result := public.character_resource_state(system_id, hero, 'energy', 5, 1);
    PERFORM pg_temp.verify(result->>'status' = 'conflict', 'A stale write should request a refresh even above the new maximum');

    UPDATE public.characters SET attributes = '{"level":7,"mode":"guard"}' WHERE id = hero;
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,maximum}' = '10'
        AND result#>>'{data,resources,0,current}' = '4', 'Raising capacity granted points or ignored the fixed ceiling');
    UPDATE public.characters SET attributes = '{"level":7}' WHERE id = hero;
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,maximum}' = '3'
        AND result#>>'{data,resources,0,current}' = '3', 'Selection-driven capacity was not rounded down');
    UPDATE public.characters SET attributes = '{"level":1}' WHERE id = hero;
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,maximum}' = '2'
        AND result#>>'{data,resources,0,current}' = '2', 'Calculated capacity fell below the configured minimum');

    BEGIN
        UPDATE public.characters SET attributes = '{"level":0}' WHERE id = hero;
        RAISE EXCEPTION 'Division by zero accepted';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        PERFORM pg_temp.verify((SELECT attributes->>'level' = '1' FROM public.characters WHERE id = hero),
            'Invalid formula partially saved the attribute update');
    END;
    PERFORM pg_temp.verify((SELECT count(*) = 4 FROM private.character_resource_history
        WHERE character_id = hero AND resource_key = 'energy'), 'Incorrect number of capacity changes');
    PERFORM pg_temp.verify(EXISTS(SELECT 1 FROM private.character_resource_history
        WHERE character_id = hero AND resource_key = 'energy' AND previous_maximum = 4 AND maximum = 10
            AND previous_value = 4 AND current_value = 4), 'Capacity increase without recovery was not audited');
END;
$$;
ROLLBACK;
