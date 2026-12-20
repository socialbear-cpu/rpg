BEGIN;

CREATE FUNCTION private.has_campaign_role(p_system UUID,p_roles TEXT[]) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
    SELECT EXISTS (
        SELECT FROM public.game_system_memberships
        WHERE game_system_id=p_system AND user_id=private.system_lobby_user_id()
            AND status='active' AND role=ANY(p_roles)
    );
$$;

-- Platform operations retain their own role check. Narrative and editorial privileges require a campaign role.
DO $$
DECLARE
    signature TEXT;
    definition TEXT;
BEGIN
    FOREACH signature IN ARRAY ARRAY[
        'public.manage_system_modules(text,uuid,jsonb)',
        'public.manage_character_sheet(text,uuid,uuid,jsonb)',
        'private.system_progression(text,uuid,jsonb)',
        'public.get_character_sheet_version(uuid,uuid)',
        'public.set_character_sheet_field(uuid,uuid,text,jsonb,bigint)',
        'private.apply_character_resource(uuid,uuid,text,text,integer,bigint)',
        'public.character_effect_state(uuid,uuid,text,boolean,bigint)',
        'public.character_sheet_abilities(uuid,uuid,text,boolean)',
        'public.character_progression_events(uuid,uuid,text,jsonb)',
        'public.emit_character_rule_event(uuid,uuid,text,uuid)',
        'public.character_creation_requests(uuid,uuid,text)',
        'public.create_sheet_character(uuid,text,jsonb,text)',
        'public.manage_system_event(text,uuid,uuid,jsonb)',
        'public.manage_event_participation(text,uuid,uuid,jsonb)',
        'public.manage_event_rewards(text,uuid,uuid,jsonb)',
        'private.event_locality_json(uuid,uuid)',
        'public.manage_system_publications(text,uuid,uuid,jsonb)',
        'public.manage_community_participation(text,uuid,uuid,jsonb)'
    ] LOOP
        definition:=pg_get_functiondef(signature::regprocedure);
        IF strpos(definition,'private.has_system_role(')=0 THEN RAISE EXCEPTION 'Missing campaign role boundary in %',signature; END IF;
        EXECUTE replace(definition,'private.has_system_role(','private.has_campaign_role(');
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION private.room_encounter_candidates(p_system UUID,p_room UUID)
RETURNS TABLE (character_id UUID,character_name TEXT)
LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT c.id,c.character_name::TEXT
    FROM public.chat_members m JOIN public.characters c ON c.id=m.character_id
    JOIN public.users u ON u.id=c.user_id AND u.is_active
    WHERE m.chat_id=p_room AND c.game_system_id=p_system AND c.status='active'
        AND private.system_entry_allowed(p_system,c.user_id)
        AND private.chat_permission_for_actor(p_room,'view',c.user_id);
$$;

-- Only typed administrative metadata is added to the existing redaction policy.
DO $$
DECLARE
    snapshot TEXT := pg_get_functiondef('private.safe_audit_snapshot(jsonb)'::regprocedure);
    changes TEXT := pg_get_functiondef('private.safe_audit_changes(jsonb)'::regprocedure);
    versioned_fields TEXT := '''version'',''schema_version'',''field_key'',''resource_key'',''ability_key'',''effect_key'','
        ||'''parent_id'',''visibility'',''entry_mode'',''secret'',''combat_mode'',''initiative_mode'',''completion_mode'',''minimum_level''';
    mode_anchor TEXT := '  ELSIF entry.key=''role'' THEN';
    fields_anchor TEXT := 'name=ANY(ARRAY[''id''';
