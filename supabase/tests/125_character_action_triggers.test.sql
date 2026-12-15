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
    overflow_hero UUID := gen_random_uuid();
    request_id UUID := gen_random_uuid();
    failed_request UUID := gen_random_uuid();
    original_result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":true,"show_on_card":false},
        {"type":"number","key":"impact","label":"Impacto","position":1,"width":"full","required":true,"show_on_card":false,
          "formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":2}],
      "actions":[{"key":"dash","label":"Investida","resource_key":"energy","uses_per_rest":2,
        "roll":{"faces":6,"quantity":1,"modifier":0,"difficulty":7}},{"key":"wait","label":"Aguardar"}],
      "effects":[{"key":"inspired","label":"Inspirado","duration_minutes":15,
        "activate_on":{"event":"action_used","action_key":"dash"},"modifier":{"target_key":"strength","amount":1}}]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid action trigger was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,action_key}', '"missing"')), 'Unknown action key was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition - 'actions'), 'Missing actions were accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,extra}', 'true')), 'Extra trigger property was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,action_key}', '1')), 'Non-string action key was accepted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'trigger-' || system_id,'Action triggers',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES
        (hero,player_id,system_id,'Hero','{"strength":10}'),
        (overflow_hero,player_id,system_id,'Overflow hero','{"strength":9007199254740991}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',request_id)->>'status' = 'not_found',
        'Another actor could run the action');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'wait',gen_random_uuid())->>'status' = 'ok',
        'Unrelated action failed');
    RESET ROLE;
    PERFORM pg_temp.verify(NOT EXISTS (
        SELECT FROM private.character_effect_states WHERE character_id = hero
    ), 'Unrelated action activated the condition');

    SET LOCAL ROLE authenticated;
    original_result := public.execute_character_sheet_action(system_id,hero,'dash',request_id);
    PERFORM pg_temp.verify(original_result#>>'{data,roll,outcome}' = 'failure',
        'A completed action with a failed roll did not execute');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT (attributes->>'impact')::numeric = 11 FROM public.characters WHERE id = hero),
        'The condition did not recalculate the published formula');
    PERFORM pg_temp.verify(EXISTS (
        SELECT FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'inspired'
          AND active AND revision = 1 AND expires_at = changed_at + interval '15 minutes'
    ), 'The action did not activate the timed condition');
    UPDATE private.character_effect_states SET active = false, expires_at = NULL WHERE character_id = hero;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',request_id) = original_result,
        'The completed request changed on replay');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'wait',request_id)->>'status' = 'conflict',
        'The same request ID could be used for a different action');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,overflow_hero,'dash',failed_request)->>'status' = 'formula_error',
        'An invalid calculated effect did not fail the action');
    RESET ROLE;

    PERFORM pg_temp.verify((SELECT NOT active AND revision = 1 FROM private.character_effect_states
        WHERE character_id = hero AND effect_key = 'inspired'), 'Retry reactivated a dismissed condition');
    PERFORM pg_temp.verify(NOT EXISTS (
        SELECT FROM private.character_effect_states WHERE character_id = overflow_hero
    ), 'A failed recalculation persisted a condition');
    PERFORM pg_temp.verify(NOT EXISTS (
        SELECT FROM private.character_action_uses WHERE character_id = overflow_hero
    ), 'A failed recalculation spent a use');
    PERFORM pg_temp.verify(NOT EXISTS (
        SELECT FROM private.character_sheet_action_executions WHERE character_id = overflow_hero
    ), 'A failed recalculation persisted an execution');
    PERFORM pg_temp.verify((SELECT current_value = 5 AND revision = 1 FROM private.character_resources
        WHERE character_id = overflow_hero AND resource_key = 'energy'), 'A failed recalculation mutated the resource balance');
END;
$$;

ROLLBACK;
SELECT 'Action trigger validation, activation, replay and rollback passed' AS verification;
