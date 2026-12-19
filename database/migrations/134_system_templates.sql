BEGIN;

CREATE TABLE private.system_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL UNIQUE REFERENCES public.game_systems(id) ON DELETE CASCADE,
    visibility TEXT NOT NULL CHECK (visibility IN ('private','public')),
    revision INTEGER NOT NULL CHECK (revision>0),
    latest_version INTEGER NOT NULL CHECK (latest_version>0)
);
CREATE TABLE private.system_template_versions (
    template_id UUID NOT NULL REFERENCES private.system_templates(id) ON DELETE CASCADE,
    version INTEGER NOT NULL CHECK (version>0),
    bundle JSONB NOT NULL CHECK (bundle->'schema_version'='1'::JSONB),
    published_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (template_id,version)
);
CREATE TABLE private.system_template_clones (
    actor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    template_id UUID NOT NULL,
    version INTEGER NOT NULL,
    name TEXT NOT NULL,
    system_id UUID REFERENCES public.game_systems(id) ON DELETE CASCADE,
    PRIMARY KEY (actor_id,request_id),
    FOREIGN KEY (template_id,version) REFERENCES private.system_template_versions(template_id,version) ON DELETE CASCADE
);
ALTER TABLE private.system_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.system_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.system_template_clones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_templates,private.system_template_versions,private.system_template_clones FROM PUBLIC,anon,authenticated;

-- Published definitions can contain signed media URLs. Package v1 transfers rules and layout without external media.
CREATE FUNCTION private.template_sheet_document(p_document JSONB,p_items JSONB,p_categories JSONB,p_path TEXT[] DEFAULT '{}') RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
    document JSONB;
    item_ref BOOLEAN := p_path IN (ARRAY['creation','templates','grants','items'],ARRAY['creation','groups','options','grants','items']);
    slot_ref BOOLEAN := p_path=ARRAY['equipment_slots'];
