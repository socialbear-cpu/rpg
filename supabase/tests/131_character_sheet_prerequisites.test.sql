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
    hero UUID;
    legacy UUID;
    request_id UUID := gen_random_uuid();
    result JSONB;
    completed JSONB;
    revision BIGINT;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":false,"show_on_card":false,
          "access":{"read":"player","write":"player"}},
        {"type":"single_select","key":"training","label":"Treino","position":1,"width":"full","required":false,"show_on_card":false,
          "presentation":"select","selection_mode":"multiple","access":{"read":"player","write":"player"},
          "options":[{"label":"Batedor","value":"scout"},{"label":"Guarda","value":"guard"}]}
      ]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":2}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","uses_per_rest":2},
        {"key":"direct","label":"Reconhecer","prerequisites":[{"kind":"level","minimum":2},{"kind":"choice","field_key":"training","value":"scout"}]},
        {"key":"wait","label":"Aguardar"}
      ],
      "effects":[{"key":"focus","label":"Foco","activate_on":{"event":"action_used","action_key":"dash"}}],
      "abilities":[{"key":"runner","label":"Corredor","action_keys":["dash"],"grant_on_creation":true,
        "prerequisites":[{"kind":"attribute","field_key":"strength","minimum":5}]}]
    }';
    legacy_definition JSONB := definition #- '{abilities,0,prerequisites}' #- '{actions,1,prerequisites}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid prerequisites were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,prerequisites,1,value}', '"unknown"')), 'An invalid option was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,access}', '{"read":"master","write":"master"}')), 'A hidden attribute was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{actions,1,prerequisites,0,minimum}', '1.5')), 'A fractional level was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{abilities,0,prerequisites}', '[{"kind":"level","minimum":2},{"kind":"level","minimum":3}]')), 'A duplicate requirement was accepted');

    INSERT INTO auth.users(id,email) SELECT id,id || '@example.invalid' FROM unnest(ARRAY[owner_id,player_id]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'requirements-' || system_id,'Prerequisites',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,legacy_definition);
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    legacy := (public.create_sheet_character(system_id,'Legacy','{"strength":3}')#>>'{character,id}')::uuid;
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system_id,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status' = 'ok', 'Could not save prerequisites');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system_id,NULL,'{"expected_revision":2}')->>'status' = 'ok',
        'Could not publish prerequisites');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    result := public.create_sheet_character(system_id,'Hero','{"strength":3,"training":["scout"]}')->'character';
    hero := (result->>'id')::uuid;
    revision := (result->>'sheet_revision')::bigint;
    result := public.character_sheet_abilities(system_id,hero);
    PERFORM pg_temp.verify(result#>'{data,available_action_keys}' = '["wait"]'::jsonb
        AND result#>'{data,abilities,0,active}' = 'true'::jsonb AND result#>'{data,abilities,0,eligible}' = 'false'::jsonb,
        'Available actions did not reflect both prerequisites');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,legacy,'direct',gen_random_uuid())->>'status' = 'ok',
        'The legacy publication inherited a new prerequisite');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'direct',gen_random_uuid())->>'status' = 'prerequisite_unmet',
        'The choice alone passed a level prerequisite');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',request_id)->>'status' = 'prerequisite_unmet',
        'The granted ability ignored its attribute prerequisite');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value = 5 FROM private.character_resources WHERE character_id=hero AND resource_key='energy')
        AND NOT EXISTS (SELECT 1 FROM private.character_action_uses WHERE character_id=hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_sheet_action_executions WHERE character_id=hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id=hero),
        'Denial persisted a resource, use, action execution or effect');
    INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,source_name_snapshot,event_key,amount)
    SELECT system_id,hero,id,'mission','Mission','prerequisites-level-up',100
    FROM public.game_system_xp_sources WHERE game_system_id=system_id AND source_type='mission';

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'direct',gen_random_uuid())->>'status' = 'ok',
        'Level and selected choice together did not unlock the action');
    result := public.get_character_sheet_record(system_id,hero);
    revision := (result#>>'{character,sheet_revision}')::bigint;
    result := public.set_character_sheet_field(system_id,hero,'training','["guard"]',revision);
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Could not change the required choice');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'direct',gen_random_uuid())->>'status' = 'prerequisite_unmet',
        'The level alone passed a choice prerequisite');
    revision := (result#>>'{data,sheet_revision}')::bigint;
    result := public.set_character_sheet_field(system_id,hero,'strength','5',revision);
    PERFORM pg_temp.verify(result->>'status' = 'ok', 'Could not meet the attribute prerequisite');
    PERFORM pg_temp.verify(public.character_sheet_abilities(system_id,hero)#>'{data,available_action_keys}' = '["dash","wait"]'::jsonb,
        'Attribute and granted ability did not unlock the action');
    completed := public.execute_character_sheet_action(system_id,hero,'dash',request_id);
    PERFORM pg_temp.verify(completed->>'status' = 'ok' AND completed#>>'{data,cost}' = '2', 'Eligible action did not consume its cost');
    revision := (public.get_character_sheet_record(system_id,hero)#>>'{character,sheet_revision}')::bigint;
    PERFORM pg_temp.verify(public.set_character_sheet_field(system_id,hero,'strength','4',revision)->>'status' = 'ok',
        'Could not lower the required attribute');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',request_id) = completed,
        'A changed prerequisite altered a completed request');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',gen_random_uuid())->>'status' = 'prerequisite_unmet',
        'A new request bypassed the changed prerequisite');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT current_value = 3 FROM private.character_resources WHERE character_id=hero AND resource_key='energy')
        AND (SELECT spent = 1 FROM private.character_action_uses WHERE character_id=hero AND action_key='dash'),
        'Repeated or ineligible requests consumed resources or uses');
END;
$$;

ROLLBACK;
SELECT 'Versioned prerequisites, level, choices, debit protection and replay passed' AS verification;
