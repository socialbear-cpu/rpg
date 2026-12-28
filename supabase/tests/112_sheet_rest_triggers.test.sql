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
    fragile_hero UUID := gen_random_uuid();
    first_request UUID := gen_random_uuid();
    second_request UUID := gen_random_uuid();
    rejected_request UUID := gen_random_uuid();
    deadline TIMESTAMPTZ;
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"rested"},
           {"kind":"binary","operator":"/","left":{"kind":"number","value":10},"right":{"kind":"field","key":"strength"}},
           {"kind":"number","value":0}]}}
      ]}],"effects":[
        {"key":"rested","label":"Descansado","duration_minutes":5,"activate_on":"rest"},
        {"key":"momentum","label":"Impulso","activate_on":"level_up"}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Published rest trigger rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on}', '{"event":"rest"}')), 'Malformed rest trigger accepted');
    PERFORM pg_temp.verify(NOT has_function_privilege('anon','public.rest_character(uuid,uuid,uuid)','EXECUTE'),
        'Anonymous rest permitted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'rest-effects-' || system_id,'Rest conditions',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player_id,system_id,'Hero','{"strength":2}'),
           (fragile_hero,player_id,system_id,'Fragile hero','{"strength":0}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.rest_character(system_id,hero,first_request)->>'status' = 'not_found',
        'The system owner rested another player character');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,0,active}' = 'false',
        'The rest condition started active');
    result := public.rest_character(system_id,hero,first_request);
    PERFORM pg_temp.verify(result#>'{data,applied}' = 'true'::jsonb
        AND (SELECT (public.get_character_sheet_record(game_system_id,id)#>'{character,attributes}')->'impact' = '5'::jsonb AND sheet_revision = 2 FROM public.characters WHERE id = hero),
        'Rest did not activate the condition and recalculate the sheet');
    result := public.character_effect_state(system_id,hero);
    deadline := (result#>>'{data,effects,0,expires_at}')::timestamptz;
    PERFORM pg_temp.verify(deadline > clock_timestamp() AND result#>>'{data,effects,1,active}' = 'false',
        'The rest affected another trigger or missed the deadline');

    PERFORM pg_temp.verify(public.rest_character(system_id,hero,second_request)#>'{data,applied}' = 'false'::jsonb,
        'Another rest reapplied the active condition');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result#>>'{data,effects,0,revision}' = '1'
        AND (result#>>'{data,effects,0,expires_at}')::timestamptz = deadline,
        'Another rest extended the deadline or changed the revision');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'rested',false,1)->>'status' = 'ok',
        'Could not remove an active rest condition');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.rest_character(system_id,hero,first_request)#>'{data,applied}' = 'true'::jsonb
        AND public.rest_character(system_id,hero,second_request)#>'{data,applied}' = 'false'::jsonb
        AND public.character_effect_state(system_id,hero)#>>'{data,effects,0,revision}' = '2',
        'Replaying a request reapplied the removed effect or changed the earlier response');
    PERFORM pg_temp.verify(public.rest_character(system_id,hero,gen_random_uuid())#>'{data,applied}' = 'true'::jsonb,
        'A new rest could not reapply a removed condition');

    PERFORM pg_temp.verify(public.rest_character(system_id,fragile_hero,rejected_request)->>'status' = 'formula_error',
        'Rest with an invalid formula was accepted');
    RESET ROLE;
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = fragile_hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_rest_requests WHERE character_id = fragile_hero)
        AND (SELECT sheet_revision = 1 AND attributes->'impact' = '0'::jsonb FROM public.characters WHERE id = fragile_hero),
        'Failed rest left a receipt, changed the sheet or activated the effect');
END;
$$;

ROLLBACK;
