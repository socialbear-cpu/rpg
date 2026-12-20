BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN,message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%',message; END IF;
END;
$$;

DO $$
DECLARE
    owner UUID := gen_random_uuid();
    player UUID := gen_random_uuid();
    outsider UUID := gen_random_uuid();
    system UUID := gen_random_uuid();
    other_system UUID := gen_random_uuid();
    item UUID := gen_random_uuid();
    foreign_item UUID := gen_random_uuid();
    legacy UUID;
    character UUID;
    request UUID;
    stale UUID;
    result JSONB;
    invalid JSONB;
    base JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","required":false,"show_on_card":false,"default_value":1},
        {"key":"origin","label":"Origem","type":"single_select","presentation":"select","position":1,"width":"full",
          "required":false,"show_on_card":false,"default_value":"forest","options":[{"value":"forest","label":"Floresta"},{"value":"city","label":"Cidade"}]},
        {"key":"talents","label":"Talentos","type":"single_select","presentation":"select","selection_mode":"multiple",
          "position":2,"width":"full","required":false,"show_on_card":false,"options":[{"value":"climb","label":"Escalada"},{"value":"lore","label":"Saber"}]},
        {"key":"total","label":"Total","type":"number","position":3,"width":"full","required":false,"show_on_card":false,
          "formula":{"kind":"modifier","key":"strength","reference":"effective"}}
      ]}],
      "actions":[{"key":"track","label":"Rastrear"}],
      "abilities":[{"key":"tracker","label":"Batedor","action_keys":["track"]}],
      "effects":[{"key":"ready","label":"Preparado","modifier":{"target_key":"strength","amount":2}}]
    }';
    rules JSONB := '{
      "requires_approval":true,
      "budgets":[{"key":"body","label":"Corpo","points":3,
        "fields":[{"field_key":"strength","minimum":1,"maximum":4,"costs":[1,2,3]}]}],
      "groups":[{"field_key":"talents","minimum":1,"maximum":1,"options":[{"value":"climb","prerequisites":[
        {"kind":"attribute","field_key":"strength","minimum":3},{"kind":"choice","field_key":"origin","value":"forest"}],
        "grants":{"ability_keys":["tracker"],"effect_keys":["ready"]}}]}],
      "templates":[{"key":"scout","label":"Batedor","values":{"strength":3,"talents":["climb"]},
        "grants":{"ability_keys":["tracker"],"effect_keys":["ready"]}}]
    }';
    definition JSONB;
