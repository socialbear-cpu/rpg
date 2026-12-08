BEGIN;
ALTER TABLE private.system_administration_events ADD COLUMN resource_type TEXT,ADD COLUMN changes JSONB,ADD COLUMN format_version INTEGER NOT NULL DEFAULT 0,ADD COLUMN transaction_id XID8;
ALTER TABLE private.system_administration_events ALTER COLUMN format_version SET DEFAULT 1,ALTER COLUMN transaction_id SET DEFAULT pg_current_xact_id();
CREATE FUNCTION private.safe_audit_snapshot(data JSONB) RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE result JSONB:='{}';entry RECORD;value TEXT;valid BOOLEAN;BEGIN
 IF data IS NULL OR data='null'::jsonb THEN RETURN NULL;END IF;IF jsonb_typeof(data)<>'object' THEN RETURN result;END IF;
 FOR entry IN SELECT * FROM jsonb_each(data) LOOP
  valid:=false;value:=entry.value#>>'{}';
  IF entry.key=ANY(ARRAY['id','game_system_id','user_id','owner_user_id','subject_user_id','character_id','event_id','location_id','chat_id','item_id','xp_source_id','version_id','published_id','category_id','rarity_id','invitee_user_id','inviter_user_id','offer_id','product_id','target_user_id','requested_by','actor_user_id','series_id','source_id']) THEN valid:=entry.value='null'::jsonb OR(jsonb_typeof(entry.value)='string' AND value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
  ELSIF entry.key=ANY(ARRAY['revision','access_revision','modules_revision','quantity','currency_amount','award_amount','xp_per_level','weekday','price','stock_remaining','stock_quantity','promotional_price','delta','previous_stock','next_stock','capacity','max_players','sort_order','series_ordinal']) THEN valid:=jsonb_typeof(entry.value) IN ('number','null');
  ELSIF entry.key=ANY(ARRAY['is_active','is_available','is_enabled','registration_enabled','pinned','is_visible','is_archived','featured','can_view','can_enter','can_write','password_changed','password_configured','currency_changed','profile_changed','draft_changed','published_changed','definition_changed','rule_changed','daily_login_rewards_enabled']) THEN valid:=jsonb_typeof(entry.value) IN ('boolean','null');
  ELSIF entry.key=ANY(ARRAY['starts_at','ends_at','started_at','finished_at','cancelled_at','expires_at','revoked_at','promotion_starts_at','promotion_ends_at','published_at','opened_at','closed_at','frozen_at']) THEN
   IF entry.value='null'::jsonb THEN valid:=true;ELSIF jsonb_typeof(entry.value)='string' AND value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T' THEN BEGIN PERFORM value::timestamptz;valid:=true;EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN valid:=false;END;END IF;
  ELSIF entry.key='access_mode' THEN valid:=value IN ('public','password','invite_only','approval');
  ELSIF entry.key IN ('status','state','attendance') THEN valid:=value IN ('active','suspended','removed','scheduled','in_progress','finished','cancelled','pending','accepted','declined','expired','revoked','draft','published','archived','registered','unvalidated','present','absent','approved','rejected','open','closed','pending_owner_approval','pending_recipient');
  ELSIF entry.key='role' THEN valid:=value IN ('owner','mod','user','player');
  ELSIF entry.key='kind' THEN valid:=value IN ('locality','arena','table','voice','mural','rules','journal','chronicle','category','rarity');
  ELSIF entry.key='item_type' THEN valid:=value IN ('consumable','equipment','misc');
  ELSIF entry.key='source_type' THEN valid:=value IN ('daily_login','custom','mission','purchase','event_reward','chat_message','trade');
  ELSIF entry.key IN ('timezone','daily_login_timezone') THEN valid:=EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=value);
  ELSIF entry.key='modules' THEN valid:=private.valid_system_modules(entry.value);
  END IF;
  IF valid THEN result:=result||jsonb_build_object(entry.key,entry.value);END IF;
 END LOOP;RETURN result;
