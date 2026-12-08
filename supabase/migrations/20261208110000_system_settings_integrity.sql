BEGIN;
-- Existing accepted invitations remain unchanged. Pending external admissions without proof need a system Owner/Admin decision.
ALTER TABLE public.rpg_invitations ADD COLUMN admission_approved_at TIMESTAMPTZ,ADD COLUMN admission_approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL;
UPDATE public.rpg_invitations i SET status='pending_owner_approval' WHERE status='pending_recipient' AND NOT EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=i.game_system_id AND m.user_id=i.invitee_user_id AND m.status='active');
CREATE FUNCTION private.stamp_invitation_admission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.active_user_id();approved BOOLEAN;BEGIN
 IF TG_OP='UPDATE' THEN NEW.admission_approved_at:=OLD.admission_approved_at;NEW.admission_approved_by:=OLD.admission_approved_by;ELSE NEW.admission_approved_at:=NULL;NEW.admission_approved_by:=NULL;END IF;
 IF NEW.status='pending_recipient' AND NEW.admission_approved_at IS NULL THEN
  SELECT COALESCE(s.owner_user_id=actor,false) OR private.is_platform_admin() INTO approved FROM public.game_systems s WHERE s.id=NEW.game_system_id;
  IF actor IS NOT NULL AND approved THEN NEW.admission_approved_at:=clock_timestamp();NEW.admission_approved_by:=actor;
  ELSIF actor IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=NEW.game_system_id AND m.user_id=NEW.invitee_user_id AND m.status='active') THEN NEW.status:='pending_owner_approval';END IF;
 END IF;RETURN NEW;END $$;
CREATE TRIGGER stamp_invitation_admission BEFORE INSERT OR UPDATE ON public.rpg_invitations FOR EACH ROW EXECUTE FUNCTION private.stamp_invitation_admission();
DO $$ DECLARE source TEXT;changed TEXT;BEGIN
 source:=pg_get_functiondef('public.create_rpg_invitation(uuid,uuid,uuid)'::regprocedure);
 changed:=regexp_replace(source,'v_is_owner := private\.is_platform_admin\(\) OR CASE WHEN p_chat_id IS NULL[[:space:]]+THEN v_system\.owner_user_id = v_user_id ELSE v_chat\.owner_user_id = v_user_id END;','v_is_owner := private.is_platform_admin() OR COALESCE(v_system.owner_user_id = v_user_id,false);');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation issuer';END IF;EXECUTE changed;
 source:=pg_get_functiondef('private.respond_rpg_invitation(uuid,text,uuid)'::regprocedure);
 changed:=replace(source,'COALESCE(v_chat.owner_user_id, v_system.owner_user_id) <> v_user_id AND NOT private.is_platform_admin()','v_system.owner_user_id IS DISTINCT FROM v_user_id AND NOT private.is_platform_admin()');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation approver';END IF;
 changed:=replace(changed,'IF p_decision IN (''approve'',''decline'') THEN',E'IF p_decision=''accept'' AND v_invitation.status=''pending_recipient'' AND v_invitation.admission_approved_at IS NULL AND NOT EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=v_invitation.game_system_id AND m.user_id=v_user_id AND m.status=''active'') THEN RETURN jsonb_build_object(''status'',''conflict'');END IF;\nIF p_decision IN (''approve'',''decline'') THEN');EXECUTE changed;
 source:=pg_get_functiondef('public.list_my_social_invitations()'::regprocedure);changed:=replace(source,'COALESCE(c.owner_user_id, s.owner_user_id) = v_user_id','(s.owner_user_id = v_user_id OR private.is_platform_admin())');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation listing';END IF;EXECUTE changed;
 source:=pg_get_functiondef('public.request_my_system_owner_transfer(uuid,uuid)'::regprocedure);EXECUTE replace(source,'owner_id<>actor','owner_id IS DISTINCT FROM actor');
 source:=pg_get_functiondef('public.accept_system_owner_transfer(uuid)'::regprocedure);EXECUTE replace(source,'owner_id<>t.requested_by','owner_id IS DISTINCT FROM t.requested_by');
 source:=pg_get_functiondef('public.cancel_system_owner_transfer(uuid)'::regprocedure);EXECUTE replace(source,'owner_id<>actor','owner_id IS DISTINCT FROM actor');
 source:=pg_get_functiondef('private.prepare_system_audit_event()'::regprocedure);
 changed:=replace(source,'ELSE previous.changes->''before'' END','ELSE CASE WHEN previous.changes->''before''=''null''::jsonb THEN ''null''::jsonb ELSE COALESCE(NEW.changes->''before'',''{}''::jsonb)||COALESCE(previous.changes->''before'',''{}''::jsonb) END END');
 changed:=replace(changed,'''after'',NEW.changes->''after''','''after'',CASE WHEN NEW.changes->''after''=''null''::jsonb THEN ''null''::jsonb ELSE COALESCE(NULLIF(previous.changes->''after'',''null''::jsonb),''{}''::jsonb)||COALESCE(NEW.changes->''after'',''{}''::jsonb) END');EXECUTE changed;
 source:=pg_get_functiondef('private.capture_system_audit()'::regprocedure);changed:=replace(source,'WHEN old_data->''expires_at'' IS DISTINCT FROM new_data->''expires_at'' THEN ''update_invite''','WHEN old_data->>''status''=''pending_owner_approval'' AND new_data->>''status''=''pending_recipient'' THEN ''approve_invite'' WHEN old_data->''expires_at'' IS DISTINCT FROM new_data->''expires_at'' THEN ''update_invite''');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation audit transition';END IF;EXECUTE changed;
END $$;
DROP POLICY rpg_invitations_read_participant ON public.rpg_invitations;
CREATE POLICY rpg_invitations_read_participant ON public.rpg_invitations FOR SELECT TO authenticated USING(inviter_user_id=auth.uid() OR invitee_user_id=auth.uid() OR(status='pending_owner_approval' AND private.has_system_role(game_system_id,ARRAY['owner'])));
-- All runtime financial writes go through authorized SECURITY DEFINER RPCs. Cascades inside authorized lifecycle RPCs still work.
REVOKE INSERT,UPDATE,DELETE ON public.character_wallets,public.character_currency_ledger,public.character_xp_ledger,public.character_inventory,public.daily_login_claims,public.purchases,public.purchase_items,public.trade_offers,public.trade_offer_lines FROM authenticated,anon,PUBLIC;
REVOKE ALL ON FUNCTION private.stamp_invitation_admission() FROM PUBLIC,anon,authenticated;
COMMIT;
