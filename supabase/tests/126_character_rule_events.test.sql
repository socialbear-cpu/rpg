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
    other_system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    overflow_hero UUID := gen_random_uuid();
    start_id UUID := gen_random_uuid();
    end_id UUID := gen_random_uuid();
    failure_id UUID := gen_random_uuid();
    start_result JSONB;
    end_result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":true,"show_on_card":false},
        {"type":"number","key":"impact","label":"Impacto","position":1,"width":"full","required":true,"show_on_card":false,
          "formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}],
      "rule_events":[{"key":"start_scene","label":"Iniciar cena"},{"key":"end_scene","label":"Encerrar cena"}],
      "effects":[
        {"key":"inspired","label":"Inspirado","activate_on":{"event":"custom_event","event_key":"start_scene"},
          "expires_on_event":"end_scene","modifier":{"target_key":"strength","amount":1}},
        {"key":"focused","label":"Foco","activate_on":{"event":"custom_event","event_key":"end_scene"},
          "modifier":{"target_key":"strength","amount":2}}]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid custom event rules were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition - 'rule_events'), 'Undeclared events were accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{rule_events,1,key}', '"start_scene"')), 'Duplicate event key was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,expires_on_event}', '"start_scene"')), 'The same event could activate and expire one condition');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,duration_minutes}', '2')), 'Two durations were accepted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
        (system_id,'events-' || system_id,'Rule events',owner_id),
        (other_system_id,'events-' || other_system_id,'Other system',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES
        (hero,player_id,system_id,'Hero','{"strength":10}'),
        (overflow_hero,player_id,system_id,'Overflow hero','{"strength":9007199254740990}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.emit_character_rule_event(system_id,hero,'start_scene',start_id)->>'status' = 'forbidden',
        'A player could emit an event');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.emit_character_rule_event(other_system_id,hero,'start_scene',start_id)->>'status' = 'not_found',
        'An event crossed system boundaries');
    PERFORM pg_temp.verify(public.emit_character_rule_event(system_id,hero,'unknown',start_id)->>'status' = 'not_found',
        'An event outside the publication could be emitted');
    start_result := public.emit_character_rule_event(system_id,hero,'start_scene',start_id);
    PERFORM pg_temp.verify(start_result->'data' = '{"event_key":"start_scene","activated":true,"expired":0}',
        'The condition did not activate');
    end_result := public.emit_character_rule_event(system_id,hero,'end_scene',end_id);
    PERFORM pg_temp.verify(end_result->'data' = '{"event_key":"end_scene","activated":true,"expired":1}',
        'The event did not expire and activate its configured conditions');
    PERFORM pg_temp.verify(public.emit_character_rule_event(system_id,hero,'start_scene',start_id) = start_result,
        'An old request changed after its condition expired');
    PERFORM pg_temp.verify(public.emit_character_rule_event(system_id,hero,'end_scene',start_id)->>'status' = 'conflict',
        'One request ID registered a different event');
    PERFORM pg_temp.verify(public.emit_character_rule_event(system_id,overflow_hero,'start_scene',gen_random_uuid())->>'status' = 'ok',
        'The condition could not reach the maximum supported value');
    PERFORM pg_temp.verify(public.emit_character_rule_event(system_id,overflow_hero,'end_scene',failure_id)->>'status' = 'formula_error',
        'The action did not reject an invalid final value');
    PERFORM pg_temp.verify(NOT has_table_privilege('authenticated','private.character_rule_events','INSERT'),
        'An authenticated caller can bypass the event RPC');
    RESET ROLE;

    PERFORM pg_temp.verify((SELECT (attributes->>'impact')::numeric = 12 FROM public.characters WHERE id = hero),
        'The final character values did not reflect both changes');
    PERFORM pg_temp.verify((SELECT NOT active AND revision = 2 FROM private.character_effect_states
        WHERE character_id = hero AND effect_key = 'inspired'), 'The replay reactivated the expired condition');
    PERFORM pg_temp.verify((SELECT count(*) = 2 FROM private.character_rule_events WHERE character_id = hero),
        'The replay created a duplicate event');
    PERFORM pg_temp.verify((SELECT active AND revision = 1 FROM private.character_effect_states
        WHERE character_id = overflow_hero AND effect_key = 'inspired'), 'Recalculation failure persisted an expiry');
    PERFORM pg_temp.verify(NOT EXISTS (
        SELECT FROM private.character_effect_states WHERE character_id = overflow_hero AND effect_key = 'focused'
    ), 'Recalculation failure persisted a new effect');
    PERFORM pg_temp.verify(NOT EXISTS (
        SELECT FROM private.character_rule_events WHERE character_id = overflow_hero AND request_id = failure_id
    ), 'Recalculation failure persisted the event');
END;
$$;

ROLLBACK;
SELECT 'Custom rule event activation, expiry, replay and rollback passed' AS verification;
