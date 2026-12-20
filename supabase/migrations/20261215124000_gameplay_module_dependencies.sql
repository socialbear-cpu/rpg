BEGIN;

CREATE FUNCTION private.gameplay_module_defaults() RETURNS JSONB
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT '{"resources":true,"abilities":true,"effects":true,"combat":true,"npcs":true,"missions":true}'::JSONB;
$$;

CREATE OR REPLACE FUNCTION private.valid_system_modules(flags JSONB) RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
    base TEXT[] := ARRAY['inventory','economy','store','trading','experience','daily_rewards','events','community'];
BEGIN
    IF jsonb_typeof(flags) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
    RETURN flags ?& base
        AND flags-(base||ARRAY['resources','abilities','effects','combat','npcs','missions'])='{}'
        AND NOT EXISTS (SELECT FROM jsonb_each(flags) entry WHERE jsonb_typeof(entry.value)<>'boolean');
END;
$$;

ALTER TABLE public.game_systems ALTER COLUMN modules SET DEFAULT
    '{"inventory":true,"economy":true,"store":true,"trading":true,"experience":true,"daily_rewards":true,"events":true,"community":true,
    "resources":true,"abilities":true,"effects":true,"combat":true,"npcs":true,"missions":true}'::JSONB;
UPDATE public.game_systems SET modules=private.gameplay_module_defaults()||modules;

CREATE FUNCTION private.sheet_module_requirements(definition JSONB) RETURNS TEXT[]
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT ARRAY(
        SELECT module FROM (VALUES
            ('resources',COALESCE(jsonb_array_length(definition->'resources'),0)>0),
            ('abilities',COALESCE(jsonb_array_length(definition->'abilities'),0)>0),
            ('effects',COALESCE(jsonb_array_length(definition->'effects'),0)>0),
            ('combat',EXISTS (SELECT FROM jsonb_array_elements(definition->'effects') e WHERE e ? 'combat_duration'))
        ) required(module,in_use) WHERE in_use
    );
$$;

ALTER FUNCTION private.system_modules_preview(UUID,JSONB) RENAME TO system_modules_preview_legacy;
CREATE FUNCTION private.system_modules_preview(p_system UUID,flags JSONB) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
    target JSONB := private.gameplay_module_defaults()||flags;
    baseline JSONB := private.system_modules_preview_legacy(p_system,target);
    reasons JSONB := baseline->'reasons';
    encounters INTEGER;
    instances INTEGER;
    missions INTEGER;
    polls INTEGER;
    reviews INTEGER;
    sheet_requirements TEXT[];
    requirement TEXT;
    mission_dependencies TEXT[];
