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
    outsider_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    newcomer UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
            {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"modifier","reference":"effective","key":"strength"}},
            {"key":"condition","label":"Condição","type":"number","position":2,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"hazard"},
                {"kind":"binary","operator":"/","left":{"kind":"number","value":1},"right":
                    {"kind":"binary","operator":"-","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":10}}},
                {"kind":"condition","key":"fatigue"}]}}
        ]}],"modifiers":[{"key":"training","label":"Treino","target_key":"strength","amount":1}],
        "effects":[{"key":"fatigue","label":"Fadiga","description":"Diminui a força","modifier":{"target_key":"strength","amount":-3}},
            {"key":"hazard","label":"Perigo"},{"key":"inspired","label":"Inspirado"}],
        "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":12,"maximum":20,"edit_mode":"player",
            "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid conditions rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition #- '{effects,0}'),
        'Missing condition reference accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,modifier,target_key}', '"missing"')), 'Inactive effect with unknown target accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,1,key}', '"fatigue"')), 'Duplicate condition key accepted');
    PERFORM pg_temp.verify(NOT has_table_privilege('authenticated', 'private.character_effect_states', 'INSERT')
        AND NOT has_function_privilege('anon', 'public.character_effect_state(uuid,uuid,text,boolean,bigint)', 'EXECUTE'),
        'Direct effect write permissions exposed');

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid'),
        (player_id, player_id || '@example.invalid'), (outsider_id, outsider_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'sheet-effects-' || system_id, 'Manual sheet effects', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES (system_id, definition);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (hero, player_id, system_id, 'Hero', '{"strength":10,"impact":900}');
    PERFORM pg_temp.verify((SELECT attributes = '{"strength":10,"impact":11,"condition":0}' FROM public.characters WHERE id = hero),
        'Effect was active by default or client overrode a computed value');

    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', player_id::text, true);
    SET LOCAL ROLE authenticated;
    result := public.character_effect_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,can_edit}' = 'false' AND result#>>'{data,effects,0,revision}' = '0',
        'Character owner could not read initial conditions');
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero, 'fatigue', true, 0)->>'status' = 'forbidden',
        'Player changed an owner-controlled condition');
    PERFORM set_config('request.jwt.claim.sub', outsider_id::text, true);
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero)->>'status' IN ('forbidden','not_found'),
        'Outsider read another character condition');
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero, 'unknown', true, 0)->>'status' = 'not_found',
        'Unknown effect was applied');
    result := public.character_effect_state(system_id, hero, 'fatigue', true, 0);
    PERFORM pg_temp.verify(result#>>'{data,effects,0,active}' = 'true' AND result#>>'{data,effects,0,revision}' = '1',
        'Owner could not apply the condition');
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero, 'fatigue', true, 0)->>'status' = 'conflict',
        'Duplicate stale operation was accepted');
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero, 'fatigue', true, 1)#>>'{data,effects,0,revision}' = '1',
        'Unchanged effect created a new revision');
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero, 'hazard', true, 0)->>'status' = 'formula_error',
        'Invalid calculation left an effect applied');
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero, 'inspired', true, 0)#>>'{data,effects,2,active}' = 'true',
        'Condition without modifier could not be applied');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT attributes = '{"strength":10,"impact":8,"condition":1}' FROM public.characters WHERE id = hero),
        'Condition or effective formulas did not update, or base was altered');
    PERFORM pg_temp.verify((SELECT maximum = 8 AND current_value = 8 FROM private.character_resources WHERE character_id = hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'hazard'),
        'Capacity was not clamped or failed effect was written');

    SET LOCAL ROLE authenticated;
    result := public.character_effect_state(system_id, hero, 'fatigue', false, 1);
    PERFORM pg_temp.verify(result#>>'{data,effects,0,active}' = 'false' AND result#>>'{data,effects,0,revision}' = '2',
        'Condition removal failed');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT attributes = '{"strength":10,"impact":11,"condition":0}' FROM public.characters WHERE id = hero)
        AND (SELECT maximum = 11 AND current_value = 8 FROM private.character_resources WHERE character_id = hero),
        'Removing effect did not restore effective values or caused refill');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft', system_id, NULL,
        jsonb_build_object('definition', definition #- '{effects,2}', 'expected_revision', 1))->>'status' = 'ok',
        'Could not save a sheet revision without an unused condition');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish', system_id, NULL, '{"expected_revision":2}')->>'status' = 'ok',
        'Could not publish revised conditions');
    RESET ROLE;
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (newcomer, player_id, system_id, 'Newcomer', '{"strength":10}');
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id, hero)#>>'{data,effects,2,active}' = 'true'
        AND public.character_effect_state(system_id, newcomer, 'inspired', true, 0)->>'status' = 'not_found',
        'A revised definition changed conditions on a prior character');
    RESET ROLE;
END;
$$;

ROLLBACK;
