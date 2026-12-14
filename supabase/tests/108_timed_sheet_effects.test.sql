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
    deadline TIMESTAMPTZ;
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
            {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"call","name":"if","args":[
                {"kind":"binary","operator":"&&","left":{"kind":"condition","key":"blocker"},
                 "right":{"kind":"call","name":"not","args":[{"kind":"condition","key":"fatigue"}]}},
                {"kind":"binary","operator":"/","left":{"kind":"number","value":1},"right":
                    {"kind":"binary","operator":"-","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":10}}},
                {"kind":"modifier","reference":"effective","key":"strength"}]}}
        ]}],"effects":[{"key":"fatigue","label":"Fadiga","duration_minutes":5,"modifier":{"target_key":"strength","amount":-3}},
            {"key":"blocker","label":"Bloqueio"}],
        "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":15,"maximum":20,"edit_mode":"player",
            "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid timed condition rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition, '{effects,0,duration_minutes}', '0'))
        AND NOT private.is_valid_character_sheet_definition(jsonb_set(definition, '{effects,0,duration_minutes}', '1.5'))
        AND NOT private.is_valid_character_sheet_definition(jsonb_set(definition, '{effects,0,duration_minutes}', '1441')),
        'Invalid duration accepted');
    PERFORM pg_temp.verify(NOT has_function_privilege('anon', 'public.refresh_my_character_effects(uuid)', 'EXECUTE'),
        'Anonymous expiry reconciliation allowed');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'timed-effects-' || system_id,'Timed effects',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player_id,system_id,'Hero','{"strength":10}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    result := public.character_effect_state(system_id,hero,'fatigue',true,0);
    deadline := (result#>>'{data,effects,0,expires_at}')::timestamptz;
    PERFORM pg_temp.verify(result#>>'{data,effects,0,active}' = 'true'
      AND deadline BETWEEN clock_timestamp() + interval '4 minutes' AND clock_timestamp() + interval '5 minutes'
      AND (result#>>'{data,refresh_after_ms}')::integer BETWEEN 240000 AND 300000,
        'Timed effect has an incorrect deadline or refresh delay');
    result := public.character_effect_state(system_id,hero,'fatigue',true,1);
    PERFORM pg_temp.verify((result#>>'{data,effects,0,expires_at}')::timestamptz = deadline
        AND result#>>'{data,effects,0,revision}' = '1', 'No-op reapplied the effect or extended its duration');
    RESET ROLE;

    UPDATE private.character_effect_states SET expires_at = clock_timestamp() - interval '1 second'
    WHERE character_id = hero AND effect_key = 'fatigue';
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'fatigue',false,1)->>'status' = 'conflict',
        'Expiry did not invalidate a stale operation');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT attributes = '{"strength":10,"impact":10}' FROM public.characters WHERE id = hero)
      AND (SELECT maximum = 10 AND current_value = 7 FROM private.character_resources WHERE character_id = hero)
      AND (SELECT NOT active AND expires_at IS NULL AND revision = 2 AND changed_by IS NULL
          FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'fatigue'),
        'Automatic expiration did not restore the sheet or refilled the resource');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'fatigue',true,2)->>'status' = 'ok',
        'Expired effect could not be applied again');
    result := public.character_effect_state(system_id,hero,'blocker',true,0);
    PERFORM pg_temp.verify(result#>'{data,effects,1,expires_at}' = 'null'::jsonb, 'Manual condition was given a timer');
    RESET ROLE;
    UPDATE private.character_effect_states SET expires_at = clock_timestamp() - interval '1 second'
    WHERE character_id = hero AND effect_key = 'fatigue';
    SET LOCAL ROLE authenticated;
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result#>>'{data,expiry_blocked}' = 'true'
        AND result#>>'{data,effects,0,revision}' = '3' AND result#>'{data,refresh_after_ms}' = 'null'::jsonb,
        'Invalid expiration did not preserve consistent state');
    PERFORM pg_temp.verify(public.character_resource_state(system_id,hero,'energy',6,4)->>'status' = 'formula_error',
        'Resource mutation proceeded with invalid expired state');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'blocker',false,1)#>>'{data,effects,0,active}' = 'false',
        'Removing a blocking condition did not let the timed effect expire');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'fatigue',true,4)->>'status' = 'ok',
        'Timed condition could not be reactivated');
    RESET ROLE;
    UPDATE private.character_effect_states SET expires_at = clock_timestamp() - interval '1 second'
    WHERE character_id = hero AND effect_key = 'fatigue';
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM public.refresh_my_character_effects(system_id);
    PERFORM pg_temp.verify((SELECT attributes->>'impact' FROM public.characters WHERE id = hero) = '10',
        'Character list refresh did not materialize the expiration for the player');
    RESET ROLE;
END;
$$;

ROLLBACK;
