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
    moderator_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    other_system UUID := gen_random_uuid();
    legacy UUID := gen_random_uuid();
    hero UUID;
    mission UUID;
    action_request UUID := gen_random_uuid();
    result JSONB;
    revision BIGINT;
    hidden_number JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"name_tag","label":"Título","type":"short_text","position":0,"width":"full","show_on_card":false,"required":false,
          "default_value":"reservado","access":{"read":"master","write":"master"}},
        {"key":"creation","label":"Origem","type":"short_text","position":1,"width":"full","show_on_card":false,"required":true,
          "default_value":"Vila","access":{"read":"player","write":"creation"}},
        {"key":"note","label":"Nota","type":"short_text","position":2,"width":"full","show_on_card":false,"required":false,
          "access":{"read":"player","write":"player"}},
        {"key":"rank","label":"Talento","type":"number","position":3,"width":"full","show_on_card":false,"required":false,
          "default_value":0,"access":{"read":"player","write":"evolution"}},
        {"key":"count","label":"Contador","type":"number","position":4,"width":"full","show_on_card":false,"required":true,
          "default_value":0,"access":{"read":"player","write":"action"}},
        {"key":"total","label":"Total","type":"number","position":5,"width":"full","show_on_card":false,"required":false,
          "formula":{"kind":"field","key":"count"},"access":{"read":"player","write":"read_only"}}
      ]}],
      "actions":[{"key":"advance","label":"Avançar","field_change":{"key":"count","delta":1}}]
    }';
    old_definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"name_tag","label":"Título","type":"short_text","position":0,"width":"full","show_on_card":false,"required":false}
      ]}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid field permissions were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,access,write}', '"player"')), 'A hidden field was editable by the player');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,0,field_change,key}', '"rank"')), 'An action could write an evolution field');
    hidden_number := jsonb_set(jsonb_set(definition, '{steps,0,components,0,type}', '"number"'),
        '{steps,0,components,0,default_value}', '7');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(hidden_number), 'A private number was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(hidden_number,
        '{steps,0,components,5,formula,key}', '"name_tag"')),
        'A visible formula could depend on a hidden field');

    INSERT INTO auth.users(id,email)
    SELECT id, id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id,moderator_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
        (system_id,'fields-' || system_id,'Fields',owner_id), (other_system,'fields-' || other_system,'Other',owner_id);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES (moderator_id,system_id,'mod');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,old_definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (legacy,player_id,system_id,'Legacy','{"name_tag":"Legado"}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save the permissions draft');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Could not publish field permissions');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(NOT has_column_privilege('authenticated','public.characters','attributes','SELECT')
        AND NOT has_column_privilege('authenticated','public.characters','attributes','UPDATE')
        AND NOT has_column_privilege('authenticated','public.game_system_character_sheets','definition','SELECT'),
        'The raw table privileges can bypass the field policy');
    PERFORM pg_temp.verify(NOT (public.get_current_character_sheet(system_id)::text LIKE '%reservado%'),
        'The player received a confidential default value');
    BEGIN
        PERFORM public.create_sheet_character(system_id,'Forged','{"creation":"Vila","name_tag":"forged"}');
        RAISE EXCEPTION 'Creation allowed a forbidden field';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    result := public.create_sheet_character(system_id,'Hero','{"creation":"Vila"}')->'character';
    hero := (result->>'id')::uuid;
    revision := (result->>'sheet_revision')::bigint;
    PERFORM pg_temp.verify(NOT (result->'attributes' ? 'name_tag'), 'Creation leaked a hidden value');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system_id,legacy)#>>'{character,attributes,name_tag}' = 'Legado',
        'The new publication changed the legacy field permissions');
    UPDATE public.characters SET status = 'archived' WHERE id = legacy;
    PERFORM pg_temp.verify(public.get_character_sheet_version(system_id,legacy)#>>'{definition,steps,0,components,0,key}' = 'name_tag',
        'An archived character lost its linked definition');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'creation','"Outra"',revision)->>'status' = 'forbidden',
        'Creation field changed after creation');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'name_tag','"Outra"',revision)->>'status' = 'not_found',
        'An internal field leaked through an edit response');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'rank','9',revision)->>'status' = 'forbidden',
        'Evolution field changed before level-up');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'count','9',revision)->>'status' = 'forbidden',
        'Action-controlled field changed directly');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'total','9',revision)->>'status' = 'forbidden',
        'A computed field was edited');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'note','"Ok"',revision)->>'status' = 'ok',
        'The player could not update an allowed field');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'note','"Stale"',revision)->>'status' = 'conflict',
        'A stale write overwrote the current answer');
    result := public.execute_character_sheet_action(system_id,hero,'advance',action_request);
    PERFORM pg_temp.verify(result->>'status' = 'ok' AND public.execute_character_sheet_action(system_id,hero,'advance',action_request) = result,
        'Action-controlled edit or its replay failed');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system_id,hero)#>'{character,attributes,total}' = '1',
        'The action failed to recalculate or was applied twice');

    PERFORM set_config('request.jwt.claim.sub',moderator_id::text,true);
    BEGIN
        PERFORM public.get_character_sheet_record(system_id,hero);
        RAISE EXCEPTION 'A moderator read another character sheet';
    EXCEPTION WHEN no_data_found THEN NULL;
    END;
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    result := public.get_character_sheet_record(system_id,hero);
    PERFORM pg_temp.verify(result#>>'{character,attributes,name_tag}' = 'reservado' AND result->'can_manage' = 'true',
        'The master did not receive the permitted private answer');
    revision := (result#>>'{character,sheet_revision}')::bigint;
    PERFORM pg_temp.verify(public.set_character_sheet_field(other_system,hero,'name_tag','"Outra"',revision)->>'status' = 'not_found',
        'The master edited a character through another system');
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'name_tag','"Confirmado"',revision)->>'status' = 'ok',
        'The master could not edit an allowed field');
    RESET ROLE;

    UPDATE public.game_system_xp_sources SET is_enabled = true, award_amount = 150
    WHERE game_system_id = system_id AND source_type = 'mission' RETURNING id INTO mission;
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission,'field-unlock') = 150, 'Cannot grant XP for the evolution test');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    revision := (public.get_character_sheet_record(system_id,hero)#>>'{character,sheet_revision}')::bigint;
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'rank','2',revision)->>'status' = 'ok',
        'A real level-up did not open the evolution field');
    revision := (public.get_character_sheet_record(system_id,hero)#>>'{character,sheet_revision}')::bigint;
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'rank','3',revision)->>'status' = 'forbidden',
        'The same level granted two edits of one field');
    RESET ROLE;
END;
$$;

ROLLBACK;
SELECT 'Versioned field reads, creation, gameplay, master, evolution and action writes passed' AS verification;
