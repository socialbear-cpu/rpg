BEGIN;
ALTER TABLE public.game_systems ADD COLUMN access_mode TEXT NOT NULL DEFAULT 'public' CHECK(access_mode IN ('public','password','invite_only','approval')),ADD COLUMN access_revision BIGINT NOT NULL DEFAULT 1;
UPDATE public.game_systems SET access_mode=CASE WHEN is_public THEN 'public' ELSE 'password' END;
ALTER TABLE public.game_systems DROP CONSTRAINT game_systems_private_password_check,ADD CONSTRAINT game_system_access_password_check CHECK(access_mode<>'password' OR access_password_hash IS NOT NULL);
GRANT SELECT(access_mode,access_revision) ON public.game_systems TO authenticated;
ALTER TABLE public.rpg_invitations ADD COLUMN expires_at TIMESTAMPTZ NOT NULL DEFAULT(now()+interval '7 days'),ADD COLUMN revoked_at TIMESTAMPTZ,ADD COLUMN revision BIGINT NOT NULL DEFAULT 1;
UPDATE public.rpg_invitations SET expires_at=now()+interval '7 days' WHERE status IN ('pending_owner_approval','pending_recipient');
CREATE TABLE private.system_entry_grants(game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,PRIMARY KEY(game_system_id,user_id));
ALTER TABLE private.system_entry_grants ENABLE ROW LEVEL SECURITY;REVOKE ALL ON private.system_entry_grants FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.guard_access_settings() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='INSERT' THEN IF NOT NEW.is_public AND NEW.access_mode='public' THEN NEW.access_mode:='password';END IF;
 ELSE
  IF NEW.access_mode IS NOT DISTINCT FROM OLD.access_mode AND NEW.is_public IS DISTINCT FROM OLD.is_public THEN
   IF OLD.access_mode IN ('invite_only','approval') THEN RAISE EXCEPTION 'Use revisioned access settings' USING ERRCODE='40001';END IF;
   NEW.access_mode:=CASE WHEN NEW.is_public THEN 'public' ELSE 'password' END;
  END IF;
  IF NEW.access_mode IS DISTINCT FROM OLD.access_mode OR NEW.access_password_hash IS DISTINCT FROM OLD.access_password_hash THEN NEW.access_revision:=OLD.access_revision+1;ELSE NEW.access_revision:=OLD.access_revision;END IF;
 END IF;
 NEW.is_public:=NEW.access_mode='public';IF NEW.access_mode<>'password' THEN NEW.access_password_hash:=NULL;END IF;RETURN NEW;
END $$;
CREATE TRIGGER guard_access_settings BEFORE INSERT OR UPDATE ON public.game_systems FOR EACH ROW EXECUTE FUNCTION private.guard_access_settings();
CREATE FUNCTION private.system_entry_allowed(p_system UUID,p_user UUID) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.game_systems s WHERE s.id=p_system AND s.is_active AND private.system_participation_allowed(s.id,p_user) AND(s.access_mode='public' OR s.owner_user_id=p_user OR EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=s.id AND m.user_id=p_user AND m.status='active') OR EXISTS(SELECT 1 FROM private.system_entry_grants g WHERE g.game_system_id=s.id AND g.user_id=p_user)));
$$;
CREATE FUNCTION private.guard_system_entry() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW;END IF;
 PERFORM 1 FROM public.game_systems WHERE id=NEW.game_system_id FOR UPDATE;
 IF TG_OP='UPDATE' AND NEW.game_system_id=OLD.game_system_id AND NEW.user_id=OLD.user_id THEN RETURN NEW;END IF;
 IF NOT private.system_entry_allowed(NEW.game_system_id,NEW.user_id) THEN RAISE EXCEPTION 'System entry requires authorization' USING ERRCODE='42501';END IF;RETURN NEW;
