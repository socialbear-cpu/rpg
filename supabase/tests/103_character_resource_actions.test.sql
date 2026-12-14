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
    outsider UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"level","label":"Nível","type":"number","position":0,"width":"full","show_on_card":false,"required":true}
        ]}],"resources":[
            {"key":"energy","label":"Energia","minimum":2,"initial":5,"maximum":10,"edit_mode":"player",
             "spend_amount":3,"recovery":{"mode":"fixed","amount":8}},
            {"key":"focus","label":"Foco","minimum":0,"initial":1,"maximum":10,"edit_mode":"player",
             "maximum_formula":{"kind":"field","key":"level"},"recovery":{"mode":"full"}},
            {"key":"resolve","label":"Determinação","minimum":0,"initial":5,"maximum":10,"edit_mode":"system_owner","spend_amount":1}
        ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid resource actions rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,spend_amount}', '9')), 'Impossible spend amount accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,recovery}', '{"mode":"fixed","amount":0}')), 'Invalid recovery amount accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{resources,0,recovery}', '{"mode":"full","amount":4}')), 'Unexpected full recovery parameter accepted');

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid'),
        (player_id, player_id || '@example.invalid'), (outsider, outsider || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'resource-actions-' || system_id, 'Resource actions', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES (system_id, definition);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (hero, player_id, system_id, 'Hero', '{"level":6}');

    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', player_id::text, true);
    SET LOCAL ROLE authenticated;
    result := public.character_resource_action(system_id, hero, 'energy', 'spend', 1);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '2'
        AND result#>>'{data,resources,0,revision}' = '2', 'Spend did not use the configured amount');
    result := public.character_resource_action(system_id, hero, 'energy', 'spend', 1);
    PERFORM pg_temp.verify(result->>'status' = 'conflict', 'Repeated spend was not blocked by the revision');
    result := public.character_resource_action(system_id, hero, 'energy', 'spend', 2);
    PERFORM pg_temp.verify(result->>'status' = 'insufficient', 'Spend crossed the configured minimum');
    result := public.character_resource_action(system_id, hero, 'energy', 'recover', 2);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '10'
        AND result#>>'{data,resources,0,revision}' = '3', 'Fixed recovery did not respect capacity');
    result := public.character_resource_action(system_id, hero, 'energy', 'recover', 3);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,revision}' = '3', 'Recovery at full capacity wrote a revision');
    result := public.character_resource_action(system_id, hero, 'focus', 'spend', 1);
    PERFORM pg_temp.verify(result->>'status' = 'invalid_input', 'Unconfigured spend was accepted');
    result := public.character_resource_action(system_id, hero, 'focus', 'recover', 1);
    PERFORM pg_temp.verify(result#>>'{data,resources,1,current}' = '6', 'Full recovery ignored calculated capacity');
    result := public.character_resource_action(system_id, hero, 'resolve', 'spend', 1);
    PERFORM pg_temp.verify(result->>'status' = 'forbidden', 'Player spent a restricted resource');
    PERFORM set_config('request.jwt.claim.sub', outsider::text, true);
    result := public.character_resource_action(system_id, hero, 'energy', 'spend', 3);
    PERFORM pg_temp.verify(result->>'status' = 'not_found', 'Outsider spent another character resource');
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    result := public.character_resource_action(system_id, hero, 'resolve', 'spend', 1);
    PERFORM pg_temp.verify(result#>>'{data,resources,2,current}' = '4', 'System owner could not spend restricted resource');
    RESET ROLE;

    PERFORM pg_temp.verify((SELECT count(*) = 4 FROM private.character_resource_history WHERE character_id = hero),
        'Rejected, repeated or no-op actions wrote history');
    PERFORM pg_temp.verify(EXISTS(SELECT 1 FROM private.character_resource_history WHERE character_id = hero
        AND resource_key = 'energy' AND operation = 'spend' AND previous_value = 5 AND current_value = 2),
        'Spend audit entry missing');
    PERFORM pg_temp.verify(EXISTS(SELECT 1 FROM private.character_resource_history WHERE character_id = hero
        AND resource_key = 'energy' AND operation = 'recover' AND previous_value = 2 AND current_value = 10),
        'Recovery audit entry missing');
END;
$$;
ROLLBACK;