BEGIN
    IF strpos(snapshot,mode_anchor)=0 OR strpos(snapshot,'''pending_recipient'');')=0 OR strpos(changes,fields_anchor)=0
        THEN RAISE EXCEPTION 'Missing audit redaction boundaries'; END IF;
    snapshot:=replace(snapshot,'''pending_recipient'');','''pending_recipient'',''awaiting_review'',''completed'',''failed'',''paused'',''ended'');');
    snapshot:=replace(snapshot,mode_anchor,$sql$
  ELSIF entry.key IN ('version','schema_version','minimum_level') THEN
   valid:=entry.value='null'::JSONB OR (jsonb_typeof(entry.value)='number' AND value ~ '^[1-9][0-9]{0,9}$');
  ELSIF entry.key IN ('field_key','resource_key','ability_key','effect_key') THEN
   valid:=jsonb_typeof(entry.value)='string' AND value ~ '^[a-z][a-z0-9_]{0,39}$';
  ELSIF entry.key='parent_id' THEN
   valid:=entry.value='null'::JSONB OR (jsonb_typeof(entry.value)='string' AND value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
  ELSIF entry.key='secret' THEN valid:=jsonb_typeof(entry.value)='boolean';
  ELSIF entry.key='visibility' THEN valid:=value IN ('public','private','members','staff','assigned','master');
  ELSIF entry.key='entry_mode' THEN valid:=value IN ('free','connected');
  ELSIF entry.key='combat_mode' THEN valid:=value IN ('free','rounds','turns');
  ELSIF entry.key='initiative_mode' THEN valid:=value IN ('none','fixed','variable');
  ELSIF entry.key='completion_mode' THEN valid:=value IN ('approval','automatic');
$sql$||mode_anchor);
    EXECUTE snapshot;
    EXECUTE replace(changes,fields_anchor,fields_anchor||','||versioned_fields||',''subject_user_id''');
END;
$$;

CREATE FUNCTION private.capture_campaign_audit() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    old_data JSONB;
    new_data JSONB;
    row_data JSONB;
    scope UUID;
    resource UUID;
    actor_subject UUID;
    action_name TEXT;
    category TEXT;
    encounter private.room_encounters;
    before_doc JSONB;
    after_doc JSONB;
BEGIN
    IF private.system_lobby_user_id() IS NULL THEN RETURN NULL; END IF;
    IF TG_OP<>'INSERT' THEN old_data:=to_jsonb(OLD); END IF;
    IF TG_OP<>'DELETE' THEN new_data:=to_jsonb(NEW); END IF;
    row_data:=COALESCE(new_data,old_data);

    CASE TG_TABLE_NAME
    WHEN 'room_encounter_events' THEN
        IF NEW.action='advance_combat' THEN RETURN NULL; END IF;
        SELECT * INTO encounter FROM private.room_encounters WHERE id=NEW.encounter_id;
        SELECT game_system_id INTO scope FROM public.chats WHERE id=encounter.chat_id;
        SELECT user_id INTO actor_subject FROM public.characters WHERE id=NEW.character_id AND game_system_id=scope;
        category:='encounter';
        action_name:='encounter_'||NEW.action;
        resource:=NEW.encounter_id;
        IF NEW.revision>1 THEN before_doc:=jsonb_build_object('revision',NEW.revision-1); END IF;
        after_doc:=jsonb_build_object('chat_id',encounter.chat_id,'character_id',NEW.character_id,
            'revision',NEW.revision,'status',encounter.status,'combat_mode',encounter.combat_mode,'initiative_mode',encounter.initiative_mode);
    WHEN 'character_sheet_ability_grants' THEN
        IF row_data->>'source'<>'administrative' THEN RETURN NULL; END IF;
        resource:=(row_data->>'character_id')::UUID;
        SELECT game_system_id,user_id INTO scope,actor_subject FROM public.characters WHERE id=resource;
        category:='character';
        action_name:=CASE WHEN TG_OP='DELETE' THEN 'revoke_character_ability' ELSE 'grant_character_ability' END;
        before_doc:=jsonb_build_object('is_active',TG_OP<>'INSERT');
        after_doc:=jsonb_build_object('ability_key',row_data->'ability_key','is_active',TG_OP<>'DELETE','expires_at',new_data->'expires_at');
    WHEN 'character_resource_history' THEN
        IF NEW.operation<>'adjust' THEN RETURN NULL; END IF;
        resource:=NEW.character_id;
        SELECT game_system_id,user_id INTO scope,actor_subject FROM public.characters WHERE id=resource;
        IF NOT private.has_campaign_role(scope,ARRAY['owner']) THEN RETURN NULL; END IF;
        category:='character'; action_name:='adjust_character_resource';
        before_doc:=jsonb_build_object('revision',NEW.revision-1);
        after_doc:=jsonb_build_object('resource_key',NEW.resource_key,'revision',NEW.revision);
    WHEN 'progression_credit_requests' THEN
        resource:=NEW.character_id;
        SELECT game_system_id,user_id INTO scope,actor_subject FROM public.characters WHERE id=resource;
        category:='progression'; action_name:='credit_character_progression';
        after_doc:=jsonb_build_object('xp_source_id',NEW.source_id,'award_amount',NEW.amount);
    WHEN 'character_milestone_choices' THEN
        IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NULL; END IF;
        resource:=NEW.character_id;
        SELECT game_system_id,user_id INTO scope,actor_subject FROM public.characters WHERE id=resource;
        category:='progression'; action_name:='review_character_milestone';
        before_doc:=jsonb_build_object('status',OLD.status);
        after_doc:=jsonb_build_object('status',CASE WHEN NEW.status='granted' THEN 'approved' ELSE NEW.status END);
    WHEN 'character_creation_requests' THEN
        IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NULL; END IF;
        scope:=NEW.game_system_id; resource:=NEW.id; actor_subject:=NEW.user_id;
        category:='character'; action_name:='review_character_creation';
        before_doc:=jsonb_build_object('status',OLD.status);
        after_doc:=jsonb_build_object('status',NEW.status,'published_id',NEW.publication_id);
    WHEN 'mission_runs' THEN
        -- Manual resolution already has its own audit event and automatic rewards keep their own receipts.
        IF NEW.state<>'completed' OR OLD.state NOT IN ('accepted','in_progress') THEN RETURN NULL; END IF;
        scope:=NEW.game_system_id; resource:=NEW.id; category:='mission_run'; action_name:='complete_mission_automatically';
        before_doc:=jsonb_build_object('state',OLD.state,'revision',OLD.revision);
        after_doc:=jsonb_build_object('state',NEW.state,'revision',NEW.revision);
    WHEN 'system_template_imports','system_template_clones' THEN
        IF OLD.system_id IS NOT NULL OR NEW.system_id IS NULL THEN RETURN NULL; END IF;
        scope:=NEW.system_id; resource:=NEW.system_id; category:='system_template';
        IF TG_TABLE_NAME='system_template_imports' THEN
            action_name:='import_system_template';
            after_doc:='{"schema_version":1}';
        ELSE
            action_name:='clone_system_template';
            after_doc:=jsonb_build_object('schema_version',1,'version',new_data->'version');
        END IF;
    ELSE RETURN NULL;
    END CASE;
    IF scope IS NOT NULL THEN
        PERFORM private.write_system_audit(scope,action_name,category,resource,before_doc,after_doc,actor_subject);
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER zz_capture_campaign_audit AFTER INSERT ON private.room_encounter_events
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER INSERT OR UPDATE OR DELETE ON private.character_sheet_ability_grants
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER INSERT ON private.character_resource_history
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER INSERT ON private.progression_credit_requests
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER UPDATE OF status ON private.character_milestone_choices
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER UPDATE OF status ON private.character_creation_requests
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER UPDATE OF state ON private.mission_runs
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER UPDATE OF system_id ON private.system_template_imports
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();
CREATE TRIGGER zz_capture_campaign_audit AFTER UPDATE OF system_id ON private.system_template_clones
FOR EACH ROW EXECUTE FUNCTION private.capture_campaign_audit();

DO $$
DECLARE
    definition TEXT;
    marker TEXT;
BEGIN
    definition:=pg_get_functiondef('public.set_character_sheet_field(uuid,uuid,text,jsonb,bigint)'::regprocedure);
    marker:=E'        RETURNING sheet_revision INTO next_revision;';
    IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'Missing manual field audit boundary'; END IF;
    EXECUTE replace(definition,marker,marker||$sql$
        IF writer='master' AND next_revision<>p_revision THEN
            PERFORM private.write_system_audit(p_system,'edit_character_field','character',p_character,
                jsonb_build_object('revision',p_revision),jsonb_build_object('revision',next_revision,'field_key',p_key),target.user_id);
        END IF;
$sql$);
    definition:=pg_get_functiondef('public.character_effect_state(uuid,uuid,text,boolean,bigint)'::regprocedure);
    marker:='                UPDATE public.characters SET attributes = attributes WHERE id = p_character;';
    IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'Missing manual effect audit boundary'; END IF;
    EXECUTE replace(definition,marker,marker||$sql$
                PERFORM private.write_system_audit(p_system,'set_character_effect','character',p_character,
                    jsonb_build_object('revision',revision,'is_active',active),
                    jsonb_build_object('revision',revision+1,'is_active',p_active,'effect_key',p_key),
                    (SELECT user_id FROM public.characters WHERE id=p_character AND game_system_id=p_system));
$sql$);
    definition:=pg_get_functiondef('public.save_locality_navigation(uuid,uuid,jsonb)'::regprocedure);
    marker:='        jsonb_build_object(''revision'',expected),jsonb_build_object(''revision'',result_revision));';
    IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'Missing locality navigation audit boundary'; END IF;
    EXECUTE replace(definition,marker,$sql$
        CASE WHEN expected=0 THEN NULL ELSE jsonb_build_object('revision',expected,'parent_id',entry.parent_id,
            'secret',entry.secret,'entry_mode',entry.entry_mode,'minimum_level',entry.minimum_level) END,
        jsonb_build_object('revision',result_revision,'parent_id',parent_value,'secret',p_input->'secret',
            'entry_mode',p_input->'entry_mode','minimum_level',level_value));
$sql$);
    definition:=pg_get_functiondef('public.configure_mission_rewards(uuid,uuid,jsonb)'::regprocedure);
    marker:='        jsonb_build_object(''revision'',revision_expected),jsonb_build_object(''revision'',revision_value));';
    IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'Missing mission reward audit boundary'; END IF;
    EXECUTE replace(definition,marker,$sql$
        jsonb_build_object('revision',revision_expected,'completion_mode',entry.completion_mode),
        jsonb_build_object('revision',revision_value,'completion_mode',mode_value));