BEGIN
    WITH playing AS MATERIALIZED (
        SELECT e.id FROM private.room_encounters e JOIN public.chats c ON c.id=e.chat_id
        WHERE c.game_system_id=p_system AND e.status IN ('active','paused')
    ) SELECT (SELECT count(*) FROM playing),
        (SELECT count(*) FROM private.entity_instances i JOIN playing p ON p.id=i.encounter_id WHERE NOT i.archived)
    INTO encounters,instances;
    SELECT count(*) INTO missions FROM private.mission_runs r
    WHERE r.game_system_id=p_system AND r.state IN ('accepted','in_progress','awaiting_review')
        AND (r.deadline IS NULL OR r.deadline>statement_timestamp());
    SELECT count(*) INTO polls FROM private.community_polls WHERE game_system_id=p_system AND state='open';
    SELECT count(*) INTO reviews FROM private.character_milestone_choices m JOIN public.characters c ON c.id=m.character_id
    WHERE c.game_system_id=p_system AND c.status='active' AND m.status='pending';
    IF encounters>0 AND NOT (target->>'combat')::BOOLEAN THEN
        reasons := reasons||jsonb_build_array('Encerre os encontros ativos ou pausados antes de desativar Combate.');
    END IF;
    IF instances>0 AND NOT (target->>'npcs')::BOOLEAN THEN
        reasons := reasons||jsonb_build_array('Encerre os encontros ou arquive os NPCs e criaturas ativos antes de desativar NPCs.');
    END IF;
    IF missions>0 AND NOT (target->>'missions')::BOOLEAN THEN
        reasons := reasons||jsonb_build_array('Resolva ou cancele as execuções abertas antes de desativar Missões.');
    END IF;
    IF polls>0 AND NOT (target->>'community')::BOOLEAN THEN
        reasons := reasons||jsonb_build_array('Encerre as votações abertas antes de desativar Comunidade.');
    END IF;
    IF reviews>0 AND NOT (target->>'experience')::BOOLEAN THEN
        reasons := reasons||jsonb_build_array('Resolva as revisões de marcos pendentes antes de desativar Experiência e progressão.');
    END IF;

    SELECT ARRAY(SELECT DISTINCT module FROM (
        SELECT published_id AS id FROM private.sheet_editorial_state WHERE game_system_id=p_system
        UNION SELECT sheet_publication_id FROM public.characters WHERE game_system_id=p_system AND status='active'
    ) used JOIN private.sheet_publications p ON p.id=used.id AND p.game_system_id=p_system
    CROSS JOIN LATERAL unnest(private.sheet_module_requirements(p.definition)) module
    WHERE NOT (target->>module)::BOOLEAN) INTO sheet_requirements;
    FOREACH requirement IN ARRAY sheet_requirements LOOP
        reasons := reasons||jsonb_build_array(CASE requirement
            WHEN 'resources' THEN 'A ficha publicada ou em uso exige Recursos.'
            WHEN 'abilities' THEN 'A ficha publicada ou em uso exige Habilidades.'
            WHEN 'effects' THEN 'A ficha publicada ou em uso exige Efeitos.'
            WHEN 'combat' THEN 'A ficha publicada ou em uso tem efeitos com duração por turnos ou rodadas e exige Combate.'
        END);
    END LOOP;

    WITH relevant AS (
        SELECT m.reward_plan AS plan,m.objectives,m.session_id,m.npc_id
        FROM private.missions m WHERE m.game_system_id=p_system AND m.active AND (target->>'missions')::BOOLEAN
            AND (m.deadline IS NULL OR m.deadline>statement_timestamp())
        UNION ALL
        SELECT r.reward_snapshot,r.objectives,r.required_session_id,NULL
        FROM private.mission_runs r WHERE r.game_system_id=p_system AND r.state IN ('accepted','in_progress','awaiting_review')
            AND (r.deadline IS NULL OR r.deadline>statement_timestamp())
    )
    SELECT ARRAY(SELECT DISTINCT module FROM relevant
        CROSS JOIN LATERAL (VALUES
            ('inventory',plan->>'item_id' IS NOT NULL),
            ('economy',COALESCE((plan->>'currency_amount')::NUMERIC,0)>0),
            ('experience',plan->>'xp_source_id' IS NOT NULL),
            ('abilities',plan->>'ability_key' IS NOT NULL),
            ('events',session_id IS NOT NULL OR objectives @> '[{"source":"attendance"}]'),
            ('npcs',npc_id IS NOT NULL)
        ) required(module,in_use) WHERE in_use AND NOT (target->>module)::BOOLEAN) INTO mission_dependencies;
    FOREACH requirement IN ARRAY mission_dependencies LOOP
        reasons := reasons||jsonb_build_array(CASE requirement
            WHEN 'inventory' THEN 'As recompensas de missões exigem Inventário.'
            WHEN 'economy' THEN 'As recompensas de missões exigem Economia.'
            WHEN 'experience' THEN 'As recompensas de missões exigem Experiência e progressão.'
            WHEN 'abilities' THEN 'As recompensas de missões exigem Habilidades.'
            WHEN 'events' THEN 'Missões com sessão ou presença validada exigem Eventos.'
            WHEN 'npcs' THEN 'Missões com NPC associado exigem NPCs e criaturas.'
        END);
    END LOOP;

    IF (target->>'inventory')::BOOLEAN AND NOT (target->>'abilities')::BOOLEAN AND EXISTS (
        SELECT FROM public.items WHERE game_system_id=p_system AND NOT is_archived
            AND (grants_ability_id IS NOT NULL OR item_rules#>'{consumable,grant_ability}' IS NOT NULL)
    ) THEN reasons := reasons||jsonb_build_array('Os itens disponíveis que concedem habilidades exigem Habilidades.'); END IF;
    RETURN jsonb_build_object('blocked',jsonb_array_length(reasons)>0,'reasons',reasons,
        'counts',(baseline->'counts')||jsonb_build_object('active_encounters',encounters,'active_npcs',instances,
            'active_missions',missions,'open_polls',polls,'pending_milestones',reviews));
END;
$$;

DO $$
DECLARE
    definition TEXT := pg_get_functiondef('public.manage_system_modules(text,uuid,jsonb)'::regprocedure);
    marker TEXT := 'flags:=p_payload->''modules'';';
BEGIN
    IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'Unable to bind module settings'; END IF;
    EXECUTE replace(definition,marker,'flags:=system.modules||(p_payload->''modules'');');
END;
$$;

CREATE FUNCTION private.guard_gameplay_module_flags() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
    IF TG_OP='UPDATE' THEN NEW.modules:=OLD.modules||NEW.modules; END IF;
    NEW.modules:=private.gameplay_module_defaults()||NEW.modules;
    IF (private.system_modules_preview(NEW.id,NEW.modules)->>'blocked')::BOOLEAN THEN
        RAISE EXCEPTION 'SYSTEM_MODULE_DISABLED' USING ERRCODE='P0001';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER guard_gameplay_module_flags BEFORE INSERT OR UPDATE OF modules ON public.game_systems
FOR EACH ROW EXECUTE FUNCTION private.guard_gameplay_module_flags();

CREATE FUNCTION private.guard_sheet_gameplay_modules() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    effective JSONB;
    definition JSONB;
BEGIN
    IF TG_TABLE_NAME='sheet_publications' THEN definition:=NEW.definition;
    ELSE
        IF NEW.status<>'active' THEN RETURN NEW; END IF;
        SELECT p.definition INTO definition FROM private.sheet_publications p
        WHERE p.id=NEW.sheet_publication_id AND p.game_system_id=NEW.game_system_id;
    END IF;
    SELECT modules INTO effective FROM public.game_systems WHERE id=NEW.game_system_id FOR SHARE;
    IF EXISTS (SELECT FROM unnest(private.sheet_module_requirements(definition)) module WHERE (effective->>module)::BOOLEAN IS FALSE)
        THEN RAISE EXCEPTION 'SYSTEM_MODULE_DISABLED' USING ERRCODE='P0001'; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER guard_sheet_gameplay_modules BEFORE INSERT ON private.sheet_publications
FOR EACH ROW EXECUTE FUNCTION private.guard_sheet_gameplay_modules();
CREATE TRIGGER guard_sheet_gameplay_modules BEFORE INSERT OR UPDATE OF status ON public.characters
FOR EACH ROW EXECUTE FUNCTION private.guard_sheet_gameplay_modules();
CREATE TRIGGER guard_mission_gameplay_modules AFTER INSERT OR UPDATE OF reward_plan,active,deadline,objectives,session_id,npc_id ON private.missions
FOR EACH ROW EXECUTE FUNCTION private.guard_module_configuration();
CREATE TRIGGER guard_item_gameplay_modules AFTER INSERT OR UPDATE OF grants_ability_id,item_rules,is_archived ON public.items
FOR EACH ROW WHEN (NEW.grants_ability_id IS NOT NULL OR NEW.item_rules#>'{consumable,grant_ability}' IS NOT NULL)
EXECUTE FUNCTION private.guard_module_configuration();

CREATE OR REPLACE FUNCTION private.mission_reward_modules(p_system UUID,p_plan JSONB) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT (COALESCE((p_plan->>'currency_amount')::NUMERIC,0)=0 OR private.system_module_enabled(p_system,'economy'))
        AND (p_plan->>'item_id' IS NULL OR private.system_module_enabled(p_system,'inventory'))
        AND (p_plan->>'xp_source_id' IS NULL OR private.system_module_enabled(p_system,'experience'))
        AND (p_plan->>'ability_key' IS NULL OR private.system_module_enabled(p_system,'abilities'));
$$;

-- Insert checks at the authorization/locking boundaries of the existing operations.
DO $$
DECLARE
    change RECORD;
    definition TEXT;
BEGIN
    FOR change IN SELECT * FROM (VALUES
        ('public.save_system_mission(uuid,jsonb)', '    IF jsonb_typeof(p_input) IS DISTINCT FROM ''object''',
            '    PERFORM private.require_system_module(p_system,''missions'',false);'),
        ('public.configure_mission_rewards(uuid,uuid,jsonb)', '    IF jsonb_typeof(p_input) IS DISTINCT FROM ''object''',
            '    PERFORM private.require_system_module(p_system,''missions'',false);'),
        ('public.transition_system_mission(uuid,text,uuid,uuid,uuid,integer)', '    IF p_action IS NULL OR p_action NOT IN',
            '    PERFORM private.require_system_module(p_system,''missions'',false);'),
        ('public.read_system_missions(uuid,uuid)', E'    ELSIF NOT EXISTS (\n        SELECT FROM public.characters',
            '    ELSIF NOT private.system_module_enabled(p_system,''missions'') THEN PERFORM private.require_system_module(p_system,''missions'',false);'),
        ('private.progress_mission_runs(uuid,text,text,uuid,timestamptz,boolean)', '    FOR attempt IN',
            E'    PERFORM 1 FROM public.game_systems WHERE id=subject.game_system_id FOR SHARE;\n    IF NOT private.system_module_enabled(subject.game_system_id,''missions'') THEN RETURN; END IF;'),
        ('private.change_room_entities(uuid,uuid,text,jsonb)', '    IF p_action = ''spawn_entities'' THEN',
            '    PERFORM private.require_system_module(p_system,''npcs'',false);'),
        ('public.manage_entity_library(uuid,text,uuid,jsonb)', '    IF p_action IS NULL OR p_action NOT IN (''create'', ''update'')',
            '    PERFORM private.require_system_module(p_system,''npcs'',false);'),
        ('public.character_effect_state(uuid,uuid,text,boolean,bigint)', '    expiry_blocked :=',
            '    IF p_key IS NOT NULL THEN PERFORM private.require_system_module(p_system,''effects'',false); END IF;'),
        ('public.character_sheet_abilities(uuid,uuid,text,boolean)', '        IF NOT private.set_character_ability_grant',
            '        PERFORM private.require_system_module(p_system,''abilities'',false);'),
        ('private.apply_character_resource(uuid,uuid,text,text,integer,bigint)', '    expiry_ok :=',
            '    PERFORM private.require_system_module(p_system,''resources'',false);'),
        ('private.system_progression(text,uuid,jsonb)', ' SELECT * INTO head FROM private.game_system_progression',
            ' IF p_action=''publish'' THEN PERFORM private.require_system_module(p_system,''experience'',false); END IF;'),
        ('public.character_progression_events(uuid,uuid,text,jsonb)', '    IF p_action=''credit'' THEN',
            '    IF p_action<>''status'' THEN PERFORM private.require_system_module(p_system,''experience'',false); END IF;')
    ) edits(signature,marker,guard) LOOP
        definition:=pg_get_functiondef(change.signature::regprocedure);
        IF strpos(definition,change.marker)=0 THEN RAISE EXCEPTION 'Missing module gate for %',change.signature; END IF;
        EXECUTE replace(definition,change.marker,change.guard||E'\n'||change.marker);
    END LOOP;
END;
$$;

DO $$
DECLARE
    body TEXT := pg_get_functiondef('private.validate_template_package(jsonb)'::regprocedure);
    marker TEXT := '    FOR entry IN SELECT value FROM jsonb_array_elements(catalog->''taxonomy'') LOOP';
BEGIN
    IF strpos(body,marker)=0 THEN RAISE EXCEPTION 'Missing import dependency boundary'; END IF;
    EXECUTE replace(body,marker,$sql$
    IF EXISTS (
        SELECT FROM unnest(private.sheet_module_requirements(definition)) module WHERE (settings->'modules'->>module)::BOOLEAN IS FALSE
    ) OR (COALESCE((settings#>>'{modules,inventory}')::BOOLEAN,false) AND (settings#>>'{modules,abilities}')::BOOLEAN IS FALSE
        AND EXISTS (SELECT FROM jsonb_array_elements(catalog->'items') i
            WHERE i->>'grants_ability' IS NOT NULL OR i#>'{item_rules,consumable,grant_ability}' IS NOT NULL))
        THEN RETURN 'incompatible'; END IF;
$sql$||marker);
END;
$$;

DO $$
DECLARE
    body TEXT;
    marker TEXT;
BEGIN
    body:=pg_get_functiondef('public.manage_room_encounter(uuid,uuid,text,jsonb)'::regprocedure);
    marker:='        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;';
    IF strpos(body,marker)=0 THEN RAISE EXCEPTION 'Missing encounter lock'; END IF;
    body:=replace(body,marker,marker||E'\n        PERFORM private.require_system_module(p_system,''combat'',false);');
    marker:='    IF p_action = ''read'' AND';
    IF strpos(body,marker)=0 THEN RAISE EXCEPTION 'Missing encounter read boundary'; END IF;
    body:=replace(body,marker,$sql$
    IF p_action='read' AND NOT private.can_manage_chat(p_room) THEN
        PERFORM private.require_system_module(p_system,'combat',false);
    END IF;
$sql$||marker);
    marker:='    IF v_entity_master AND (v_state->>''status'') IN (''active'',''paused'') THEN';
    IF strpos(body,marker)=0 THEN RAISE EXCEPTION 'Missing encounter entity projection'; END IF;
    EXECUTE replace(body,marker,replace(marker,'v_entity_master AND','v_entity_master AND private.system_module_enabled(p_system,''npcs'') AND'));

    body:=pg_get_functiondef('public.manage_entity_library(uuid,text,uuid,jsonb)'::regprocedure);
    marker:='    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR NO KEY UPDATE;';
    IF strpos(body,marker)=0 THEN RAISE EXCEPTION 'Missing library lock'; END IF;
    body:=replace(body,marker,marker||E'\n    PERFORM private.require_system_module(p_system,''npcs'',false);');
    marker:='    master := member_role = ''owner'';';
    IF strpos(body,marker)=0 THEN RAISE EXCEPTION 'Missing library read authorization'; END IF;
    EXECUTE replace(body,marker,marker||E'\n    IF NOT master THEN PERFORM private.require_system_module(p_system,''npcs'',false); END IF;');

    body:=pg_get_functiondef('public.read_locality_campaign(uuid,uuid,uuid,uuid)'::regprocedure);
    IF strpos(body,'AND kind=''npc'' AND visibility=')=0 OR strpos(body,'WHERE e.chat_id=p_room')=0
        OR strpos(body,'WHERE m.game_system_id=p_system AND COALESCE')=0 THEN RAISE EXCEPTION 'Missing locality module projection'; END IF;
    body:=replace(body,'AND kind=''npc'' AND visibility=', 'AND private.system_module_enabled(p_system,''npcs'') AND kind=''npc'' AND visibility=');
    body:=replace(body,'WHERE e.chat_id=p_room', 'WHERE e.chat_id=p_room AND private.system_module_enabled(p_system,''combat'')');
    body:=replace(body,'WHERE m.game_system_id=p_system AND COALESCE', 'WHERE m.game_system_id=p_system AND private.system_module_enabled(p_system,''missions'') AND COALESCE');
    body:=replace(body,'WHERE game_system_id=p_system AND location_id=p_room AND status',
        'WHERE game_system_id=p_system AND location_id=p_room AND private.system_module_enabled(p_system,''events'') AND status');
    EXECUTE replace(body,'    IF p_session IS NOT NULL THEN', $sql$
    IF p_session IS NOT NULL AND NOT private.system_module_enabled(p_system,'events') THEN RETURN '{"status":"not_found"}'; END IF;
    IF p_session IS NOT NULL THEN$sql$);
END;
$$;

-- An older package omitted the new flags, which is equivalent to using their defaults.
CREATE OR REPLACE FUNCTION private.template_version_changes(p_from JSONB,p_to JSONB) RETURNS TEXT[]
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT ARRAY(SELECT section FROM unnest(ARRAY['metadata','sheet','progression','catalog','settings','dependencies']) section
        WHERE CASE WHEN section='settings' THEN
            jsonb_set(p_from->'settings','{modules}',private.gameplay_module_defaults()||(p_from#>'{settings,modules}'))
            IS DISTINCT FROM jsonb_set(p_to->'settings','{modules}',private.gameplay_module_defaults()||(p_to#>'{settings,modules}'))
        ELSE p_from->section IS DISTINCT FROM p_to->section END);
$$;

REVOKE ALL ON FUNCTION private.gameplay_module_defaults(),private.sheet_module_requirements(JSONB),
    private.system_modules_preview(UUID,JSONB),private.system_modules_preview_legacy(UUID,JSONB),
    private.guard_gameplay_module_flags(),private.guard_sheet_gameplay_modules() FROM PUBLIC,anon,authenticated;

COMMIT;
