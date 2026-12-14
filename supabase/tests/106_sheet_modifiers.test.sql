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
    newcomer UUID := gen_random_uuid();
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
            {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"binary","operator":"+",
                "left":{"kind":"modifier","reference":"effective","key":"strength"},
                "right":{"kind":"modifier","reference":"modifier","key":"training"}}}
        ]}],"modifiers":[
            {"key":"training","label":"Treino","target_key":"strength","amount":3},
            {"key":"strain","label":"Esforço","target_key":"strength","amount":-2}
        ],"resources":[
            {"key":"energy","label":"Energia","minimum":0,"initial":15,"maximum":20,"edit_mode":"player",
             "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}}
        ]}';
    revised_definition JSONB := definition #- '{modifiers,1}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid modifiers rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition #- '{modifiers,0}'),
        'Missing modifier reference accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,1,formula,left,key}', '"impact"')), 'Circular effective reference accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{modifiers,0,target_key}', '"unknown"')), 'Unknown numeric target accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{modifiers,0,amount}', '1.5')), 'Noninteger modifier accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{modifiers,1,key}', '"training"')), 'Duplicate modifier key accepted');

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid'), (player_id, player_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'sheet-mods-' || system_id, 'Sheet modifiers', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES (system_id, definition);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (hero, player_id, system_id, 'Hero', '{"strength":10,"impact":900}');
    PERFORM pg_temp.verify((SELECT attributes = '{"strength":10,"impact":14}' FROM public.characters WHERE id = hero),
        'Modifier changed the base or trusted a supplied calculated result');
    PERFORM pg_temp.verify((SELECT maximum = 11 AND current_value = 11 FROM private.character_resources WHERE character_id = hero),
        'Resource capacity did not use the effective numeric value');
    BEGIN
        UPDATE public.characters SET attributes = '{"strength":10,"@modifiers":{"training":100}}' WHERE id = hero;
        RAISE EXCEPTION 'Forged modifier context was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        UPDATE public.characters SET attributes = '{"strength":9007199254740991}' WHERE id = hero;
        RAISE EXCEPTION 'Effective value overflow was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;

    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft', system_id, NULL,
        jsonb_build_object('definition', revised_definition, 'expected_revision', 1))->>'status' = 'ok',
        'Owner could not save the modifier removal');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish', system_id, NULL,
        '{"expected_revision":2}')->>'status' = 'ok', 'Owner could not publish changed modifiers');
    RESET ROLE;

    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (newcomer, player_id, system_id, 'Newcomer', '{"strength":10}');
    UPDATE public.characters SET attributes = '{"strength":12}' WHERE id = hero;
    PERFORM pg_temp.verify((SELECT attributes = '{"strength":12,"impact":16}' FROM public.characters WHERE id = hero)
        AND (SELECT attributes = '{"strength":10,"impact":16}' FROM public.characters WHERE id = newcomer),
        'Changing modifiers did not respect the character publication');
    PERFORM pg_temp.verify((SELECT maximum = 13 AND current_value = 11 FROM private.character_resources WHERE character_id = hero)
        AND (SELECT maximum = 13 AND current_value = 13 FROM private.character_resources WHERE character_id = newcomer),
        'Versioned capacity was not updated or refilled unexpectedly');
END;
$$;

ROLLBACK;