END $$;
CREATE FUNCTION private.safe_audit_changes(data JSONB) RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path='' AS $$ DECLARE fields JSONB:='[]';value JSONB;name TEXT;BEGIN
 IF data IS NULL OR data='null'::jsonb OR jsonb_typeof(data)<>'object' THEN RETURN NULL;END IF;
 IF jsonb_typeof(data->'fields_changed')='array' THEN FOR value IN SELECT * FROM jsonb_array_elements(data->'fields_changed') LOOP
  name:=value#>>'{}';IF name=ANY(ARRAY['id','user_id','owner_user_id','character_id','event_id','location_id','chat_id','item_id','xp_source_id','version_id','published_id','category_id','rarity_id','invitee_user_id','offer_id','product_id','series_id','revision','access_revision','modules_revision','quantity','currency_amount','award_amount','xp_per_level','weekday','price','stock_remaining','stock_quantity','promotional_price','delta','previous_stock','next_stock','capacity','max_players','sort_order','series_ordinal','is_active','is_available','is_enabled','registration_enabled','pinned','is_visible','is_archived','featured','can_view','can_enter','can_write','password_changed','password_configured','currency_changed','profile_changed','draft_changed','published_changed','definition_changed','rule_changed','daily_login_rewards_enabled','starts_at','ends_at','started_at','finished_at','cancelled_at','expires_at','revoked_at','promotion_starts_at','promotion_ends_at','published_at','opened_at','closed_at','frozen_at','access_mode','status','state','attendance','role','kind','item_type','source_type','timezone','daily_login_timezone','modules','name','description','title','body','content','draft','published','definition','rule','options','image_path','image_url','cover_image_path','cover_focus_x','cover_focus_y','tags','play_mode','response','message','attributes','currency_name','currency_image_url']) THEN fields:=fields||jsonb_build_array(name);END IF;
 END LOOP;END IF;
 RETURN jsonb_build_object('before',private.safe_audit_snapshot(data->'before'),'after',private.safe_audit_snapshot(data->'after'),'fields_changed',(SELECT COALESCE(jsonb_agg(DISTINCT v ORDER BY v),'[]'::jsonb) FROM jsonb_array_elements(fields)v));
END $$;
CREATE FUNCTION private.make_audit_changes(before_data JSONB,after_data JSONB) RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE old_safe JSONB:=private.safe_audit_snapshot(before_data);new_safe JSONB:=private.safe_audit_snapshot(after_data);old_result JSONB:='{}';new_result JSONB:='{}';fields JSONB:='[]';key TEXT;
BEGIN
 FOR key IN SELECT jsonb_object_keys(COALESCE(old_safe,'{}')||COALESCE(new_safe,'{}')) LOOP
  IF old_safe->key IS DISTINCT FROM new_safe->key THEN fields:=fields||jsonb_build_array(key);old_result:=old_result||jsonb_build_object(key,old_safe->key);new_result:=new_result||jsonb_build_object(key,new_safe->key);END IF;
 END LOOP;
 FOREACH key IN ARRAY ARRAY['name','description','title','body','content','draft','published','definition','rule','options','image_path','image_url','cover_image_path','cover_focus_x','cover_focus_y','tags','play_mode','response','message','attributes','currency_name','currency_image_url'] LOOP
  IF before_data->key IS DISTINCT FROM after_data->key THEN fields:=fields||jsonb_build_array(key);END IF;
 END LOOP;
 IF fields='[]'::jsonb THEN RETURN NULL;END IF;
 RETURN private.safe_audit_changes(jsonb_build_object('before',CASE WHEN before_data IS NULL THEN NULL ELSE old_result END,'after',CASE WHEN after_data IS NULL THEN NULL ELSE new_result END,'fields_changed',fields));
