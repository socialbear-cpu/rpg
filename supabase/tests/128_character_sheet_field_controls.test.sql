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
    legacy UUID := gen_random_uuid();
    hero UUID;
    revision BIGINT;
    result JSONB;
    empty_definition JSONB := '{"version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}]}';
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"pledge","label":"Voto","type":"single_select","position":0,"width":"full","required":false,"show_on_card":false,
          "presentation":"select","options":[{"value":"off","label":"Não"},{"value":"on","label":"Sim"}],
          "control":{"kind":"checkbox"},"default_value":"off"},
        {"key":"clues","label":"Pistas","type":"long_text","position":1,"width":"full","required":false,"show_on_card":false,
          "access":{"read":"player","write":"player"},"control":{"kind":"repeater"}},
        {"key":"favorite","label":"Favorita","type":"single_select","position":2,"width":"full","required":false,"show_on_card":false,
          "presentation":"select","options":[{"value":"inspect","label":"Inspecionar"}],"control":{"kind":"reference","source":"actions"}},
        {"key":"learned","label":"Aprendidas","type":"single_select","position":3,"width":"full","required":false,"show_on_card":false,
          "presentation":"select","selection_mode":"multiple","options":[{"value":"inspect","label":"Inspecionar"}],
          "control":{"kind":"collection","source":"actions"}}
      ]}],"actions":[{"key":"inspect","label":"Inspecionar"}]
    }';
    changes JSONB := '{"pledge":"on","clues":"Mapa\nCarta","favorite":"inspect","learned":["inspect"]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid controls were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,options,1,value}', '"yes"')), 'A checkbox accepted an invalid value');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,2,control,source}', '"resources"')), 'A reference accepted a key outside its source');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,3,selection_mode}', '"single"')), 'A collection accepted single selection');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,1,default_value}', to_jsonb(repeat('x',121)))), 'An invalid repeater default was accepted');
    PERFORM pg_temp.verify(private.valid_sheet_repeater(to_jsonb(repeat('é',120))) AND
        NOT private.valid_sheet_repeater(to_jsonb(repeat(E'a\n',20) || 'a')), 'Repeater length bounds were not enforced');

    INSERT INTO auth.users(id,email)
    SELECT id, id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'controls-' || system_id,'Controls',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,empty_definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (legacy,player_id,system_id,'Legacy','{}');
    UPDATE public.characters SET status='archived' WHERE id=legacy;

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save control draft');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Optional controls could not be published over a legacy definition');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    BEGIN
        PERFORM public.create_sheet_character(system_id,'Invalid',jsonb_set(changes,
            '{clues}',to_jsonb(E'Mapa\n\nCarta'::text)));
        RAISE EXCEPTION 'Creation accepted an empty repeater item';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    result := public.create_sheet_character(system_id,'Hero',changes)->'character';
    hero := (result->>'id')::uuid;
    revision := (result->>'sheet_revision')::bigint;
    PERFORM pg_temp.verify(result->'attributes' = changes, 'Controls lost answers during creation');
    result := public.set_character_sheet_field(system_id,hero,'clues',to_jsonb(repeat('x',121)),revision);
    PERFORM pg_temp.verify(result->>'status' = 'formula_error', 'A field edit accepted an oversized repeater item');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system_id,hero)#>'{character,attributes}' = changes,
        'Controls lost saved answers');
    PERFORM pg_temp.verify(public.get_character_sheet_version(system_id,legacy)->'definition' = empty_definition,
        'A new control changed the definition of a legacy character');

    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    result := public.manage_character_sheet('impact',system_id,NULL,
        jsonb_build_object('definition',definition #- '{steps,0,components,1,control}'));
    PERFORM pg_temp.verify(result#>>'{data,compatible}' = 'false' AND result#>'{data,issues}' @>
        '[{"key":"clues","reason":"used_control_changed"}]'::jsonb, 'Impact did not identify a used control change');
END;
$$;

SELECT 'Sheet controls validation, persistence and impact passed' AS verification;
ROLLBACK;