BEGIN
    IF jsonb_typeof(p_document)='array' THEN
        SELECT COALESCE(jsonb_agg(private.template_sheet_document(value,p_items,p_categories,p_path) ORDER BY position),'[]')
        INTO document FROM jsonb_array_elements(p_document) WITH ORDINALITY item(value,position)
        WHERE NOT (p_path=ARRAY['steps','elements'] AND COALESCE(value->>'type','')='image');
        RETURN document;
    END IF;
    IF jsonb_typeof(p_document)<>'object' THEN RETURN p_document; END IF;
    IF (item_ref AND NOT p_items ? (p_document->>'item_id')) OR
        (slot_ref AND EXISTS (SELECT FROM jsonb_array_elements_text(p_document->'category_ids') category WHERE NOT p_categories ? category))
        THEN RAISE EXCEPTION 'Template refers to an unavailable catalog definition' USING ERRCODE='22023'; END IF;
    SELECT COALESCE(jsonb_object_agg(key,CASE
        WHEN item_ref AND key='item_id' THEN p_items->(value #>> '{}')
        WHEN slot_ref AND key='category_ids' THEN (SELECT jsonb_agg(p_categories->category ORDER BY position)
            FROM jsonb_array_elements_text(value) WITH ORDINALITY entry(category,position))
        ELSE private.template_sheet_document(value,p_items,p_categories,p_path||key)
    END),'{}') INTO document
    FROM jsonb_each(p_document) WHERE NOT (key='image_url' AND p_path=ARRAY['steps','components','options'])
        AND NOT (key='default_value' AND p_path=ARRAY['steps','components'] AND p_document#>>'{access,read}' IS NOT DISTINCT FROM 'master');
    RETURN document;
END;
$$;

CREATE FUNCTION private.system_template_package(p_system UUID,p_title TEXT DEFAULT NULL,p_description TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
    system public.game_systems;
    definition JSONB;
    progression JSONB;
    category_ids JSONB;
    item_ids JSONB;
    catalog JSONB;
    bundle JSONB;
BEGIN
    SELECT * INTO STRICT system FROM public.game_systems WHERE id=p_system;
    SELECT p.definition INTO definition FROM private.sheet_editorial_state editor
    JOIN private.sheet_publications p ON p.id=editor.published_id AND p.game_system_id=editor.game_system_id WHERE editor.game_system_id=p_system;
    SELECT v.rule INTO progression FROM private.game_system_progression head
    JOIN private.progression_versions v ON v.id=head.version_id AND v.game_system_id=head.game_system_id WHERE head.game_system_id=p_system;
    WITH items AS MATERIALIZED (
        SELECT i.id AS ref,i.name,i.description,i.item_type,i.item_rules,i.category_id AS category_ref,i.rarity_id AS rarity_ref,
            a.slug AS grants_ability,e.configuration AS equipment
        FROM public.items i LEFT JOIN public.abilities a ON a.id=i.grants_ability_id AND a.game_system_id=p_system
        LEFT JOIN private.item_equipment_configuration e ON e.item_id=i.id
        WHERE i.game_system_id=p_system AND NOT i.is_archived
    ), taxonomy AS MATERIALIZED (
        SELECT id AS ref,kind,name,is_active FROM private.store_taxonomy WHERE game_system_id=p_system
    )
    SELECT
        COALESCE((SELECT jsonb_object_agg(ref,ref) FROM items),'{}'),
        COALESCE((SELECT jsonb_object_agg(ref,ref) FROM taxonomy WHERE kind='category'),'{}'),
        jsonb_build_object(
            'items',COALESCE((SELECT jsonb_agg(to_jsonb(items) ORDER BY name,ref) FROM items),'[]'),
            'taxonomy',COALESCE((SELECT jsonb_agg(to_jsonb(taxonomy) ORDER BY kind,name,ref) FROM taxonomy),'[]'),
            'abilities',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',a.slug,'name',a.name,
                'description',a.description,'ability_type',a.ability_type) ORDER BY a.slug)
                FROM public.abilities a WHERE a.game_system_id=p_system),'[]')
        ) INTO item_ids,category_ids,catalog;
    definition := private.template_sheet_document(definition,item_ids,category_ids);
    IF NOT COALESCE(private.is_valid_character_sheet_definition(definition),false)
        OR NOT COALESCE(private.is_valid_progression(progression),false)
        OR EXISTS (
            SELECT FROM jsonb_array_elements(catalog->'items') i
            WHERE (i->'item_rules'<>'null' AND NOT private.valid_item_rules(i->'item_rules',i->>'item_type'))
                OR (i#>'{item_rules,consumable}' IS NOT NULL AND NOT private.consumable_matches_sheet(i#>'{item_rules,consumable}',definition))
                OR (i->'equipment'<>'null' AND private.equipment_configuration_status(definition,(i->>'category_ref')::UUID,i->'equipment')<>'eligible')
        ) THEN RAISE EXCEPTION 'Template contains incompatible definitions' USING ERRCODE='22023'; END IF;
    bundle := jsonb_build_object(
        'schema_version',1,'metadata',jsonb_build_object('title',COALESCE(p_title,system.name),'description',COALESCE(p_description,'')),
        'sheet',definition,'progression',progression,'catalog',catalog,
        'settings',jsonb_build_object('play_mode',system.play_mode,'tags',system.tags,'modules',system.modules,'currency_name',system.currency_name),
        'dependencies',jsonb_build_object('catalog_references','package','external',jsonb_build_array())
    );
    IF octet_length(bundle::TEXT)>2000000 THEN RAISE EXCEPTION 'Template package exceeds limit' USING ERRCODE='22023'; END IF;
    RETURN bundle;
END;
$$;

CREATE FUNCTION private.system_template_summary(t private.system_templates,v private.system_template_versions) RETURNS JSONB
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT jsonb_build_object('id',t.id,'revision',t.revision,'version',t.latest_version,'visibility',t.visibility,
        'title',v.bundle#>>'{metadata,title}','description',v.bundle#>>'{metadata,description}','published_at',v.published_at);
$$;

CREATE FUNCTION public.read_managed_system_template(p_system UUID) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    template JSONB;
    bundle JSONB;
BEGIN
    IF actor IS NULL OR NOT EXISTS (SELECT FROM public.game_systems WHERE id=p_system AND owner_user_id=actor)
        THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT private.system_template_summary(t,v) INTO template
    FROM private.system_templates t JOIN private.system_template_versions v ON v.template_id=t.id AND v.version=t.latest_version
    WHERE t.game_system_id=p_system;
    BEGIN
        bundle := private.system_template_package(p_system);
    EXCEPTION WHEN invalid_parameter_value THEN bundle := NULL;
    END;
    RETURN jsonb_build_object('status','ok','template',template,'bundle',bundle);
END;
$$;

CREATE FUNCTION public.save_managed_system_template(p_system UUID,p_action TEXT,p_revision INTEGER,p_visibility TEXT,
    p_title TEXT DEFAULT NULL,p_description TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    template private.system_templates;
    snapshot private.system_template_versions;
    bundle JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_action IS NULL OR p_action NOT IN ('publish','visibility') OR p_revision IS NULL OR p_revision<0
        OR COALESCE(p_visibility,'') NOT IN ('private','public') THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF (p_action='publish' AND (COALESCE(length(btrim(p_title)),0) NOT BETWEEN 1 AND 80
        OR COALESCE(length(btrim(p_description)),0)>500)) OR
        (p_action='visibility' AND (p_title IS NOT NULL OR p_description IS NOT NULL))
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    PERFORM private.system_lobby_consume_quota('mutations');
    PERFORM 1 FROM public.game_systems WHERE id=p_system AND owner_user_id=actor FOR NO KEY UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT * INTO template FROM private.system_templates WHERE game_system_id=p_system FOR UPDATE;
    IF p_revision<>COALESCE(template.revision,0) THEN RETURN '{"status":"conflict"}'; END IF;
    IF p_action='publish' THEN
        bundle := private.system_template_package(p_system,btrim(p_title),COALESCE(btrim(p_description),''));
        INSERT INTO private.system_templates AS t(game_system_id,visibility,revision,latest_version)
        VALUES(p_system,p_visibility,1,1) ON CONFLICT (game_system_id) DO UPDATE
        SET visibility=EXCLUDED.visibility,revision=t.revision+1,latest_version=t.latest_version+1 RETURNING * INTO template;
        INSERT INTO private.system_template_versions(template_id,version,bundle)
        VALUES(template.id,template.latest_version,bundle) RETURNING * INTO snapshot;
    ELSE
        IF template.id IS NULL THEN RETURN '{"status":"not_found"}'; END IF;
        IF template.visibility<>p_visibility THEN
            UPDATE private.system_templates SET visibility=p_visibility,revision=revision+1 WHERE id=template.id RETURNING * INTO template;
        END IF;
        SELECT * INTO snapshot FROM private.system_template_versions WHERE template_id=template.id AND version=template.latest_version;
    END IF;
    PERFORM private.write_system_audit(p_system,'system_template_'||p_action,'system_template',template.id,NULL,
        jsonb_build_object('visibility',template.visibility,'version',template.latest_version));
    RETURN jsonb_build_object('status','ok','template',private.system_template_summary(template,snapshot));
EXCEPTION WHEN invalid_parameter_value THEN RETURN '{"status":"incompatible"}';
END;
$$;

CREATE FUNCTION public.list_system_templates(p_page INTEGER DEFAULT 1) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    entries JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    IF p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000 THEN RETURN '{"status":"invalid_input"}'; END IF;
    SELECT COALESCE(jsonb_agg(row.document ORDER BY row.published_at DESC,row.id),'[]') INTO entries
    FROM (
        SELECT t.id,v.published_at,private.system_template_summary(t,v) AS document
        FROM private.system_templates t JOIN private.system_template_versions v ON v.template_id=t.id AND v.version=t.latest_version
        JOIN public.game_systems s ON s.id=t.game_system_id WHERE t.visibility='public' OR s.owner_user_id=actor
        ORDER BY v.published_at DESC,t.id LIMIT 21 OFFSET ((p_page-1)*20)
    ) row;
    RETURN jsonb_build_object('status','ok','templates',entries-20,'has_more',jsonb_array_length(entries)>20);
END;
$$;

CREATE FUNCTION public.read_system_template_version(p_template UUID,p_version INTEGER) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    bundle JSONB;
BEGIN
    IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
    SELECT v.bundle INTO bundle FROM private.system_template_versions v JOIN private.system_templates t ON t.id=v.template_id
    JOIN public.game_systems s ON s.id=t.game_system_id WHERE t.id=p_template AND v.version=p_version
        AND (t.visibility='public' OR s.owner_user_id=actor);
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    RETURN jsonb_build_object('status','ok','bundle',bundle);
END;
$$;

CREATE FUNCTION public.clone_system_template(p_template UUID,p_version INTEGER,p_request UUID,p_name TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    new_name TEXT := btrim(p_name);
    bundle JSONB;
    definition JSONB;
    catalog JSONB;
    settings JSONB;
    item_ids JSONB;
    taxonomy_ids JSONB;
    category_ids JSONB;
    receipt private.system_template_clones;
    destination UUID;
    created JSONB;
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
    UPDATE private.system_template_clones SET system_id=destination WHERE actor_id=actor AND request_id=p_request;
    RETURN jsonb_build_object('status','ok','system_id',destination);
EXCEPTION WHEN invalid_parameter_value OR check_violation OR foreign_key_violation OR not_null_violation
    THEN RETURN '{"status":"incompatible"}';
END;
$$;

REVOKE ALL ON FUNCTION private.template_sheet_document(JSONB,JSONB,JSONB,TEXT[]),private.system_template_package(UUID,TEXT,TEXT),
    private.system_template_summary(private.system_templates,private.system_template_versions) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.read_managed_system_template(UUID),
    public.save_managed_system_template(UUID,TEXT,INTEGER,TEXT,TEXT,TEXT),public.list_system_templates(INTEGER),
    public.read_system_template_version(UUID,INTEGER),public.clone_system_template(UUID,INTEGER,UUID,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_managed_system_template(UUID),
    public.save_managed_system_template(UUID,TEXT,INTEGER,TEXT,TEXT,TEXT),public.list_system_templates(INTEGER),
    public.read_system_template_version(UUID,INTEGER),public.clone_system_template(UUID,INTEGER,UUID,TEXT) TO authenticated;

COMMIT;
