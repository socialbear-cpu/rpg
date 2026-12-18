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
    other_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    other_system UUID := gen_random_uuid();
    hero UUID;
    other_hero UUID;
    legacy UUID;
    request_id UUID := gen_random_uuid();
    first_result JSONB;
    status JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":2}],
      "actions":[{"key":"dash","label":"Investida","resource_key":"energy","uses_per_rest":2},
        {"key":"study","label":"Estudar"},{"key":"wait","label":"Aguardar"}],
      "abilities":[{"key":"runner","label":"Corredor","action_keys":["dash"]},
        {"key":"student","label":"Estudante","action_keys":["study"],"grant_on_creation":true}]
    }';
    without_abilities JSONB := definition - 'abilities';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid abilities were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{abilities,0,action_keys}', '["missing"]')), 'Unknown action key was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions}', '{}')), 'Invalid action catalogue was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{abilities,0,action_keys}', '["dash","dash"]')), 'Duplicated linked action was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{abilities,1,key}', '"runner"')), 'Duplicate ability key was accepted');

    INSERT INTO auth.users(id,email) SELECT id,id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id,other_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'ability-' || system_id,'Abilities',owner_id), (other_system,'ability-' || other_system,'Other',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition)
    VALUES (system_id,without_abilities), (other_system,definition);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    legacy := (public.create_sheet_character(system_id,'Legacy','{}')#>>'{character,id}')::uuid;
    other_hero := (public.create_sheet_character(other_system,'Other','{}')#>>'{character,id}')::uuid;
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save the abilities');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Could not publish the abilities');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    hero := (public.create_sheet_character(system_id,'Hero','{}')#>>'{character,id}')::uuid;
    status := public.character_sheet_abilities(system_id,hero);
    PERFORM pg_temp.verify(status#>'{data,available_action_keys}' = '["study","wait"]'::jsonb
        AND status#>'{data,abilities,1,active}' = 'true'::jsonb,
        'Creation did not grant the starter ability or filtered open actions');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,legacy,'dash',gen_random_uuid())->>'status' = 'ok',
        'A new catalogue changed legacy access');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'forbidden',
        'An ungranted action was executed');
    PERFORM pg_temp.verify(public.character_sheet_abilities(system_id,hero,'runner',true)->>'status' = 'forbidden',
        'Player could grant their own ability');
    PERFORM set_config('request.jwt.claim.sub',other_id::text,true);
    PERFORM pg_temp.verify(public.character_sheet_abilities(system_id,hero)->>'status' = 'not_found',
        'Another player could read the ability state');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.character_sheet_abilities(system_id,legacy,'runner',true)->>'status' = 'not_found',
        'An ability from a newer publication was granted to a legacy character');
    PERFORM pg_temp.verify(public.character_sheet_abilities(system_id,other_hero,'runner',true)->>'status' = 'not_found',
        'An ability grant crossed system boundaries');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value = 5 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND NOT EXISTS (SELECT 1 FROM private.character_action_uses WHERE character_id = hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions WHERE character_id = hero),
        'A denied action consumed a resource, use, or history entry');

    SET LOCAL ROLE authenticated;
    status := public.character_sheet_abilities(system_id,hero,'runner',true);
    PERFORM pg_temp.verify(status#>'{data,abilities,0,manual}' = 'true'::jsonb
        AND public.character_sheet_abilities(system_id,hero,'runner',true) = status,
        'The manual grant was unavailable or duplicated on retry');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    first_result := public.execute_character_sheet_action(system_id,hero,'dash',request_id);
    PERFORM pg_temp.verify(first_result->>'status' = 'ok' AND first_result#>>'{data,cost}' = '2', 'A granted action failed');
    RESET ROLE;
    PERFORM pg_temp.verify(private.set_character_ability_grant(system_id,hero,'runner','effect','test-effect',true,
        statement_timestamp() + interval '1 hour'), 'Could not attach a trusted second origin');
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    status := public.character_sheet_abilities(system_id,hero,'runner',false);
    PERFORM pg_temp.verify(status#>'{data,abilities,0,manual}' = 'false'::jsonb
        AND status#>'{data,abilities,0,active}' = 'true'::jsonb,
        'Manual revocation removed an independent origin');
    RESET ROLE;
    PERFORM pg_temp.verify(private.set_character_ability_grant(system_id,hero,'runner','effect','test-effect',true,
        statement_timestamp() - interval '1 second'), 'Could not expire the temporary origin');
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'forbidden',
        'An expired ability permitted a new execution');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',request_id) = first_result,
        'Revoking access changed an already completed request');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value = 3 FROM private.character_resources WHERE character_id = hero AND resource_key = 'energy')
        AND (SELECT count(*) = 1 FROM private.character_sheet_action_executions WHERE character_id = hero),
        'Retry or denial charged the action twice');
END;
$$;

ROLLBACK;
SELECT 'Versioned ability grants, source isolation, revocation and action costs passed' AS verification;