END $$;
CREATE FUNCTION private.prepare_system_audit_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous private.system_administration_events%ROWTYPE;combined JSONB;BEGIN
 IF NEW.format_version=0 THEN NEW.changes:=NULL;RETURN NEW;END IF;
 NEW.format_version:=1;NEW.transaction_id:=pg_current_xact_id();
 NEW.resource_type:=COALESCE(NEW.resource_type,CASE WHEN NEW.action IN ('save_access','save_modules') THEN 'system' WHEN NEW.action LIKE '%event%' THEN 'event' WHEN NEW.action LIKE '%member%' OR NEW.action='admit_system_user' THEN 'member' WHEN NEW.action LIKE '%location%' THEN 'locality' WHEN NEW.action LIKE '%progression%' THEN 'progression' WHEN NEW.action LIKE '%sheet%' THEN 'sheet' ELSE 'administration' END);
 NEW.changes:=private.safe_audit_changes(NEW.changes);
 IF NEW.changes IS NULL THEN
  IF NEW.action IN ('save_access','save_modules') THEN RETURN NULL;END IF;
  IF NEW.resource_id IS NOT NULL AND EXISTS(SELECT 1 FROM private.system_administration_events e WHERE e.game_system_id=NEW.game_system_id AND e.actor_user_id IS NOT DISTINCT FROM NEW.actor_user_id AND e.resource_id=NEW.resource_id AND e.transaction_id=NEW.transaction_id AND e.changes IS NOT NULL) THEN RETURN NULL;END IF;
  RETURN NEW;
 END IF;
 SELECT * INTO previous FROM private.system_administration_events e WHERE e.game_system_id=NEW.game_system_id AND e.actor_user_id IS NOT DISTINCT FROM NEW.actor_user_id AND e.subject_user_id IS NOT DISTINCT FROM NEW.subject_user_id AND e.resource_id=NEW.resource_id AND e.transaction_id=NEW.transaction_id AND e.resource_type=NEW.resource_type AND(e.action=NEW.action OR e.changes IS NULL OR(e.action='invite' AND NEW.action='update_invite')) ORDER BY e.id DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
  combined:=jsonb_build_object('before',CASE WHEN previous.changes IS NULL THEN NEW.changes->'before' ELSE previous.changes->'before' END,'after',NEW.changes->'after','fields_changed',COALESCE(previous.changes->'fields_changed','[]')||COALESCE(NEW.changes->'fields_changed','[]'));
  UPDATE private.system_administration_events SET changes=private.safe_audit_changes(combined),format_version=1 WHERE id=previous.id;RETURN NULL;
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER prepare_system_audit_event BEFORE INSERT ON private.system_administration_events FOR EACH ROW EXECUTE FUNCTION private.prepare_system_audit_event();
CREATE FUNCTION private.write_system_audit(p_system UUID,p_action TEXT,p_type TEXT,p_resource UUID,p_before JSONB,p_after JSONB,p_subject UUID DEFAULT NULL) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.system_lobby_user_id();details JSONB;BEGIN
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system) THEN RETURN;END IF;
 details:=private.make_audit_changes(p_before,p_after);IF details IS NULL THEN RETURN;END IF;
 INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_type,resource_id,changes) VALUES(p_system,actor,CASE WHEN EXISTS(SELECT 1 FROM public.users WHERE id=p_subject) THEN p_subject ELSE NULL END,p_action,p_type,p_resource,details);