END $$;
CREATE TRIGGER guard_system_entry BEFORE INSERT OR UPDATE OF user_id,game_system_id ON public.characters FOR EACH ROW EXECUTE FUNCTION private.guard_system_entry();
CREATE TRIGGER guard_system_entry BEFORE INSERT OR UPDATE OF user_id,game_system_id ON public.game_system_memberships FOR EACH ROW EXECUTE FUNCTION private.guard_system_entry();
CREATE FUNCTION private.system_discoverable(p_system UUID) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.system_lobby_user_id() IS NOT NULL AND EXISTS(SELECT 1 FROM public.game_systems s WHERE s.id=p_system AND(private.is_platform_admin() OR s.owner_user_id=private.system_lobby_user_id() OR EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=s.id AND m.user_id=private.system_lobby_user_id() AND m.status='active') OR(s.is_active AND s.access_mode<>'invite_only') OR(s.is_active AND EXISTS(SELECT 1 FROM public.rpg_invitations i WHERE i.game_system_id=s.id AND i.invitee_user_id=private.system_lobby_user_id() AND i.status='pending_recipient' AND i.revoked_at IS NULL AND i.expires_at>clock_timestamp()))));
$$;
CREATE POLICY system_discovery_mode ON public.game_systems AS RESTRICTIVE FOR SELECT TO authenticated USING(private.system_discoverable(id));
GRANT EXECUTE ON FUNCTION private.system_discoverable(UUID) TO authenticated;
CREATE FUNCTION private.system_invitation_json(i public.rpg_invitations) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',i.id,'game_system_id',i.game_system_id,'chat_id',i.chat_id,'inviter_user_id',i.inviter_user_id,'invitee_user_id',i.invitee_user_id,'invitee_name',(SELECT COALESCE(display_name,username) FROM public.user_profiles WHERE user_id=i.invitee_user_id),'status',CASE WHEN i.revoked_at IS NOT NULL THEN 'revoked' WHEN i.status IN ('pending_owner_approval','pending_recipient') AND i.expires_at<=clock_timestamp() THEN 'expired' ELSE i.status END,'expires_at',i.expires_at,'revoked_at',i.revoked_at,'revision',i.revision,'created_at',i.created_at);
$$;
CREATE FUNCTION private.guard_invitation_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp();RETURN NEW;END $$;
CREATE TRIGGER guard_invitation_revision BEFORE UPDATE ON public.rpg_invitations FOR EACH ROW EXECUTE FUNCTION private.guard_invitation_revision();
CREATE FUNCTION public.manage_system_settings(p_action TEXT,p_system UUID,p_resource UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID;system public.game_systems%ROWTYPE;invite public.rpg_invitations%ROWTYPE;v_data JSONB;pending INTEGER;v_mode TEXT;v_password TEXT;v_expiry TIMESTAMPTZ;v_now TIMESTAMPTZ;v_saved JSONB;v_page INTEGER;v_size INTEGER;v_target UUID;request_row private.system_admission_requests%ROWTYPE;
BEGIN
 SELECT * INTO system FROM public.game_systems WHERE id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 actor:=private.system_lobby_user_id();IF actor IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 SELECT count(*) INTO pending FROM private.system_admission_requests r WHERE r.game_system_id=p_system AND r.status='pending';
 IF p_action IN ('access_read','access_preview','access_save') THEN
  IF p_action='access_read' THEN IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  ELSE
   IF p_payload-ARRAY['access_mode','password','expected_revision','confirm_cancel_pending']<>'{}'::jsonb OR p_payload->>'access_mode' IS NULL OR p_payload->>'access_mode' NOT IN ('public','password','invite_only','approval') OR jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' IS DISTINCT FROM system.access_revision::text OR jsonb_typeof(p_payload->'confirm_cancel_pending') IS DISTINCT FROM 'boolean' THEN RETURN jsonb_build_object('status','conflict');END IF;
   v_mode:=p_payload->>'access_mode';v_password:=p_payload->>'password';
   IF p_payload ? 'password' AND(jsonb_typeof(p_payload->'password')<>'string' OR private.management_text_length(v_password) NOT BETWEEN 8 AND 72 OR octet_length(v_password)>72 OR v_mode<>'password') THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF v_mode='password' AND system.access_password_hash IS NULL AND v_password IS NULL THEN RETURN jsonb_build_object('status','password_required');END IF;
   IF p_action='access_save' THEN
    IF system.access_mode='approval' AND v_mode<>'approval' AND pending>0 AND NOT(p_payload->>'confirm_cancel_pending')::boolean THEN RETURN jsonb_build_object('status','conflict');END IF;
    IF system.access_mode='approval' AND v_mode<>'approval' THEN
     FOR request_row IN UPDATE private.system_admission_requests r SET status='cancelled',response='Modo de acesso alterado.',revision=r.revision+1,updated_at=clock_timestamp() WHERE r.game_system_id=p_system AND r.status='pending' RETURNING * LOOP
      INSERT INTO private.system_admission_history(request_id,game_system_id,actor_user_id,action,snapshot) VALUES(request_row.id,p_system,actor,'access_mode_changed',private.system_admission_json(request_row));
      INSERT INTO public.notifications(recipient_user_id,game_system_id,type,payload,deduplication_key) VALUES(request_row.user_id,p_system,'system_admission',jsonb_build_object('request_id',request_row.id,'status','cancelled','response',request_row.response),'admission:'||request_row.id||':'||request_row.revision) ON CONFLICT(recipient_user_id,deduplication_key) WHERE deduplication_key IS NOT NULL DO NOTHING;
     END LOOP;pending:=0;
    END IF;
    UPDATE public.game_systems SET access_mode=v_mode,access_password_hash=CASE WHEN v_mode<>'password' THEN NULL WHEN v_password IS NOT NULL THEN extensions.crypt(v_password,extensions.gen_salt('bf',12)) ELSE access_password_hash END,updated_at=clock_timestamp() WHERE id=p_system RETURNING * INTO system;
    INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,actor,'save_access',p_system);
   END IF;
  END IF;
  v_data:=jsonb_build_object('access_mode',system.access_mode,'revision',system.access_revision,'pending_requests',pending,'password_configured',system.access_password_hash IS NOT NULL);
 ELSIF p_action='invites' THEN
  IF p_payload-ARRAY['page','page_size','status','user_id']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_page:=COALESCE((p_payload->>'page')::integer,1);v_size:=COALESCE((p_payload->>'page_size')::integer,20);v_target:=(p_payload->>'user_id')::uuid;IF v_page NOT BETWEEN 1 AND 100000 OR v_size NOT BETWEEN 1 AND 100 OR(p_payload->>'status' IS NOT NULL AND p_payload->>'status' NOT IN ('pending_owner_approval','pending_recipient','accepted','declined','cancelled','expired','revoked')) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  WITH filtered AS(SELECT i.* FROM public.rpg_invitations i WHERE i.game_system_id=p_system AND(v_target IS NULL OR i.invitee_user_id=v_target) AND(p_payload->>'status' IS NULL OR private.system_invitation_json(i)->>'status'=p_payload->>'status')),paged AS(SELECT * FROM filtered ORDER BY created_at DESC,id LIMIT v_size OFFSET(v_page-1)*v_size)
  SELECT jsonb_build_object('invitations',COALESCE((SELECT jsonb_agg(private.system_invitation_json(i) ORDER BY i.created_at DESC,i.id) FROM paged i),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
 ELSIF p_action IN ('invite','update_invite','revoke_invite') THEN
  IF p_payload-ARRAY['user_id','expires_at','valid_for_hours','expected_revision']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF p_action<>'revoke_invite' THEN v_now:=clock_timestamp();IF(p_payload ? 'valid_for_hours' AND(jsonb_typeof(p_payload->'valid_for_hours')<>'number' OR p_payload->>'valid_for_hours' !~ '^[0-9]+$' OR(p_payload->>'valid_for_hours')::numeric NOT BETWEEN 1 AND 720)) OR(p_payload ?& ARRAY['valid_for_hours','expires_at']) THEN RETURN jsonb_build_object('status','invalid_input');END IF;v_expiry:=COALESCE((p_payload->>'expires_at')::timestamptz,v_now+make_interval(hours=>COALESCE((p_payload->>'valid_for_hours')::integer,168)));IF v_expiry<v_now+interval '1 hour' OR v_expiry>v_now+interval '30 days' THEN RETURN jsonb_build_object('status','invalid_input');END IF;END IF;
  IF p_action='invite' THEN
   v_target:=(p_payload->>'user_id')::uuid;IF v_target IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   v_saved:=public.create_rpg_invitation(v_target,p_system,NULL);IF v_saved->>'status' NOT IN ('pending_recipient','pending_owner_approval') THEN RETURN v_saved;END IF;
   UPDATE public.rpg_invitations SET expires_at=v_expiry WHERE id=(v_saved->>'invitation_id')::uuid RETURNING * INTO invite;
  ELSE
   SELECT * INTO invite FROM public.rpg_invitations i WHERE i.id=p_resource AND i.game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
   IF p_payload->>'expected_revision' IS DISTINCT FROM invite.revision::text OR invite.status NOT IN ('pending_owner_approval','pending_recipient') OR invite.revoked_at IS NOT NULL OR invite.expires_at<=clock_timestamp() THEN RETURN jsonb_build_object('status','conflict');END IF;
   UPDATE public.rpg_invitations SET expires_at=CASE WHEN p_action='update_invite' THEN v_expiry ELSE expires_at END,revoked_at=CASE WHEN p_action='revoke_invite' THEN clock_timestamp() ELSE NULL END,status=CASE WHEN p_action='revoke_invite' THEN 'cancelled' ELSE status END WHERE id=p_resource RETURNING * INTO invite;
  END IF;
  INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,actor,p_action,invite.id);v_data:=jsonb_build_object('invitation',private.system_invitation_json(invite));
 ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
 RETURN jsonb_build_object('status','ok','data',v_data);
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');WHEN serialization_failure OR foreign_key_violation OR unique_violation THEN RETURN jsonb_build_object('status','conflict');END $$;
DO $$ DECLARE source TEXT;changed TEXT;BEGIN
 source:=pg_get_functiondef('private.admit_system_user(uuid,uuid)'::regprocedure);
 source:=replace(source,'INSERT INTO public.game_system_memberships(user_id,game_system_id,role)',E'INSERT INTO private.system_entry_grants(game_system_id,user_id) VALUES(p_system,p_user) ON CONFLICT DO NOTHING;\n INSERT INTO public.game_system_memberships(user_id,game_system_id,role)');
 source:=replace(source,'SELECT m.status INTO member_status FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=p_user;','DELETE FROM private.system_entry_grants WHERE game_system_id=p_system AND user_id=p_user; SELECT m.status INTO member_status FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=p_user;');EXECUTE source;
 source:=pg_get_functiondef('private._join_game_system_with_password(uuid,text)'::regprocedure);
 source:=replace(source,'WHERE id = p_system_id AND is_active;','WHERE id = p_system_id AND is_active FOR UPDATE;');
 source:=replace(source,'IF COALESCE(p_password, '''') = '''' THEN',E'IF private.active_user_id() IS NULL THEN RETURN jsonb_build_object(''status'',''forbidden'');END IF;\nIF v_system.access_mode=''invite_only'' THEN RETURN jsonb_build_object(''status'',''invitation_required'');END IF;\nIF v_system.access_mode=''approval'' THEN RETURN jsonb_build_object(''status'',''approval_required'');END IF;\nIF COALESCE(p_password, '''') = '''' THEN');EXECUTE source;
 source:=pg_get_functiondef('private._update_game_system_access_settings(uuid,text,text,boolean,text)'::regprocedure);
 source:=replace(source,'IF NOT p_is_public AND v_system.access_password_hash IS NULL',E'IF v_system.access_mode IN (''invite_only'',''approval'') AND(p_is_public OR COALESCE(p_password,'''')<>'''') THEN RETURN jsonb_build_object(''status'',''conflict'',''system'',NULL);END IF;\nIF v_system.access_mode NOT IN (''invite_only'',''approval'') AND NOT p_is_public AND v_system.access_password_hash IS NULL');EXECUTE source;
 source:=pg_get_functiondef('public.manage_system_admission(text,uuid,uuid,jsonb)'::regprocedure);
 source:=replace(source,'IF p_action=''request'' THEN',E'IF p_action=''request'' THEN\nIF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system AND access_mode=''approval'') THEN RETURN jsonb_build_object(''status'',''conflict'');END IF;');EXECUTE source;
 source:=pg_get_functiondef('private.respond_rpg_invitation(uuid,text,uuid)'::regprocedure);
 source:=replace(source,'SELECT * INTO v_invitation FROM public.rpg_invitations WHERE id = p_invitation_id FOR UPDATE;',E'PERFORM 1 FROM public.game_systems s JOIN public.rpg_invitations i ON i.game_system_id=s.id WHERE i.id=p_invitation_id FOR UPDATE OF s;\nIF NOT private.system_participation_allowed((SELECT game_system_id FROM public.rpg_invitations WHERE id=p_invitation_id)) THEN RETURN jsonb_build_object(''status'',''forbidden'');END IF;\nSELECT * INTO v_invitation FROM public.rpg_invitations WHERE id = p_invitation_id FOR UPDATE;');
 source:=replace(source,'IF COALESCE(v_chat.owner_user_id, v_system.owner_user_id) <> v_user_id THEN','IF COALESCE(v_chat.owner_user_id, v_system.owner_user_id) <> v_user_id AND NOT private.is_platform_admin() THEN');
 source:=replace(source,'SELECT * INTO v_system FROM public.game_systems WHERE id = v_invitation.game_system_id;',E'IF v_invitation.status IN (''pending_owner_approval'',''pending_recipient'') AND(v_invitation.revoked_at IS NOT NULL OR v_invitation.expires_at<=clock_timestamp()) THEN RETURN jsonb_build_object(''status'',''conflict'');END IF;\nSELECT * INTO v_system FROM public.game_systems WHERE id = v_invitation.game_system_id;');EXECUTE source;
 source:=pg_get_functiondef('public.create_rpg_invitation(uuid,uuid,uuid)'::regprocedure);
 source:=regexp_replace(source,'\mBEGIN\M',E'BEGIN\nPERFORM 1 FROM public.game_systems WHERE id=p_game_system_id FOR UPDATE;','i');
 source:=replace(source,'INSERT INTO public.rpg_invitations (',E'UPDATE public.rpg_invitations SET status=''cancelled'' WHERE game_system_id=p_game_system_id AND invitee_user_id=p_friend_user_id AND status IN (''pending_owner_approval'',''pending_recipient'') AND(expires_at<=clock_timestamp() OR revoked_at IS NOT NULL);\nINSERT INTO public.rpg_invitations (');
 source:=replace(source,'v_is_owner := CASE','v_is_owner := private.is_platform_admin() OR CASE');EXECUTE source;
 source:=pg_get_functiondef('public.list_my_social_invitations()'::regprocedure);
 source:=replace(source,'WHERE i.status = ''pending_owner_approval''','WHERE i.status = ''pending_owner_approval'' AND i.revoked_at IS NULL AND i.expires_at>clock_timestamp()');
 source:=replace(source,'WHERE i.invitee_user_id = v_user_id AND (','WHERE i.invitee_user_id = v_user_id AND(i.status=''accepted'' OR(i.revoked_at IS NULL AND i.expires_at>clock_timestamp())) AND (');EXECUTE source;
END $$;
REVOKE ALL ON FUNCTION private.guard_access_settings(),private.system_entry_allowed(UUID,UUID),private.guard_system_entry(),private.system_invitation_json(public.rpg_invitations),private.guard_invitation_revision(),public.manage_system_settings(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_system_settings(TEXT,UUID,UUID,JSONB) TO authenticated;
COMMIT;
