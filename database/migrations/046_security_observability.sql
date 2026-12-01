BEGIN;
CREATE TABLE private.security_audit_events (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 actor_user_id UUID,
 event TEXT NOT NULL,
 resource_id UUID
);
CREATE INDEX security_audit_events_occurred_at_idx ON private.security_audit_events(occurred_at);
REVOKE ALL ON private.security_audit_events FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.audit_security_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_old JSONB; v_new JSONB; v_resource UUID; v_event TEXT;
BEGIN
 IF TG_OP<>'INSERT' THEN v_old:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN v_new:=to_jsonb(NEW); END IF;
 v_resource:=coalesce(v_new->>'id',v_old->>'id',v_new->>'user_id',v_old->>'user_id')::uuid;
 IF TG_TABLE_NAME='users' THEN
  IF TG_OP='DELETE' THEN v_event:='account.deleted';
  ELSIF v_new->'is_active' IS DISTINCT FROM v_old->'is_active' THEN
   v_event:=CASE WHEN (v_new->>'is_active')::boolean THEN 'account.activated' ELSE 'account.deactivated' END;
  END IF;
 ELSIF TG_TABLE_NAME='game_systems' THEN
  IF TG_OP='DELETE' THEN v_event:='system.deleted';
  ELSIF v_new->'owner_user_id' IS DISTINCT FROM v_old->'owner_user_id' THEN v_event:='system.owner_changed';
  ELSIF v_new->'is_active' IS DISTINCT FROM v_old->'is_active' THEN v_event:='system.state_changed'; END IF;
 ELSIF TG_TABLE_NAME='platform_admins' THEN v_event:='platform_admin.'||lower(TG_OP);
 ELSIF TG_TABLE_NAME='game_system_memberships' THEN
  IF coalesce(v_new->>'role','') IN ('owner','mod') OR coalesce(v_old->>'role','') IN ('owner','mod') THEN v_event:='membership.'||lower(TG_OP); END IF;
 ELSIF TG_TABLE_NAME='user_profiles' AND v_new->'phone' IS DISTINCT FROM v_old->'phone' THEN v_event:='profile.phone_changed';
 END IF;
 IF v_event IS NOT NULL THEN
  INSERT INTO private.security_audit_events(actor_user_id,event,resource_id) VALUES((SELECT auth.uid()),v_event,v_resource);
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.audit_security_change() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER audit_account_state AFTER UPDATE OF is_active OR DELETE ON public.users FOR EACH ROW EXECUTE FUNCTION private.audit_security_change();
CREATE TRIGGER audit_system_state AFTER UPDATE OF owner_user_id,is_active OR DELETE ON public.game_systems FOR EACH ROW EXECUTE FUNCTION private.audit_security_change();
CREATE TRIGGER audit_platform_admins AFTER INSERT OR UPDATE OR DELETE ON private.platform_admins FOR EACH ROW EXECUTE FUNCTION private.audit_security_change();
CREATE TRIGGER audit_privileged_memberships AFTER INSERT OR UPDATE OF role OR DELETE ON public.game_system_memberships FOR EACH ROW EXECUTE FUNCTION private.audit_security_change();
CREATE TRIGGER audit_phone_change AFTER UPDATE OF phone ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION private.audit_security_change();

CREATE FUNCTION public.get_service_readiness()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT true; $$;
REVOKE ALL ON FUNCTION public.get_service_readiness() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_service_readiness() TO anon,authenticated,service_role;
COMMIT;