END $$;
CREATE FUNCTION private.capture_system_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_data JSONB;new_data JSONB;row_data JSONB;sys UUID;resource UUID;subject UUID;kind TEXT;action TEXT;before_doc JSONB;after_doc JSONB;BEGIN
 IF private.system_lobby_user_id() IS NULL THEN RETURN NULL;END IF;
 IF TG_OP<>'INSERT' THEN old_data:=to_jsonb(OLD);END IF;IF TG_OP<>'DELETE' THEN new_data:=to_jsonb(NEW);END IF;row_data:=COALESCE(new_data,old_data);
 IF TG_TABLE_NAME='game_systems' THEN
  sys:=(row_data->>'id')::uuid;
  IF TG_OP='INSERT' THEN PERFORM private.write_system_audit(sys,'create_system','system',sys,NULL,new_data);RETURN NULL;END IF;
  IF TG_OP='DELETE' THEN RETURN NULL;END IF;
  IF old_data->'access_mode' IS DISTINCT FROM new_data->'access_mode' OR old_data->'access_password_hash' IS DISTINCT FROM new_data->'access_password_hash' THEN
   before_doc:=jsonb_build_object('access_mode',old_data->'access_mode','access_revision',old_data->'access_revision','password_configured',old_data->>'access_password_hash' IS NOT NULL,'password_changed',false);
   after_doc:=jsonb_build_object('access_mode',new_data->'access_mode','access_revision',new_data->'access_revision','password_configured',new_data->>'access_password_hash' IS NOT NULL,'password_changed',old_data->'access_password_hash' IS DISTINCT FROM new_data->'access_password_hash');
   PERFORM private.write_system_audit(sys,'save_access','system',sys,before_doc,after_doc);
  END IF;
  IF old_data->'modules' IS DISTINCT FROM new_data->'modules' THEN PERFORM private.write_system_audit(sys,'save_modules','system',sys,jsonb_build_object('modules',old_data->'modules','modules_revision',old_data->'modules_revision'),jsonb_build_object('modules',new_data->'modules','modules_revision',new_data->'modules_revision'));END IF;
  IF old_data->'is_active' IS DISTINCT FROM new_data->'is_active' THEN PERFORM private.write_system_audit(sys,CASE WHEN(new_data->>'is_active')::boolean THEN 'activate_system' ELSE 'archive_system' END,'system',sys,jsonb_build_object('is_active',old_data->'is_active'),jsonb_build_object('is_active',new_data->'is_active'));END IF;
  IF old_data->'owner_user_id' IS DISTINCT FROM new_data->'owner_user_id' THEN PERFORM private.write_system_audit(sys,'transfer_owner','system',sys,jsonb_build_object('owner_user_id',old_data->'owner_user_id'),jsonb_build_object('owner_user_id',new_data->'owner_user_id'));END IF;
  IF old_data->'daily_login_timezone' IS DISTINCT FROM new_data->'daily_login_timezone' OR old_data->'daily_login_rewards_enabled' IS DISTINCT FROM new_data->'daily_login_rewards_enabled' THEN PERFORM private.write_system_audit(sys,'update_daily_calendar','daily_rewards',sys,jsonb_build_object('daily_login_timezone',old_data->'daily_login_timezone','daily_login_rewards_enabled',old_data->'daily_login_rewards_enabled'),jsonb_build_object('daily_login_timezone',new_data->'daily_login_timezone','daily_login_rewards_enabled',new_data->'daily_login_rewards_enabled'));END IF;
  IF old_data->'currency_name' IS DISTINCT FROM new_data->'currency_name' OR old_data->'currency_image_url' IS DISTINCT FROM new_data->'currency_image_url' THEN PERFORM private.write_system_audit(sys,'update_currency_metadata','system',sys,'{"currency_changed":false}', '{"currency_changed":true}');END IF;
  IF(old_data-ARRAY['updated_at','access_mode','is_public','access_password_hash','access_revision','modules','modules_revision','is_active','owner_user_id','daily_login_timezone','daily_login_rewards_enabled','currency_name','currency_image_url']) IS DISTINCT FROM(new_data-ARRAY['updated_at','access_mode','is_public','access_password_hash','access_revision','modules','modules_revision','is_active','owner_user_id','daily_login_timezone','daily_login_rewards_enabled','currency_name','currency_image_url']) THEN PERFORM private.write_system_audit(sys,'update_system_profile','system',sys,'{"profile_changed":false}','{"profile_changed":true}');END IF;
  RETURN NULL;
 END IF;
 sys:=(row_data->>'game_system_id')::uuid;
 IF sys IS NULL AND row_data ? 'chat_id' THEN SELECT game_system_id INTO sys FROM public.chats WHERE id=(row_data->>'chat_id')::uuid;END IF;
 IF sys IS NULL THEN RETURN NULL;END IF;
 resource:=CASE WHEN row_data->>'id' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F-]{27}$' THEN (row_data->>'id')::uuid ELSE NULL END;action:=lower(TG_OP);
 CASE TG_TABLE_NAME
 WHEN 'rpg_invitations' THEN kind:='invitation';action:=CASE WHEN TG_OP='INSERT' THEN 'invite' WHEN old_data->'revoked_at' IS DISTINCT FROM new_data->'revoked_at' AND new_data->>'revoked_at' IS NOT NULL THEN 'revoke_invite' WHEN old_data->'expires_at' IS DISTINCT FROM new_data->'expires_at' THEN 'update_invite' WHEN new_data->>'status'='accepted' THEN 'accept_invite' WHEN new_data->>'status'='declined' THEN 'decline_invite' ELSE 'cancel_invite' END;
 WHEN 'game_system_memberships' THEN kind:='member';resource:=(row_data->>'user_id')::uuid;subject:=resource;action:='member_'||action;
 WHEN 'chats' THEN kind:='locality';action:='locality_'||action;
 WHEN 'lobby_room_settings' THEN kind:='locality';resource:=(row_data->>'chat_id')::uuid;action:='locality_settings';
 WHEN 'chat_role_permissions' THEN kind:='locality_permission';resource:=(row_data->>'chat_id')::uuid;action:='locality_role_'||(row_data->>'role');
 WHEN 'chat_user_permissions' THEN kind:='locality_permission';resource:=(row_data->>'chat_id')::uuid;subject:=(row_data->>'user_id')::uuid;action:='locality_user_permission';
 WHEN 'items' THEN kind:='store_item';action:='item_'||action;
 WHEN 'store_products' THEN kind:='store_offer';action:='offer_'||action;
 WHEN 'store_taxonomy' THEN kind:='store_taxonomy';action:='taxonomy_'||action;
 WHEN 'store_stock_adjustments' THEN kind:='stock';action:='stock_adjustment';
 WHEN 'game_system_xp_settings' THEN kind:='experience';resource:=sys;action:='xp_settings';
 WHEN 'game_system_xp_sources' THEN kind:='experience';action:='xp_source_'||action;
 WHEN 'daily_login_rewards' THEN kind:='daily_rewards';resource:=sys;action:='daily_reward_day_'||(row_data->>'weekday');
 WHEN 'game_system_progression' THEN kind:='progression';resource:=(row_data->>'version_id')::uuid;action:='publish_progression';
 WHEN 'sheet_editorial_state' THEN kind:='sheet';resource:=(row_data->>'published_id')::uuid;action:=CASE WHEN old_data->'published_id' IS DISTINCT FROM new_data->'published_id' THEN 'publish_character_sheet' ELSE 'save_sheet_draft' END;
 WHEN 'system_community_posts' THEN kind:='publication';action:='publication_'||action;
 WHEN 'community_polls' THEN kind:='poll';action:='poll_'||action;
 WHEN 'community_suggestions' THEN kind:='suggestion';action:='suggestion_'||action;
 WHEN 'system_admission_requests' THEN kind:='admission';action:='admission_'||action;
 WHEN 'system_event_history' THEN
  kind:='event';resource:=(row_data->>'event_id')::uuid;action:='event_'||(row_data->>'action');old_data:=row_data->'before_snapshot';new_data:=row_data->'after_snapshot';
  IF jsonb_typeof(old_data->'plan')='object' THEN old_data:=old_data||(old_data->'plan');END IF;IF jsonb_typeof(new_data->'plan')='object' THEN new_data:=new_data||(new_data->'plan');END IF;
  IF jsonb_typeof(old_data->'registration')='object' THEN old_data:=old_data||(old_data->'registration');END IF;IF jsonb_typeof(new_data->'registration')='object' THEN new_data:=new_data||(new_data->'registration');END IF;
 ELSE RETURN NULL;
 END CASE;
 PERFORM private.write_system_audit(sys,action,kind,resource,old_data,new_data,subject);RETURN NULL;