$sql$);
    definition:=pg_get_functiondef('public.manage_entity_library(uuid,text,uuid,jsonb)'::regprocedure);
    marker:='p_action || ''_entity_template'', ''administration'', entity.id';
    IF strpos(definition,marker)=0 THEN RAISE EXCEPTION 'Missing entity template audit boundary'; END IF;
    EXECUTE replace(definition,marker,'p_action || ''_entity_template'', ''entity_template'', entity.id');
END;
$$;

CREATE OR REPLACE FUNCTION public.manage_system_audit(p_system UUID,p_query JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    page INTEGER;
    size INTEGER;
    actor UUID;
    subject UUID;
    resource UUID;
    kind TEXT;
    operation TEXT;
    from_date DATE;
    to_date DATE;
    data JSONB;
BEGIN
    IF NOT private.has_campaign_role(p_system,ARRAY['owner']) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF NOT EXISTS (SELECT FROM public.game_systems WHERE id=p_system) THEN RETURN '{"status":"not_found"}'; END IF;
    IF jsonb_typeof(p_query) IS DISTINCT FROM 'object'
        OR p_query-ARRAY['page','page_size','actor_user_id','subject_user_id','resource_id','resource_type','action','from','to']<>'{}'
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    page:=COALESCE((p_query->>'page')::INTEGER,1);
    size:=COALESCE((p_query->>'page_size')::INTEGER,20);
    actor:=(p_query->>'actor_user_id')::UUID;
    subject:=(p_query->>'subject_user_id')::UUID;
    resource:=(p_query->>'resource_id')::UUID;
    kind:=p_query->>'resource_type';
    operation:=p_query->>'action';
    from_date:=(p_query->>'from')::DATE;
    to_date:=(p_query->>'to')::DATE;
    IF page NOT BETWEEN 1 AND 100000 OR size NOT BETWEEN 1 AND 100
        OR (operation IS NOT NULL AND (length(operation)>64 OR operation !~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$'))
        OR (kind IS NOT NULL AND kind NOT IN ('system','invitation','member','locality','locality_permission','store_item','store_offer',
            'store_taxonomy','stock','experience','progression','sheet','event','publication','poll','suggestion','admission','daily_rewards',
            'administration','currency','storefront','mission','mission_run','system_template','encounter','character','entity_template'))
        OR (from_date IS NOT NULL AND to_date IS NOT NULL AND to_date<=from_date) THEN RETURN '{"status":"invalid_input"}'; END IF;
    WITH filtered AS (
        SELECT e.*,normalized.display_type FROM private.system_administration_events e
        CROSS JOIN LATERAL (SELECT CASE WHEN e.resource_type='administration' AND e.action IN ('create_entity_template','update_entity_template')
            THEN 'entity_template' ELSE COALESCE(e.resource_type,'administration') END AS display_type) normalized
        WHERE e.game_system_id=p_system AND (actor IS NULL OR e.actor_user_id=actor)
            AND (subject IS NULL OR e.subject_user_id=subject) AND (resource IS NULL OR e.resource_id=resource)
            AND (kind IS NULL OR normalized.display_type=kind) AND (operation IS NULL OR e.action=operation)
            AND (from_date IS NULL OR e.occurred_at>=(from_date::TIMESTAMP AT TIME ZONE 'UTC'))
            AND (to_date IS NULL OR e.occurred_at<(to_date::TIMESTAMP AT TIME ZONE 'UTC'))
    ), scoped AS (
        SELECT e.* FROM filtered e
        ORDER BY e.occurred_at DESC,e.id DESC LIMIT size OFFSET(page-1)*size
    )
    SELECT jsonb_build_object('entries',COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id',e.id::TEXT,'actor_user_id',e.actor_user_id,'actor_name',COALESCE(p.display_name,p.username),
        'subject_user_id',e.subject_user_id,'occurred_at',e.occurred_at,'action',e.action,
        'resource_type',e.display_type,'resource_id',e.resource_id,'format_version',e.format_version,
        'changes',CASE WHEN e.format_version=0 THEN NULL ELSE private.safe_audit_changes(e.changes) END
    ) ORDER BY e.occurred_at DESC,e.id DESC) FROM scoped e LEFT JOIN public.user_profiles p ON p.user_id=e.actor_user_id),'[]'),
        'total',(SELECT count(*) FROM filtered),'page',page,'page_size',size) INTO data;
    RETURN jsonb_build_object('status','ok','data',data);
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN
    RETURN '{"status":"invalid_input"}';
END;
$$;

REVOKE ALL ON FUNCTION private.has_campaign_role(UUID,TEXT[]),private.capture_campaign_audit() FROM PUBLIC,anon,authenticated;

COMMIT;