BEGIN
    rules := jsonb_set(rules,'{templates,0,grants,items}',jsonb_build_array(jsonb_build_object('item_id',item,'quantity',2)));
    rules := jsonb_set(rules,'{groups,0,options,0,grants,items}',jsonb_build_array(jsonb_build_object('item_id',item,'quantity',1)));
    definition := base || jsonb_build_object('creation',rules);
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition),'Valid creation rules were rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{creation,budgets,0,fields,0,costs}','[3,1,3]')),'A decreasing attribute cost was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{creation,groups,0,options,0,value}','"unknown"')),'An unknown option was accepted in configuration');

    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner,player,outsider]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES(system,'creation-'||system,'Creation',owner),(other_system,'creation-'||other_system,'Other',owner);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player,system,'user'),(outsider,system,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system,base);
    INSERT INTO public.items(id,game_system_id,slug,name,item_type)
    VALUES(item,system,'rope','Rope','misc'),(foreign_item,other_system,'rope','Other Rope','misc');
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(NOT public.get_current_character_sheet(system) ? 'publication_id',
        'Legacy creation sheets must retain their response shape');
    legacy := (public.create_sheet_character(system,'Legacy','{"strength":2}')#>>'{character,id}')::uuid;
    PERFORM pg_temp.verify(legacy IS NOT NULL,'Legacy creation did not return its character');

    PERFORM set_config('request.jwt.claim.sub',owner::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system,NULL,jsonb_build_object('expected_revision',1,
        'definition',jsonb_set(definition,'{creation,templates,0,grants,items,0,item_id}',to_jsonb(foreign_item))))->>'status'='invalid_input',
        'Cross-system grant configuration was accepted');
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status'='ok','Could not save creation rules');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system,NULL,'{"expected_revision":2}')->>'status'='ok',
        'Could not publish creation rules');

    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    FOREACH invalid IN ARRAY ARRAY['{"strength":4}'::jsonb,'{"strength":2}','{"origin":"city"}',
        '{"talents":["climb","lore"]}','{"talents":["unknown"]}','{"talents":null}'] LOOP
        BEGIN
            PERFORM public.create_sheet_character(system,'Invalid',invalid,'scout');
            RAISE EXCEPTION 'Invalid creation was accepted: %',invalid;
        EXCEPTION WHEN invalid_parameter_value THEN NULL;
        END;
    END LOOP;
    result := public.create_sheet_character(system,'Scout','{}','scout');
    request := (result->>'request_id')::uuid;
    PERFORM pg_temp.verify(result->>'status'='pending' AND request IS NOT NULL,'Approval did not return a pending request');
    PERFORM pg_temp.verify(jsonb_array_length(public.list_my_sheet_characters(system)->'characters')=1,
        'A pending request created a playable character');
    PERFORM pg_temp.verify(public.character_creation_requests(system,NULL,NULL)#>'{data,requests,0,attributes}'
        @> '{"strength":3,"talents":["climb"]}','The request lost its template values');
    PERFORM pg_temp.verify(public.character_creation_requests(system,request,'approved')->>'status'='forbidden',
        'A player approved their own request');
    PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
    PERFORM pg_temp.verify(public.character_creation_requests(system,NULL,NULL)#>'{data,requests}'='[]',
        'A player could see someone else''s request');

    PERFORM set_config('request.jwt.claim.sub',owner::text,true);
    PERFORM pg_temp.verify(public.character_creation_requests(system,request,'approved')->>'status'='ok'
        AND public.character_creation_requests(system,request,'approved')->>'status'='ok'
        AND public.character_creation_requests(system,request,'rejected')->>'status'='conflict',
        'Approval or replay did not preserve the recorded decision');
    RESET ROLE;
    SELECT id INTO STRICT character FROM public.characters WHERE game_system_id=system AND character_name='Scout';
    PERFORM pg_temp.verify((SELECT attributes @> '{"strength":3,"total":5,"talents":["climb"]}' FROM public.characters WHERE id=character)
        AND (SELECT quantity=3 FROM public.character_inventory WHERE character_id=character AND item_id=item)
        AND (SELECT count(*)=1 FROM private.character_sheet_ability_grants WHERE character_id=character AND source='creation')
        AND (SELECT count(*)=1 AND bool_and(active) FROM private.character_effect_states WHERE character_id=character AND effect_key='ready')
        AND (SELECT attributes @> '{"strength":2,"total":2}' FROM public.characters WHERE id=legacy),
        'Initial grants, derived values or legacy answers were not preserved');

    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    stale := (public.create_sheet_character(system,'Outdated','{"talents":["lore"]}','scout')->>'request_id')::uuid;
    PERFORM set_config('request.jwt.claim.sub',owner::text,true);
    PERFORM pg_temp.verify(public.manage_character_sheet('save_draft',system,NULL,
        jsonb_build_object('expected_revision',3,'definition',jsonb_set(definition,'{creation,requires_approval}','false')))->>'status'='ok',
        'Could not disable optional approval');
    PERFORM pg_temp.verify(public.manage_character_sheet('publish',system,NULL,'{"expected_revision":4}')->>'status'='ok',
        'Could not publish updated creation rules');
    PERFORM pg_temp.verify(public.character_creation_requests(system,stale,'approved')->>'status'='conflict'
        AND public.character_creation_requests(system,stale,'rejected')->>'status'='ok','Stale proposal handling failed');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.create_sheet_character(system,'Immediate','{"talents":["lore"]}','scout')#>>'{character,id}' IS NOT NULL,
        'Optional approval blocked immediate creation');
    RESET ROLE;
END;
$$;

ROLLBACK;
SELECT 'Creation budgets, choices, grants, review and prior publications passed' AS verification;
