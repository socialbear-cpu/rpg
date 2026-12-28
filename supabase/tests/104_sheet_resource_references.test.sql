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
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"limit","label":"Limite","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
            {"key":"total","label":"Total","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"binary","operator":"+",
                "left":{"kind":"resource","reference":"resource_current","key":"focus"},
                "right":{"kind":"resource","reference":"resource_max","key":"energy"}}},
            {"key":"ratio","label":"Razão","type":"number","position":2,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":10},
                "right":{"kind":"resource","reference":"resource_current","key":"energy"}}}
        ]}],"resources":[
            {"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player",
             "maximum_formula":{"kind":"field","key":"limit"},"spend_amount":2,"recovery":{"mode":"full"}},
            {"key":"focus","label":"Foco","minimum":0,"initial":8,"maximum":10,"edit_mode":"player",
             "maximum_formula":{"kind":"resource","reference":"resource_current","key":"energy"}}
        ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid resource formulas rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,1,formula,left,key}', '"missing"')), 'Unknown resource accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,1,formula,left,reference}', '"invalid"')), 'Unknown reference kind accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,maximum_formula,key}', '"total"')), 'Cycle across a field and resources accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,1,maximum_formula,key}', '"focus"')), 'Resource self-reference accepted');

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid'),
        (player_id, player_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'sheet-resource-refs-' || system_id, 'Sheet resource references', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES (system_id, definition);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (hero, player_id, system_id, 'Hero', '{"limit":4,"total":900}');
    PERFORM pg_temp.verify((SELECT attributes->>'total' FROM public.characters WHERE id = hero) = '8',
        'Creation did not clamp reference values or allowed an overridden attribute');

    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', player_id::text, true);
    SET LOCAL ROLE authenticated;
    result := public.character_resource_action(system_id, hero, 'energy', 'spend', 1);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '2'
        AND result#>>'{data,resources,1,current}' = '2' AND result#>>'{data,resources,1,maximum}' = '2',
        'Spending did not reduce the dependent capacity and current value');
    PERFORM pg_temp.verify((SELECT (public.get_character_sheet_record(game_system_id,id)#>'{character,attributes}')->>'total' FROM public.characters WHERE id = hero) = '6',
        'Spending did not recalculate the saved attribute');
    result := public.character_resource_action(system_id, hero, 'energy', 'spend', 2);
    PERFORM pg_temp.verify(result->>'status' = 'formula_error', 'Division by zero was accepted');
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '2'
        AND result#>>'{data,resources,0,revision}' = '2', 'Failed spending mutated the resource');
    result := public.character_resource_action(system_id, hero, 'energy', 'recover', 2);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '4'
        AND result#>>'{data,resources,1,current}' = '2' AND result#>>'{data,resources,1,maximum}' = '4',
        'Recovery refilled a dependent resource or left capacity stale');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*) FROM private.character_resource_history
        WHERE character_id = hero AND resource_key = 'energy') = 2, 'Failed spending left a history entry');
    UPDATE public.characters SET attributes = '{"limit":1}' WHERE id = hero;
    PERFORM pg_temp.verify((SELECT attributes->>'total' FROM public.characters WHERE id = hero) = '2',
        'Editing answers did not recalculate from the new capacity and clamped values');
END;
$$;

ROLLBACK;