END $$;
DO $$ DECLARE t RECORD;BEGIN
 FOR t IN SELECT * FROM(VALUES('public','game_systems'),('public','rpg_invitations'),('public','game_system_memberships'),('public','chats'),('private','lobby_room_settings'),('public','chat_role_permissions'),('public','chat_user_permissions'),('public','items'),('public','store_products'),('private','store_taxonomy'),('private','store_stock_adjustments'),('public','game_system_xp_settings'),('public','game_system_xp_sources'),('public','daily_login_rewards'),('private','game_system_progression'),('private','sheet_editorial_state'),('private','system_community_posts'),('private','community_polls'),('private','community_suggestions'),('private','system_admission_requests'),('private','system_event_history'))v(schema_name,table_name) LOOP
  EXECUTE format('CREATE TRIGGER zz_capture_system_audit AFTER INSERT OR UPDATE OR DELETE ON %I.%I FOR EACH ROW EXECUTE FUNCTION private.capture_system_audit()',t.schema_name,t.table_name);
 END LOOP;
END $$;
CREATE FUNCTION public.manage_system_audit(p_system UUID,p_query JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE page INTEGER;size INTEGER;actor UUID;resource UUID;kind TEXT;operation TEXT;from_date DATE;to_date DATE;data JSONB;BEGIN
 IF private.system_lobby_user_id() IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system) THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF jsonb_typeof(p_query) IS DISTINCT FROM 'object' OR p_query-ARRAY['page','page_size','actor_user_id','resource_id','resource_type','action','from','to']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 page:=COALESCE((p_query->>'page')::integer,1);size:=COALESCE((p_query->>'page_size')::integer,20);actor:=(p_query->>'actor_user_id')::uuid;resource:=(p_query->>'resource_id')::uuid;kind:=p_query->>'resource_type';operation:=p_query->>'action';from_date:=(p_query->>'from')::date;to_date:=(p_query->>'to')::date;
 IF page NOT BETWEEN 1 AND 100000 OR size NOT BETWEEN 1 AND 100 OR(operation IS NOT NULL AND(operation !~ '^[a-z][a-z0-9_]{0,63}$')) OR(kind IS NOT NULL AND kind NOT IN ('system','invitation','member','locality','locality_permission','store_item','store_offer','store_taxonomy','stock','experience','progression','sheet','event','publication','poll','suggestion','admission','daily_rewards','administration')) OR(from_date IS NOT NULL AND to_date IS NOT NULL AND to_date<=from_date) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 WITH filtered AS(SELECT * FROM private.system_administration_events e WHERE e.game_system_id=p_system AND(actor IS NULL OR e.actor_user_id=actor) AND(resource IS NULL OR e.resource_id=resource) AND(kind IS NULL OR COALESCE(e.resource_type,'administration')=kind) AND(operation IS NULL OR e.action=operation) AND(from_date IS NULL OR e.occurred_at>=(from_date::timestamp AT TIME ZONE 'UTC')) AND(to_date IS NULL OR e.occurred_at<(to_date::timestamp AT TIME ZONE 'UTC'))),paged AS(SELECT * FROM filtered ORDER BY occurred_at DESC,id DESC LIMIT size OFFSET(page-1)*size)
 SELECT jsonb_build_object('entries',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',e.id::text,'actor_user_id',e.actor_user_id,'actor_name',COALESCE(p.display_name,p.username),'occurred_at',e.occurred_at,'action',e.action,'resource_type',COALESCE(e.resource_type,'administration'),'resource_id',e.resource_id,'format_version',e.format_version,'changes',CASE WHEN e.format_version=0 THEN NULL ELSE private.safe_audit_changes(e.changes) END) ORDER BY e.occurred_at DESC,e.id DESC) FROM paged e LEFT JOIN public.user_profiles p ON p.user_id=e.actor_user_id),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',page,'page_size',size) INTO data;
 RETURN jsonb_build_object('status','ok','data',data);
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');END $$;
REVOKE ALL ON FUNCTION private.safe_audit_snapshot(JSONB),private.safe_audit_changes(JSONB),private.make_audit_changes(JSONB,JSONB),private.prepare_system_audit_event(),private.write_system_audit(UUID,TEXT,TEXT,UUID,JSONB,JSONB,UUID),private.capture_system_audit(),public.manage_system_audit(UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_system_audit(UUID,JSONB) TO authenticated;
COMMIT;
