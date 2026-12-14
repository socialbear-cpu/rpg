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
    old_character UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    new_character UUID := gen_random_uuid();
    result JSONB;
    resources_path TEXT[] := '{resources,0,maximum}';
    basic JSONB := '{"version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}]}';
    definition JSONB;
BEGIN
    definition := basic || '{"resources":[
        {"key":"energy","label":"Energia","minimum":2,"initial":5,"maximum":10,"edit_mode":"player"},
        {"key":"composure","label":"Compostura","minimum":0,"initial":3,"maximum":5,"edit_mode":"system_owner"}
    ]}';
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(basic), 'Legacy sheet rejected');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Resource definition rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition, resources_path, '4')),
        'Out-of-bounds initial accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition, resources_path, '10.5')),
        'Fractional maximum accepted');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(jsonb_set(definition, resources_path, '10.0')),
        'Numerically integral limit rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(definition || '{"resources":null}'),
        'Non-array resource definitions accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{resources,1,key}', '"energy"')), 'Duplicate resource key accepted');

    INSERT INTO auth.users(id, email) VALUES
        (owner_id, owner_id || '@example.invalid'), (player_id, player_id || '@example.invalid'),
        (other_id, other_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id) VALUES
        (system_id, 'resources-' || system_id, 'Resource test', owner_id),
        (other_system, 'resources-' || other_system, 'Other system', owner_id);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name)
    VALUES (old_character, player_id, system_id, 'Legacy hero');

    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    SET LOCAL ROLE authenticated;
    result := public.manage_character_sheet('save_draft', system_id, NULL,
        jsonb_build_object('definition', definition, 'expected_revision', 1));
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Resource draft rejected: ' || result::text);
    result := public.manage_character_sheet('publish', system_id, NULL, '{"expected_revision":2}');
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Resource publication rejected: ' || result::text);
    RESET ROLE;
    PERFORM set_config('request.jwt.claim.sub', player_id::text, true);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name)
    VALUES (hero, player_id, system_id, 'Hero');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(NOT has_table_privilege('private.character_resources', 'UPDATE'), 'Private state writable directly');
    PERFORM pg_temp.verify(NOT has_table_privilege('private.character_resource_history', 'SELECT'), 'Private history readable directly');
    result := public.character_resource_state(system_id, old_character);
    PERFORM pg_temp.verify(result#>'{data,resources}' = '[]', 'Old character changed after publication');
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>'{data,resources,0}' = definition#>'{resources,0}'
        || '{"current":5,"revision":1,"can_edit":true}', 'Initial resource state differs: ' || result::text);
    PERFORM pg_temp.verify(result#>>'{data,resources,1,can_edit}' = 'false', 'Player can edit system-owner resource');
    result := public.character_resource_state(system_id, hero, 'composure', 4, 1);
    PERFORM pg_temp.verify(result->>'status' = 'forbidden', 'Player updated system-owner resource');
    result := public.character_resource_state(other_system, hero);
    PERFORM pg_temp.verify(result->>'status' = 'not_found', 'Character resource leaked across systems');
    result := public.character_resource_state(system_id, hero, 'energy', 1, 1);
    PERFORM pg_temp.verify(result->>'status' = 'invalid_input', 'Value below minimum accepted');
    result := public.character_resource_state(system_id, hero, 'energy', 11, 1);
    PERFORM pg_temp.verify(result->>'status' = 'invalid_input', 'Value above maximum accepted');
    result := public.character_resource_state(system_id, hero, 'energy', 7, 1);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,current}' = '7'
        AND result#>>'{data,resources,0,revision}' = '2', 'Resource update was not stored');
    result := public.character_resource_state(system_id, hero, 'energy', 8, 1);
    PERFORM pg_temp.verify(result->>'status' = 'conflict', 'Stale write overwritten');
    result := public.character_resource_state(system_id, hero, 'energy', 7, 2);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,revision}' = '2', 'No-op increased resource revision');
    PERFORM set_config('request.jwt.claim.sub', other_id::text, true);
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result->>'status' = 'not_found', 'Other player read resource data');
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    result := public.character_resource_state(system_id, hero, 'composure', 4, 1);
    PERFORM pg_temp.verify(result#>>'{data,resources,1,current}' = '4', 'System owner cannot manage resource');
    result := public.manage_character_sheet('save_draft', system_id, NULL,
        jsonb_build_object('definition', jsonb_set(definition, resources_path, '6'), 'expected_revision', 3));
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Second draft rejected');
    result := public.manage_character_sheet('publish', system_id, NULL, '{"expected_revision":4}');
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Second publication rejected');

    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*) = 1 FROM private.character_resource_history h
        WHERE h.character_id = hero AND h.resource_key = 'energy' AND h.previous_value = 5
            AND h.current_value = 7 AND h.actor_user_id = player_id), 'Incorrect resource history');
    PERFORM pg_temp.verify((SELECT count(*) = 2 FROM private.character_resource_history h WHERE h.character_id = hero),
        'Unexpected history from denied, repeated or stale updates');
    INSERT INTO public.characters(id, user_id, game_system_id, character_name)
    VALUES (new_character, player_id, system_id, 'New hero');
    SET LOCAL ROLE authenticated;
    result := public.character_resource_state(system_id, new_character);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,maximum}' = '6', 'New character missed new maximum');
    result := public.character_resource_state(system_id, hero);
    PERFORM pg_temp.verify(result#>>'{data,resources,0,maximum}' = '10'
        AND result#>>'{data,resources,0,current}' = '7', 'New publication overwrote old character resource');
    RESET ROLE;
END;
$$;
ROLLBACK;
