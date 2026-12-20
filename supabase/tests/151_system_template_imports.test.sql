BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Template imports: %',label; END IF;
END;
$$;

CREATE FUNCTION pg_temp.reject_fixture_item() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.name='Item de rollback' THEN RAISE check_violation; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER template_import_fixture_failure BEFORE INSERT ON public.items
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_fixture_item();

DO $$
DECLARE
    origin_owner UUID := gen_random_uuid();
    player UUID := gen_random_uuid();
    source UUID := gen_random_uuid();
    category UUID := gen_random_uuid();
    compass UUID := gen_random_uuid();
    request_id UUID := gen_random_uuid();
    failed_request UUID := gen_random_uuid();
    linked UUID;
    imported UUID;
    remapped UUID;
    member_character UUID;
    first_sheet UUID;
    first_progression UUID;
    template UUID;
    import_bundle JSONB;
    clone_bundle JSONB;
    definition JSONB;
    reduced JSONB;
    result JSONB;
    impact JSONB;
BEGIN
    PERFORM pg_temp.expect(NOT has_function_privilege('anon','public.import_system_template(jsonb,uuid,text)','EXECUTE')
        AND NOT has_function_privilege('authenticated','private.install_system_template(jsonb,text)','EXECUTE'),
        'trusted installer and anonymous imports are inaccessible');
    INSERT INTO auth.users(id,email) VALUES(origin_owner,'template-origin@example.invalid'),(player,'template-reader@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES(source,'import-origin-'||source,'Sistema original',origin_owner);
    INSERT INTO private.store_taxonomy(id,game_system_id,kind,name) VALUES(category,source,'category','Ferramentas');
    INSERT INTO public.items(id,game_system_id,slug,name,category_id) VALUES(compass,source,'compass','Bússola',category);
    definition := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","required":false,"show_on_card":false}
      ]}]
    }'::JSONB || jsonb_build_object(
        'creation',jsonb_build_object('templates',jsonb_build_array(jsonb_build_object('key','scout','label','Batedor',
            'values','{}'::JSONB,'grants',jsonb_build_object('items',jsonb_build_array(jsonb_build_object('item_id',compass,'quantity',1)))))),
        'equipment_slots',jsonb_build_array(jsonb_build_object('key','hand','label','Mão','category_ids',jsonb_build_array(category)))
    );
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(source,definition);
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',origin_owner::TEXT,true);
    SET LOCAL ROLE authenticated;
    result := public.save_managed_system_template(source,'publish',0,'public','Batedores','');
    template := (result#>>'{template,id}')::UUID;
    PERFORM pg_temp.expect(template IS NOT NULL,'published fixture');
    PERFORM set_config('request.jwt.claim.sub',player::TEXT,true);
    import_bundle := public.read_system_template_version(template,1)->'bundle';
    PERFORM pg_temp.expect(public.preview_system_template_import(import_bundle)#>>'{preview,items}'='1','exported package passes import preview');
    PERFORM pg_temp.expect(public.preview_system_template_import(jsonb_set(import_bundle,'{schema_version}','12'))->>'status'='unsupported_format',
        'future file version rejected');
    PERFORM pg_temp.expect(public.preview_system_template_import(import_bundle||'{"credentials":{}}')->>'status'='incompatible',
        'unexpected top-level content rejected');
    PERFORM pg_temp.expect(public.preview_system_template_import(jsonb_set(import_bundle,'{dependencies,external}','["external"]'))->>'status'='missing_reference',
        'external dependency rejected');
    PERFORM pg_temp.expect(public.preview_system_template_import(jsonb_set(import_bundle,'{catalog,items}','[]'))->>'status'='missing_reference',
        'missing creation item rejected');
    PERFORM pg_temp.expect(public.preview_system_template_import(jsonb_set(import_bundle,'{catalog,taxonomy}','[]'))->>'status'='missing_reference',
        'missing item category rejected');
    PERFORM pg_temp.expect(public.preview_system_template_import(jsonb_set(import_bundle,'{settings,modules,inventory}','false'))->>'status'='incompatible',
        'module dependencies validated');
    result := public.import_system_template(import_bundle,request_id,'Importação da fronteira');
    imported := (result->>'system_id')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok' AND imported IS NOT NULL,'import creates a private system');
    PERFORM pg_temp.expect(public.import_system_template(import_bundle,request_id,'Importação da fronteira')->>'system_id'=imported::TEXT,
        'idempotent file import');
    PERFORM pg_temp.expect(public.import_system_template(import_bundle,request_id,'Outro título')->>'status'='conflict',
        'request cannot change target name');
    clone_bundle := public.read_managed_system_template(imported)->'bundle';
    remapped := (clone_bundle#>>'{catalog,items,0,ref}')::UUID;
    PERFORM pg_temp.expect(remapped<>compass AND clone_bundle#>>'{sheet,creation,templates,0,grants,items,0,item_id}'=remapped::TEXT
        AND clone_bundle#>>'{sheet,equipment_slots,0,category_ids,0}'=clone_bundle#>>'{catalog,taxonomy,0,ref}'
        AND public.preview_system_template_import(clone_bundle)->>'status'='ok','export and reimport round trip with new local references');
    PERFORM pg_temp.expect(public.import_system_template(jsonb_set(import_bundle,'{catalog,items,0,name}','"Item de rollback"'),
        failed_request,'Importação com falha')->>'status'='incompatible','late persistence fault is handled');
    RESET ROLE;
    PERFORM pg_temp.expect(NOT EXISTS (SELECT FROM public.game_systems WHERE name='Importação com falha')
        AND NOT EXISTS (SELECT FROM private.system_template_imports WHERE private.system_template_imports.request_id=failed_request),
        'late fault rolls back destination, child data and receipt');
    PERFORM pg_temp.expect((SELECT access_mode='invite_only' AND owner_user_id=player FROM public.game_systems WHERE id=imported),
        'import applies private access independently of bundle content');
    SET LOCAL ROLE authenticated;
    result := public.clone_system_template(template,1,gen_random_uuid(),'Cópia vinculada');
    linked := (result->>'system_id')::UUID;
    result := public.create_sheet_character(linked,'Batedora','{"strength":3}','scout');
    member_character := (result#>>'{character,id}')::UUID;
    RESET ROLE;
    SELECT sheet_publication_id,progression_version_id INTO first_sheet,first_progression FROM public.characters WHERE id=member_character;
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',origin_owner::TEXT,true);
    definition := jsonb_set(definition,'{steps,0,label}','"Ficha revisada"');
    PERFORM pg_temp.expect(public.manage_character_sheet('save_draft',source,NULL,
        jsonb_build_object('expected_revision',1,'definition',definition))->>'status'='ok','source edits the sheet');
    PERFORM pg_temp.expect(public.manage_character_sheet('publish',source,NULL,'{"expected_revision":2}')->>'status'='ok','source publishes sheet');
    RESET ROLE;
    UPDATE private.progression_versions SET rule='{"mode":"linear","cost":180}' WHERE game_system_id=source;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'publish',1,'public','Batedores','')#>>'{template,version}'='2',
        'source publishes compatible version');
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'preview',1,2)->>'status'='forbidden','source owner cannot edit another derivative');
    PERFORM set_config('request.jwt.claim.sub',player::TEXT,true);
    PERFORM pg_temp.expect(public.compare_system_template_versions(template,1,2)#>'{comparison,changes}' @> '["sheet","progression"]',
        'comparison identifies definition changes');
    PERFORM pg_temp.expect(public.read_system_template_origin(linked)#>>'{origin,current_version}'='1','tracked clone stays pinned until an explicit action');
    impact := public.update_system_from_template(linked,'preview',1,2)->'impact';
    PERFORM pg_temp.expect(impact->>'compatible'='true' AND impact->>'existing_characters'='1','owner can inspect compatible impact');
    RESET ROLE;
    UPDATE private.sheet_editorial_state SET definition=jsonb_set(private.sheet_editorial_state.definition,'{steps,0,label}','"Rascunho local"')
    WHERE game_system_id=linked;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'preview',1,2)#>'{impact,reasons}' @> '["local_sheet_changed"]',
        'local draft is protected even when the published definition still matches the baseline');
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'apply',1,2)->>'status'='incompatible',
        'apply rechecks impact instead of relying on an earlier preview');
    RESET ROLE;
    UPDATE private.sheet_editorial_state e SET definition=p.definition FROM private.sheet_publications p
    WHERE e.game_system_id=linked AND p.id=e.published_id;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'apply',1,2)->>'status'='ok','authorized update applies');
    PERFORM pg_temp.expect(public.read_system_template_origin(linked)#>>'{origin,current_version}'='2'
        AND public.update_system_from_template(linked,'apply',1,2)->>'status'='conflict','tracked revision prevents stale reapply');
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT c.sheet_publication_id=first_sheet AND c.progression_version_id=first_progression
        FROM public.characters c WHERE c.id=member_character)
        AND (SELECT e.definition#>>'{steps,0,label}'='Ficha revisada' FROM private.sheet_editorial_state e WHERE e.game_system_id=linked)
        AND (SELECT p.rule->>'cost'='180' FROM private.game_system_progression g JOIN private.progression_versions p ON p.id=g.version_id
            WHERE g.game_system_id=linked),'new published heads preserve every old character binding');

    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',origin_owner::TEXT,true);
    reduced := jsonb_set(definition,'{steps,0,components}','[]');
    PERFORM pg_temp.expect(public.manage_character_sheet('save_draft',source,NULL,
        jsonb_build_object('expected_revision',3,'definition',reduced))->>'status'='ok','source can remove a field absent from source characters');
    PERFORM pg_temp.expect(public.manage_character_sheet('publish',source,NULL,'{"expected_revision":4}')->>'status'='ok','source publishes breaking field removal');
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'publish',2,'public','Batedores','')#>>'{template,version}'='3','breaking source template published');
    PERFORM set_config('request.jwt.claim.sub',player::TEXT,true);
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'preview',2,3)#>'{impact,reasons}' @> '["incompatible_characters"]',
        'used field change is reported as incompatible for derivative');
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'apply',2,3)->>'status'='incompatible'
        AND public.read_system_template_origin(linked)#>>'{origin,current_version}'='2','incompatible apply leaves derivative pinned');
    RESET ROLE;
    UPDATE public.items SET name='Bússola nova' WHERE id=compass;
    PERFORM set_config('request.jwt.claim.sub',origin_owner::TEXT,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'publish',3,'public','Batedores','')#>>'{template,version}'='4',
        'source can publish a catalog change');
    PERFORM set_config('request.jwt.claim.sub',player::TEXT,true);
    PERFORM pg_temp.expect(public.update_system_from_template(linked,'preview',2,4)#>'{impact,reasons}' @> '["package_changed"]',
        'catalog changes require a new clone and cannot overwrite an existing campaign');
END;
$$;

ROLLBACK;
SELECT 'Template file validation, remapping, rollback, comparisons and controlled updates passed' AS verification;
