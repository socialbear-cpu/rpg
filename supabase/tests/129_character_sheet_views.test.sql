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
    legacy UUID;
    hero UUID;
    record JSONB;
    old_definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"history","label":"História","type":"long_text","position":0,"width":"full","required":true,"show_on_card":false},
        {"key":"map","label":"Mapa","type":"visual_composition","position":1,"width":"full","required":false,"show_on_card":false,"composition_key":"places"},
        {"key":"place","label":"Lugar","type":"single_select","position":2,"width":"full","required":true,"show_on_card":false,
          "presentation":"canvas","composition_key":"places","options":[{"value":"village","label":"Vila","x":5,"y":5,"width":15,"height":15,"rotation":0}]}
      ],"elements":[{"key":"legend","type":"text","composition_key":"places","text":"Mapa da vila","x":5,"y":30,"width":20,"height":10,"rotation":0}]}]
    }';
    definition JSONB;
    history_answers JSONB := '{"history":"Uma história","place":"village"}';
BEGIN
    definition := jsonb_set(jsonb_set(old_definition,
        '{steps,0,components,0,views}', '["creation","overview"]'), '{steps,0,components,1,views}', '["creation","session"]');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid sheet views were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,views}', '["creation","creation"]')), 'Duplicate view was allowed');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,views}', '["creation","unknown"]')), 'Unknown view was allowed');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,views}', '["session"]')), 'Required creation field was omitted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,1,views}', '["session"]')), 'Required canvas choice was left without its creation composition');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(jsonb_set(jsonb_set(definition,
        '{steps,0,components,0,views}', '["session"]'), '{steps,0,components,0,default_value}', '"Padrão"')),
        'Required field with a default was rejected outside creation');

    INSERT INTO auth.users(id,email)
    SELECT id, id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'views-' || system_id,'Presentations',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,old_definition);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    legacy := (public.create_sheet_character(system_id,'Legacy',history_answers)#>>'{character,id}')::uuid;
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save configured views');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Views should be compatible with all saved answers');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.get_current_character_sheet(system_id)->'definition' = definition,
        'Current form did not receive the new configuration');
    hero := (public.create_sheet_character(system_id,'Hero',history_answers)#>>'{character,id}')::uuid;
    record := public.get_character_sheet_record(system_id,hero);
    PERFORM pg_temp.verify(record->'definition' = definition AND record#>'{character,attributes}' = history_answers,
        'New character lost the configuration, composition, or answers');
    record := public.get_character_sheet_record(system_id,legacy);
    PERFORM pg_temp.verify(record->'definition' = old_definition AND record#>'{character,attributes}' = history_answers,
        'Legacy character moved to the new presentation or lost answers');
END;
$$;

ROLLBACK;
SELECT 'Versioned sheet views, creation safeguards and legacy publication passed' AS verification;
