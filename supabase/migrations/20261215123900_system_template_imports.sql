BEGIN;

ALTER TABLE private.system_template_clones ADD COLUMN applied_version INTEGER,
    ADD COLUMN item_refs JSONB, ADD COLUMN category_refs JSONB,
    ADD FOREIGN KEY (template_id,applied_version) REFERENCES private.system_template_versions(template_id,version);
CREATE UNIQUE INDEX system_template_clone_destination ON private.system_template_clones(system_id) WHERE system_id IS NOT NULL;

CREATE TABLE private.system_template_imports (
    actor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    bundle_digest BYTEA NOT NULL,
    name TEXT NOT NULL,
    system_id UUID REFERENCES public.game_systems(id) ON DELETE CASCADE,
    PRIMARY KEY (actor_id,request_id)
);
ALTER TABLE private.system_template_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_template_imports FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.install_system_template(bundle JSONB,new_name TEXT) RETURNS JSONB
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
    definition JSONB;
    catalog JSONB;
    settings JSONB;
    item_ids JSONB;
    taxonomy_ids JSONB;
    category_ids JSONB;
    destination UUID;
    created JSONB;
BEGIN
    catalog := bundle->'catalog';
    settings := bundle->'settings';
    SELECT COALESCE(jsonb_object_agg(i->>'ref',gen_random_uuid()),'{}') INTO item_ids FROM jsonb_array_elements(catalog->'items') i;
    SELECT COALESCE(jsonb_object_agg(t->>'ref',gen_random_uuid()),'{}') INTO taxonomy_ids FROM jsonb_array_elements(catalog->'taxonomy') t;
    SELECT COALESCE(jsonb_object_agg(t->>'ref',taxonomy_ids->(t->>'ref')),'{}') INTO category_ids
    FROM jsonb_array_elements(catalog->'taxonomy') t WHERE t->>'kind'='category';
    definition := private.template_sheet_document(bundle->'sheet',item_ids,category_ids);
    created := public.create_game_system_with_metadata(new_name,bundle#>>'{metadata,description}',definition,
        ARRAY(SELECT jsonb_array_elements_text(settings->'play_mode')),ARRAY(SELECT jsonb_array_elements_text(settings->'tags')));
    destination := (created#>>'{system,id}')::UUID;
    UPDATE public.game_systems SET access_mode='invite_only',modules=settings->'modules',currency_name=settings->>'currency_name'
    WHERE id=destination;

    INSERT INTO private.store_taxonomy(id,game_system_id,kind,name,is_active)
    SELECT (taxonomy_ids->>(t->>'ref'))::UUID,destination,t->>'kind',t->>'name',(t->>'is_active')::BOOLEAN
    FROM jsonb_array_elements(catalog->'taxonomy') t;
    INSERT INTO public.abilities(game_system_id,slug,name,description,ability_type)
    SELECT destination,a->>'key',a->>'name',a->>'description',a->>'ability_type' FROM jsonb_array_elements(catalog->'abilities') a;
    INSERT INTO public.items(id,game_system_id,slug,name,description,item_type,category_id,rarity_id,grants_ability_id,item_rules)
    SELECT mapped.id,destination,'item-'||mapped.id,i->>'name',i->>'description',i->>'item_type',
        (taxonomy_ids->>(i->>'category_ref'))::UUID,(taxonomy_ids->>(i->>'rarity_ref'))::UUID,a.id,NULLIF(i->'item_rules','null')
    FROM jsonb_array_elements(catalog->'items') i
    CROSS JOIN LATERAL (SELECT (item_ids->>(i->>'ref'))::UUID AS id) mapped
    LEFT JOIN public.abilities a ON a.slug=i->>'grants_ability' AND a.game_system_id=destination;
    INSERT INTO private.item_equipment_configuration(item_id,configuration)
    SELECT (item_ids->>(i->>'ref'))::UUID,i->'equipment' FROM jsonb_array_elements(catalog->'items') i WHERE i->'equipment'<>'null';
    UPDATE private.progression_versions SET rule=bundle->'progression' WHERE game_system_id=destination AND revision=1;
    RETURN jsonb_build_object('system_id',destination,'item_refs',item_ids,'category_refs',category_ids);
END;
$$;

CREATE FUNCTION private.template_object_keys(p_document JSONB,p_keys TEXT[]) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT COALESCE(jsonb_typeof(p_document)='object' AND p_document ?& p_keys AND p_document-p_keys='{}',false);
$$;

CREATE FUNCTION private.template_text(p_value JSONB,p_min INTEGER,p_max INTEGER) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT COALESCE(jsonb_typeof(p_value)='string' AND length(btrim(p_value#>>'{}'))>=p_min
        AND length(p_value#>>'{}')<=p_max,false);
$$;

CREATE FUNCTION private.validate_template_package(p_bundle JSONB) RETURNS TEXT
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
    catalog JSONB := p_bundle->'catalog';
    settings JSONB := p_bundle->'settings';
    definition JSONB := p_bundle->'sheet';
    section JSONB := p_bundle->'metadata';
    item_refs JSONB;
    categories JSONB;
    rarities JSONB;
    abilities JSONB;
    entry JSONB;
    ref_pattern CONSTANT TEXT := '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$';
BEGIN
    IF NOT private.template_object_keys(p_bundle,ARRAY['schema_version','metadata','sheet','progression','catalog','settings','dependencies'])
        OR octet_length(p_bundle::TEXT)>2000000 THEN RETURN 'incompatible'; END IF;
    IF p_bundle->'schema_version' IS DISTINCT FROM '1'::JSONB THEN RETURN 'unsupported_format'; END IF;
    IF p_bundle->'dependencies' IS DISTINCT FROM '{"catalog_references":"package","external":[]}'::JSONB
        THEN RETURN 'missing_reference'; END IF;
    IF NOT private.template_object_keys(section,ARRAY['title','description'])
        OR NOT private.template_text(section->'title',1,80) OR NOT private.template_text(section->'description',0,500)
        OR NOT private.template_object_keys(settings,ARRAY['play_mode','tags','modules','currency_name'])
        OR NOT private.template_text(settings->'currency_name',1,80)
        OR NOT private.valid_system_modules(settings->'modules')
        OR jsonb_typeof(settings->'play_mode')<>'array' OR jsonb_typeof(settings->'tags')<>'array'
        OR NOT COALESCE(private.is_valid_character_sheet_definition(definition),false)
        OR NOT COALESCE(private.is_valid_progression(p_bundle->'progression'),false)
        OR NOT private.template_object_keys(catalog,ARRAY['taxonomy','items','abilities'])
        OR jsonb_typeof(catalog->'taxonomy')<>'array' OR jsonb_typeof(catalog->'abilities')<>'array'
        OR jsonb_typeof(catalog->'items')<>'array' THEN RETURN 'incompatible'; END IF;
    IF settings->'play_mode' NOT IN ('["text"]','["voice"]','["text","voice"]','["voice","text"]')
        OR EXISTS (SELECT FROM jsonb_array_elements(settings->'tags') tag WHERE jsonb_typeof(tag)<>'string')
        OR NOT private._is_valid_game_system_tags(ARRAY(SELECT jsonb_array_elements_text(settings->'tags')))
        OR ((settings#>>'{modules,store}')::BOOLEAN AND
            (NOT (settings#>>'{modules,inventory}')::BOOLEAN OR NOT (settings#>>'{modules,economy}')::BOOLEAN))
        OR ((settings#>>'{modules,trading}')::BOOLEAN AND NOT (settings#>>'{modules,inventory}')::BOOLEAN)
        THEN RETURN 'incompatible'; END IF;

    FOR entry IN SELECT value FROM jsonb_array_elements(catalog->'taxonomy') LOOP
        IF NOT private.template_object_keys(entry,ARRAY['ref','kind','name','is_active'])
            OR COALESCE(entry->>'ref','') !~ ref_pattern OR COALESCE(entry->>'kind','') NOT IN ('category','rarity')
            OR NOT private.template_text(entry->'name',1,80) OR jsonb_typeof(entry->'is_active')<>'boolean'
            THEN RETURN 'incompatible'; END IF;
    END LOOP;
    FOR entry IN SELECT value FROM jsonb_array_elements(catalog->'abilities') LOOP
        IF NOT private.template_object_keys(entry,ARRAY['key','name','description','ability_type'])
            OR NOT private.template_text(entry->'key',1,160) OR NOT private.template_text(entry->'name',1,160)
            OR NOT private.template_text(entry->'ability_type',1,80)
            OR (entry->'description'<>'null' AND NOT private.template_text(entry->'description',0,5000))
            THEN RETURN 'incompatible'; END IF;
    END LOOP;
    SELECT COALESCE(jsonb_object_agg(t->>'ref',t->'ref') FILTER (WHERE t->>'kind'='category'),'{}'),
           COALESCE(jsonb_object_agg(t->>'ref',t->'ref') FILTER (WHERE t->>'kind'='rarity'),'{}')
    INTO categories,rarities FROM jsonb_array_elements(catalog->'taxonomy') t;
    SELECT COALESCE(jsonb_object_agg(a->>'key',a->'key'),'{}') INTO abilities FROM jsonb_array_elements(catalog->'abilities') a;
    IF jsonb_array_length(catalog->'taxonomy')<>(SELECT count(DISTINCT t->>'ref') FROM jsonb_array_elements(catalog->'taxonomy') t)
        OR jsonb_array_length(catalog->'taxonomy')<>(SELECT count(DISTINCT (t->>'kind',lower(btrim(t->>'name')))) FROM jsonb_array_elements(catalog->'taxonomy') t)
        OR jsonb_array_length(catalog->'abilities')<>(SELECT count(DISTINCT a->>'key') FROM jsonb_array_elements(catalog->'abilities') a)
        THEN RETURN 'incompatible'; END IF;
    FOR entry IN SELECT value FROM jsonb_array_elements(catalog->'items') LOOP
        IF NOT private.template_object_keys(entry,ARRAY['ref','name','description','item_type','item_rules','category_ref','rarity_ref','grants_ability','equipment'])
            OR COALESCE(entry->>'ref','') !~ ref_pattern OR NOT private.template_text(entry->'name',1,160)
            OR NOT private.template_text(entry->'item_type',1,80)
            OR (entry->'description'<>'null' AND NOT private.template_text(entry->'description',0,5000))
            OR NOT COALESCE(private.valid_item_rules(NULLIF(entry->'item_rules','null'),entry->>'item_type'),false)
            THEN RETURN 'incompatible'; END IF;
        IF (entry->'category_ref'<>'null' AND NOT categories ? (entry->>'category_ref'))
            OR (entry->'rarity_ref'<>'null' AND NOT rarities ? (entry->>'rarity_ref'))
            OR (entry->'grants_ability'<>'null' AND NOT abilities ? (entry->>'grants_ability'))
            THEN RETURN 'missing_reference'; END IF;
        IF (entry#>'{item_rules,consumable}' IS NOT NULL AND
            NOT COALESCE(private.consumable_matches_sheet(entry#>'{item_rules,consumable}',definition),false))
            OR (entry->'equipment'<>'null' AND (entry->>'item_type'<>'equipment' OR
                private.equipment_configuration_status(definition,(entry->>'category_ref')::UUID,entry->'equipment') IS DISTINCT FROM 'eligible'))
            THEN RETURN 'incompatible'; END IF;
    END LOOP;
    IF jsonb_array_length(catalog->'items')<>(SELECT count(DISTINCT i->>'ref') FROM jsonb_array_elements(catalog->'items') i)
        THEN RETURN 'incompatible'; END IF;
    SELECT COALESCE(jsonb_object_agg(i->>'ref',i->'ref'),'{}') INTO item_refs FROM jsonb_array_elements(catalog->'items') i;
    BEGIN
        IF private.template_sheet_document(definition,item_refs,categories) IS DISTINCT FROM definition THEN RETURN 'incompatible'; END IF;
    EXCEPTION WHEN invalid_parameter_value THEN RETURN 'missing_reference';
    END;
    RETURN 'ok';
EXCEPTION WHEN data_exception THEN RETURN 'incompatible';
END;
$$;

CREATE FUNCTION public.preview_system_template_import(p_bundle JSONB) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE outcome TEXT;
BEGIN
    IF private.system_lobby_user_id() IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    outcome := private.validate_template_package(p_bundle);
    IF outcome<>'ok' THEN RETURN jsonb_build_object('status',outcome); END IF;
    RETURN jsonb_build_object('status','ok','preview',jsonb_build_object(
        'title',p_bundle#>>'{metadata,title}','schema_version',1,'items',jsonb_array_length(p_bundle#>'{catalog,items}'),
        'steps',jsonb_array_length(p_bundle#>'{sheet,steps}'),'play_mode',p_bundle#>'{settings,play_mode}'));
END;
$$;

CREATE FUNCTION public.import_system_template(p_bundle JSONB,p_request UUID,p_name TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    new_name TEXT := btrim(p_name);
    outcome TEXT;
    digest BYTEA;
    receipt private.system_template_imports;
    result JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_request IS NULL OR COALESCE(length(new_name),0) NOT BETWEEN 1 AND 80 THEN RETURN '{"status":"invalid_input"}'; END IF;
    PERFORM private.system_lobby_consume_quota('mutations');
    outcome := private.validate_template_package(p_bundle);
    IF outcome<>'ok' THEN RETURN jsonb_build_object('status',outcome); END IF;
    digest := sha256(convert_to(p_bundle::TEXT,'UTF8'));
    INSERT INTO private.system_template_imports(actor_id,request_id,bundle_digest,name)
    VALUES(actor,p_request,digest,new_name) ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN
        SELECT * INTO receipt FROM private.system_template_imports WHERE actor_id=actor AND request_id=p_request;
        IF receipt.bundle_digest IS DISTINCT FROM digest OR receipt.name IS DISTINCT FROM new_name THEN RETURN '{"status":"conflict"}'; END IF;
        RETURN jsonb_build_object('status','ok','system_id',receipt.system_id);
    END IF;
    result := private.install_system_template(p_bundle,new_name);
    UPDATE private.system_template_imports SET system_id=(result->>'system_id')::UUID WHERE actor_id=actor AND request_id=p_request;
    RETURN jsonb_build_object('status','ok','system_id',result->'system_id');
EXCEPTION WHEN data_exception OR integrity_constraint_violation THEN RETURN '{"status":"incompatible"}';
END;
$$;

CREATE OR REPLACE FUNCTION public.clone_system_template(p_template UUID,p_version INTEGER,p_request UUID,p_name TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    new_name TEXT := btrim(p_name);
    bundle JSONB;
    receipt private.system_template_clones;
    result JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_request IS NULL OR p_version IS NULL OR p_version<1 OR COALESCE(length(new_name),0) NOT BETWEEN 1 AND 80
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    PERFORM private.system_lobby_consume_quota('mutations');
    SELECT v.bundle INTO bundle FROM private.system_template_versions v JOIN private.system_templates t ON t.id=v.template_id
    JOIN public.game_systems s ON s.id=t.game_system_id WHERE v.template_id=p_template AND v.version=p_version
        AND (t.visibility='public' OR s.owner_user_id=actor) FOR SHARE OF s,t;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    IF bundle->'schema_version' IS DISTINCT FROM '1'::JSONB THEN RETURN '{"status":"incompatible"}'; END IF;
    INSERT INTO private.system_template_clones(actor_id,request_id,template_id,version,name)
    VALUES(actor,p_request,p_template,p_version,new_name) ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN
        SELECT * INTO receipt FROM private.system_template_clones WHERE actor_id=actor AND request_id=p_request;
        IF receipt.template_id IS DISTINCT FROM p_template OR receipt.version IS DISTINCT FROM p_version
            OR receipt.name IS DISTINCT FROM new_name THEN RETURN '{"status":"conflict"}'; END IF;
        RETURN jsonb_build_object('status','ok','system_id',receipt.system_id);
    END IF;
    result := private.install_system_template(bundle,new_name);
    UPDATE private.system_template_clones SET system_id=(result->>'system_id')::UUID,applied_version=p_version,
        item_refs=result->'item_refs',category_refs=result->'category_refs' WHERE actor_id=actor AND request_id=p_request;
    RETURN jsonb_build_object('status','ok','system_id',result->'system_id');
EXCEPTION WHEN data_exception OR integrity_constraint_violation THEN RETURN '{"status":"incompatible"}';
END;
$$;

CREATE FUNCTION private.template_version_changes(p_from JSONB,p_to JSONB) RETURNS TEXT[]
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT ARRAY(SELECT section FROM unnest(ARRAY['metadata','sheet','progression','catalog','settings','dependencies']) section
        WHERE p_from->section IS DISTINCT FROM p_to->section);
$$;

CREATE FUNCTION public.compare_system_template_versions(p_template UUID,p_from INTEGER,p_to INTEGER) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    before_version JSONB;
    after_version JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT a.bundle,b.bundle INTO before_version,after_version FROM private.system_templates t JOIN public.game_systems s ON s.id=t.game_system_id
    JOIN private.system_template_versions a ON a.template_id=t.id AND a.version=p_from
    JOIN private.system_template_versions b ON b.template_id=t.id AND b.version=p_to
    WHERE t.id=p_template AND (t.visibility='public' OR s.owner_user_id=actor);
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    RETURN jsonb_build_object('status','ok','comparison',jsonb_build_object(
        'from_version',p_from,'to_version',p_to,'changes',private.template_version_changes(before_version,after_version)));
END;
$$;

CREATE FUNCTION public.read_system_template_origin(p_system UUID) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    origin JSONB;
BEGIN
    IF actor IS NULL OR NOT EXISTS (SELECT FROM public.game_systems WHERE id=p_system AND owner_user_id=actor)
        THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT jsonb_build_object('title',v.bundle#>>'{metadata,title}','current_version',COALESCE(c.applied_version,c.version),
        'latest_version',t.latest_version) INTO origin FROM private.system_template_clones c
    JOIN private.system_templates t ON t.id=c.template_id JOIN public.game_systems s ON s.id=t.game_system_id
    JOIN private.system_template_versions v ON v.template_id=t.id AND v.version=t.latest_version
    WHERE c.system_id=p_system AND (t.visibility='public' OR s.owner_user_id=actor);
    RETURN jsonb_build_object('status','ok','origin',origin);
END;
$$;

CREATE FUNCTION public.update_system_from_template(p_system UUID,p_action TEXT,p_expected INTEGER,p_version INTEGER) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    lineage private.system_template_clones;
    baseline JSONB;
    candidate JSONB;
    latest_sheet JSONB;
    draft private.sheet_editorial_state;
    sheet_impact JSONB;
    next_sheet JSONB;
    progression_head private.game_system_progression;
    current_rule JSONB;
    next_publication UUID;
    changes TEXT[];
    reasons TEXT[] := '{}';
    impact JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    IF COALESCE(p_action,'') NOT IN ('preview','apply') OR p_expected IS NULL OR p_expected<1 OR p_version IS NULL OR p_version<=p_expected
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF p_action='apply' THEN PERFORM private.system_lobby_consume_quota('mutations'); END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system AND owner_user_id=actor AND is_active FOR UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT * INTO lineage FROM private.system_template_clones WHERE system_id=p_system;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    SELECT a.bundle,b.bundle INTO baseline,candidate
    FROM private.system_templates t JOIN public.game_systems s ON s.id=t.game_system_id
    JOIN private.system_template_versions a ON a.template_id=t.id AND a.version=COALESCE(lineage.applied_version,lineage.version)
    JOIN private.system_template_versions b ON b.template_id=t.id AND b.version=p_version
    WHERE t.id=lineage.template_id AND (t.visibility='public' OR s.owner_user_id=actor) FOR SHARE OF s,t;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    IF p_expected<>COALESCE(lineage.applied_version,lineage.version) THEN RETURN '{"status":"conflict"}'; END IF;
    changes := private.template_version_changes(baseline,candidate);
    IF changes && ARRAY['catalog','settings','dependencies'] THEN reasons := array_append(reasons,'package_changed'); END IF;
    IF candidate->'schema_version' IS DISTINCT FROM '1'::JSONB THEN reasons := array_append(reasons,'schema_changed'); END IF;
    IF 'sheet'=ANY(changes) AND cardinality(reasons)=0 THEN
        SELECT * INTO draft FROM private.sheet_editorial_state WHERE game_system_id=p_system;
        SELECT definition INTO latest_sheet FROM private.sheet_publications WHERE id=draft.published_id AND game_system_id=p_system;
        BEGIN
            next_sheet := private.template_sheet_document(candidate->'sheet',COALESCE(lineage.item_refs,'{}'),COALESCE(lineage.category_refs,'{}'));
            IF draft.definition IS DISTINCT FROM latest_sheet OR latest_sheet IS DISTINCT FROM
                private.template_sheet_document(baseline->'sheet',COALESCE(lineage.item_refs,'{}'),COALESCE(lineage.category_refs,'{}'))
                THEN reasons := array_append(reasons,'local_sheet_changed'); END IF;
            IF EXISTS (
                SELECT FROM private.creation_grant_definitions(next_sheet->'creation') grant_data
                CROSS JOIN LATERAL jsonb_array_elements(grant_data->'items') i
                WHERE NOT EXISTS (SELECT FROM public.items WHERE id=(i->>'item_id')::UUID AND game_system_id=p_system AND NOT is_archived)
            ) OR EXISTS (
                SELECT FROM jsonb_array_elements(next_sheet->'equipment_slots') slot
                CROSS JOIN LATERAL jsonb_array_elements_text(slot->'category_ids') cid
                WHERE NOT EXISTS (SELECT FROM private.store_taxonomy WHERE id=cid::UUID AND game_system_id=p_system AND kind='category')
            ) THEN reasons := array_append(reasons,'missing_local_references'); END IF;
            IF EXISTS (
                SELECT FROM public.items i LEFT JOIN private.item_equipment_configuration e ON e.item_id=i.id
                WHERE i.game_system_id=p_system AND NOT i.is_archived
                    AND ((i.item_rules ? 'consumable' AND NOT COALESCE(private.consumable_matches_sheet(i.item_rules->'consumable',next_sheet),false))
                        OR (e.item_id IS NOT NULL AND private.equipment_configuration_status(next_sheet,i.category_id,e.configuration) IS DISTINCT FROM 'eligible'))
            ) THEN reasons := array_append(reasons,'local_catalog_incompatible'); END IF;
        EXCEPTION WHEN invalid_parameter_value THEN reasons := array_append(reasons,'missing_local_references');
        END;
        IF cardinality(reasons)=0 THEN
            sheet_impact := private.sheet_publication_impact(p_system,next_sheet);
            IF NOT COALESCE((sheet_impact->>'compatible')::BOOLEAN,false) THEN reasons := array_append(reasons,'incompatible_characters'); END IF;
        END IF;
    END IF;
    IF 'progression'=ANY(changes) AND cardinality(reasons)=0 THEN
        SELECT * INTO progression_head FROM private.game_system_progression WHERE game_system_id=p_system;
        SELECT rule INTO current_rule FROM private.progression_versions WHERE id=progression_head.version_id AND game_system_id=p_system;
        IF current_rule IS DISTINCT FROM baseline->'progression' THEN reasons := array_append(reasons,'local_progression_changed'); END IF;
        IF NOT COALESCE(private.is_valid_progression(candidate->'progression'),false) THEN reasons := array_append(reasons,'schema_changed'); END IF;
    END IF;
    impact := jsonb_build_object('from_version',p_expected,'to_version',p_version,'changes',changes,'reasons',reasons,
        'existing_characters',(SELECT count(*) FROM public.characters WHERE game_system_id=p_system),'compatible',cardinality(reasons)=0);
    IF p_action='preview' THEN RETURN jsonb_build_object('status','ok','impact',impact); END IF;
    IF cardinality(reasons)>0 THEN RETURN '{"status":"incompatible"}'; END IF;
    IF 'sheet'=ANY(changes) THEN
        INSERT INTO private.sheet_publications(game_system_id,revision,definition,created_by)
        SELECT p_system,max(revision)+1,next_sheet,actor FROM private.sheet_publications WHERE game_system_id=p_system RETURNING id INTO next_publication;
        UPDATE public.game_system_character_sheets SET definition=next_sheet WHERE game_system_id=p_system;
        UPDATE private.sheet_editorial_state SET definition=next_sheet,published_id=next_publication,revision=revision+1 WHERE game_system_id=p_system;
    END IF;
    IF 'progression'=ANY(changes) THEN
        INSERT INTO private.progression_versions(game_system_id,revision,rule)
        VALUES(p_system,progression_head.revision+1,candidate->'progression') RETURNING id INTO next_publication;
        UPDATE private.game_system_progression SET version_id=next_publication,revision=revision+1 WHERE game_system_id=p_system;
    END IF;
    UPDATE private.system_template_clones SET applied_version=p_version WHERE system_id=p_system;
    PERFORM private.write_system_audit(p_system,'update_from_template','system_template',lineage.template_id,
        jsonb_build_object('version',p_expected),jsonb_build_object('version',p_version));
    RETURN jsonb_build_object('status','ok','impact',impact);
EXCEPTION WHEN data_exception OR integrity_constraint_violation THEN RETURN '{"status":"incompatible"}';
END;
$$;

REVOKE ALL ON FUNCTION private.install_system_template(JSONB,TEXT),private.template_object_keys(JSONB,TEXT[]),
    private.template_text(JSONB,INTEGER,INTEGER),private.validate_template_package(JSONB),
    private.template_version_changes(JSONB,JSONB) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.preview_system_template_import(JSONB),public.import_system_template(JSONB,UUID,TEXT),
    public.compare_system_template_versions(UUID,INTEGER,INTEGER),public.read_system_template_origin(UUID),
    public.update_system_from_template(UUID,TEXT,INTEGER,INTEGER) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.preview_system_template_import(JSONB),public.import_system_template(JSONB,UUID,TEXT),
    public.compare_system_template_versions(UUID,INTEGER,INTEGER),public.read_system_template_origin(UUID),
    public.update_system_from_template(UUID,TEXT,INTEGER,INTEGER) TO authenticated;

COMMIT;
