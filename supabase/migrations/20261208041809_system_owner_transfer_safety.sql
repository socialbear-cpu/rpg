BEGIN;
CREATE FUNCTION public.read_system_owner_transfer(p_system UUID) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.active_user_id();data JSONB;BEGIN
 IF actor IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 SELECT jsonb_build_object('is_owner',s.owner_user_id=actor,'pending',(SELECT jsonb_build_object('id',t.id,'target_user_id',t.target_user_id,'target_name',COALESCE(p.display_name,p.username),'created_at',t.created_at) FROM public.system_owner_transfer_requests t LEFT JOIN public.user_profiles p ON p.user_id=t.target_user_id WHERE t.game_system_id=s.id AND t.status='pending'),'candidates',COALESCE((SELECT jsonb_agg(jsonb_build_object('user_id',m.user_id,'display_name',COALESCE(p.display_name,p.username,'Jogador')) ORDER BY m.user_id) FROM public.game_system_memberships m JOIN public.users u ON u.id=m.user_id LEFT JOIN public.user_profiles p ON p.user_id=m.user_id WHERE m.game_system_id=s.id AND m.role IN('user','mod') AND m.status='active' AND u.is_active),'[]')) INTO data FROM public.game_systems s WHERE s.id=p_system;
 RETURN jsonb_build_object('status',CASE WHEN data IS NULL THEN 'not_found' ELSE 'ok' END,'data',data);
END $$;
CREATE OR REPLACE FUNCTION public.request_my_system_owner_transfer(p_system_id UUID,p_target_user_id UUID) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.active_user_id();owner_id UUID;request_id UUID;BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','unauthorized');END IF;
 IF NOT private._has_recent_email_sign_in() THEN RETURN jsonb_build_object('status','email_confirmation_required');END IF;
 SELECT owner_user_id INTO owner_id FROM public.game_systems WHERE id=p_system_id FOR UPDATE;
 IF NOT FOUND OR owner_id<>actor THEN RETURN jsonb_build_object('status','not_owner');END IF;
 PERFORM 1 FROM public.users WHERE id=p_target_user_id AND is_active FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.game_system_memberships WHERE game_system_id=p_system_id AND user_id=p_target_user_id AND status='active' AND role IN('user','mod')) THEN RETURN jsonb_build_object('status','invalid_member');END IF;
 INSERT INTO public.system_owner_transfer_requests(game_system_id,requested_by,target_user_id) VALUES(p_system_id,actor,p_target_user_id) RETURNING id INTO request_id;
 RETURN jsonb_build_object('status','created','transfer_id',request_id);
EXCEPTION WHEN unique_violation THEN RETURN jsonb_build_object('status','already_pending');END $$;
CREATE OR REPLACE FUNCTION public.accept_system_owner_transfer(p_transfer_id UUID) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.active_user_id();sys UUID;owner_id UUID;t public.system_owner_transfer_requests%ROWTYPE;BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','unauthorized');END IF;
 IF NOT private._has_recent_email_sign_in() THEN RETURN jsonb_build_object('status','email_confirmation_required');END IF;
 SELECT game_system_id INTO sys FROM public.system_owner_transfer_requests WHERE id=p_transfer_id AND target_user_id=actor AND status='pending';
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 SELECT owner_user_id INTO owner_id FROM public.game_systems WHERE id=sys FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 SELECT * INTO t FROM public.system_owner_transfer_requests WHERE id=p_transfer_id AND target_user_id=actor AND status='pending' FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF owner_id<>t.requested_by THEN UPDATE public.system_owner_transfer_requests SET status='cancelled' WHERE id=t.id;RETURN jsonb_build_object('status','not_found');END IF;
 PERFORM 1 FROM public.users WHERE id=actor AND is_active FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.game_system_memberships WHERE game_system_id=sys AND user_id=actor AND status='active' AND role IN('user','mod')) THEN RETURN jsonb_build_object('status','invalid_member');END IF;
 UPDATE public.game_systems SET owner_user_id=actor,updated_at=now() WHERE id=sys;
 UPDATE public.game_system_memberships SET role='user',updated_at=now() WHERE game_system_id=sys AND user_id=t.requested_by;
 UPDATE public.game_system_memberships SET role='owner',updated_at=now() WHERE game_system_id=sys AND user_id=actor;
 UPDATE public.system_owner_transfer_requests SET status='accepted',accepted_at=now() WHERE id=t.id;
 RETURN jsonb_build_object('status','accepted');END $$;
CREATE OR REPLACE FUNCTION public.cancel_system_owner_transfer(p_transfer_id UUID) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.active_user_id();sys UUID;owner_id UUID;BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','unauthorized');END IF;
 IF NOT private._has_recent_email_sign_in() THEN RETURN jsonb_build_object('status','email_confirmation_required');END IF;
 SELECT game_system_id INTO sys FROM public.system_owner_transfer_requests WHERE id=p_transfer_id AND requested_by=actor AND status='pending';
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 SELECT owner_user_id INTO owner_id FROM public.game_systems WHERE id=sys FOR UPDATE;
 IF NOT FOUND OR owner_id<>actor THEN RETURN jsonb_build_object('status','not_found');END IF;
 UPDATE public.system_owner_transfer_requests SET status='cancelled' WHERE id=p_transfer_id AND requested_by=actor AND status='pending';
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 RETURN jsonb_build_object('status','cancelled');END $$;
CREATE FUNCTION private.audit_system_owner_transfer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 PERFORM private.write_system_audit(NEW.game_system_id,CASE WHEN TG_OP='INSERT' THEN 'request_owner_transfer' ELSE 'owner_transfer_'||NEW.status END,'system',NEW.id,CASE WHEN TG_OP='INSERT' THEN NULL ELSE jsonb_build_object('status',OLD.status,'user_id',OLD.target_user_id) END,jsonb_build_object('status',NEW.status,'user_id',NEW.target_user_id));RETURN NULL;
END $$;
CREATE TRIGGER zz_audit_owner_transfer AFTER INSERT OR UPDATE ON public.system_owner_transfer_requests FOR EACH ROW EXECUTE FUNCTION private.audit_system_owner_transfer();
REVOKE ALL ON FUNCTION private.audit_system_owner_transfer(),public.read_system_owner_transfer(UUID),public.request_my_system_owner_transfer(UUID,UUID),public.accept_system_owner_transfer(UUID),public.cancel_system_owner_transfer(UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_system_owner_transfer(UUID),public.request_my_system_owner_transfer(UUID,UUID),public.accept_system_owner_transfer(UUID),public.cancel_system_owner_transfer(UUID) TO authenticated;
COMMIT;
