BEGIN;
CREATE FUNCTION private.admit_system_user(p_system UUID,p_user UUID) RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE member_status TEXT;
BEGIN
 PERFORM 1 FROM public.game_systems WHERE id=p_system AND is_active FOR UPDATE;IF NOT FOUND THEN RETURN false;END IF;
 PERFORM 1 FROM public.users WHERE id=p_user AND is_active FOR SHARE;IF NOT FOUND THEN RETURN false;END IF;
 SELECT m.status INTO member_status FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=p_user FOR UPDATE;
 IF FOUND THEN RETURN member_status='active';END IF;
 INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(p_user,p_system,'user') ON CONFLICT(user_id,game_system_id) DO NOTHING;
 SELECT m.status INTO member_status FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=p_user;
 IF member_status IS DISTINCT FROM 'active' THEN RETURN false;END IF;
 INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_id) VALUES(p_system,private.system_lobby_user_id(),p_user,'admit_system_user',p_user);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION private.admit_system_user(UUID,UUID) FROM PUBLIC,anon,authenticated;
-- Password and invitation checks remain in their existing callers; membership insertion has one path.
DO $$ DECLARE source TEXT;changed TEXT;item RECORD;BEGIN
 FOR item IN SELECT * FROM(VALUES('private._join_game_system_with_password(uuid,text)','p_system_id'),('private.respond_rpg_invitation(uuid,text,uuid)','v_invitation.game_system_id'))v(signature,system_expression) LOOP
  source:=pg_get_functiondef(item.signature::regprocedure);
  changed:=regexp_replace(source,'INSERT INTO public\.game_system_memberships\s*\(user_id,\s*game_system_id,\s*role\)\s*VALUES\s*\(v_user_id,\s*'||replace(item.system_expression,'.','\.')||',\s*''user''\)\s*ON CONFLICT\s*\(user_id,\s*game_system_id\)\s*DO NOTHING;','IF NOT private.admit_system_user('||item.system_expression||',v_user_id) THEN RETURN jsonb_build_object(''status'',''forbidden'');END IF;');
  IF changed=source THEN RAISE EXCEPTION 'Unexpected membership caller %',item.signature;END IF;EXECUTE changed;
 END LOOP;
END $$;
CREATE TABLE private.system_admission_requests(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,message TEXT,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),response TEXT,revision BIGINT NOT NULL DEFAULT 1,idempotency_key UUID NOT NULL,initial_payload JSONB NOT NULL,decision_key UUID,decision_payload JSONB,decided_by UUID REFERENCES public.users(id) ON DELETE SET NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(user_id,game_system_id,idempotency_key));
CREATE UNIQUE INDEX one_pending_admission ON private.system_admission_requests(game_system_id,user_id) WHERE status='pending';
CREATE INDEX admission_request_quota ON private.system_admission_requests(user_id,created_at DESC);
CREATE INDEX admission_requests_listing ON private.system_admission_requests(game_system_id,status,created_at,id);
CREATE TABLE private.system_admission_history(id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,request_id UUID NOT NULL REFERENCES private.system_admission_requests(id) ON DELETE CASCADE,game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,action TEXT NOT NULL,snapshot JSONB NOT NULL,occurred_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE private.system_admission_requests ENABLE ROW LEVEL SECURITY;ALTER TABLE private.system_admission_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_admission_requests,private.system_admission_history FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.system_admission_json(r private.system_admission_requests) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$ SELECT jsonb_build_object('id',r.id,'game_system_id',r.game_system_id,'user_id',r.user_id,'user_name',(SELECT COALESCE(p.display_name,p.username) FROM public.user_profiles p WHERE p.user_id=r.user_id),'message',r.message,'status',r.status,'response',r.response,'revision',r.revision,'created_at',r.created_at,'updated_at',r.updated_at);$$;
CREATE FUNCTION public.manage_system_admission(p_action TEXT,p_system UUID,p_request UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.system_lobby_user_id();manage BOOLEAN;request_row private.system_admission_requests%ROWTYPE;v_key UUID;v_page INTEGER;v_size INTEGER;v_status TEXT;v_data JSONB;
BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','forbidden');END IF;
 PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 actor:=private.system_lobby_user_id();IF actor IS NULL THEN RETURN jsonb_build_object('status','forbidden');END IF;
 manage:=private.has_system_role(p_system,ARRAY['owner']);
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 IF p_action='list' THEN
  IF p_payload-ARRAY['status','page','page_size']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_page:=COALESCE((p_payload->>'page')::integer,1);v_size:=COALESCE((p_payload->>'page_size')::integer,20);v_status:=p_payload->>'status';IF v_page NOT BETWEEN 1 AND 100000 OR v_size NOT BETWEEN 1 AND 100 OR(v_status IS NOT NULL AND v_status NOT IN ('pending','approved','rejected','cancelled')) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  WITH filtered AS(SELECT * FROM private.system_admission_requests r WHERE r.game_system_id=p_system AND(manage OR r.user_id=actor) AND(v_status IS NULL OR r.status=v_status)),paged AS(SELECT * FROM filtered ORDER BY created_at DESC,id LIMIT v_size OFFSET(v_page-1)*v_size)
  SELECT jsonb_build_object('requests',COALESCE((SELECT jsonb_agg(private.system_admission_json(p) ORDER BY p.created_at DESC,p.id) FROM paged p),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
  RETURN jsonb_build_object('status','ok','data',v_data);
 END IF;
 IF p_action='request' THEN
  IF p_request IS NOT NULL OR p_payload-ARRAY['message','idempotency_key']<>'{}'::jsonb OR NOT p_payload ?& ARRAY['message','idempotency_key'] OR(p_payload->>'message' IS NOT NULL AND(jsonb_typeof(p_payload->'message')<>'string' OR private.management_text_length(p_payload->>'message')>1000)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_key:=(p_payload->>'idempotency_key')::uuid;IF v_key IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  -- Serialize quotas across systems without locking the actor during administrative decisions.
  PERFORM 1 FROM public.users WHERE id=actor AND is_active FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','forbidden');END IF;
  SELECT * INTO request_row FROM private.system_admission_requests r WHERE r.game_system_id=p_system AND r.user_id=actor AND r.idempotency_key=v_key;
  IF FOUND THEN IF request_row.initial_payload<>p_payload THEN RETURN jsonb_build_object('status','conflict');END IF;RETURN jsonb_build_object('status','ok','data',jsonb_build_object('request',private.system_admission_json(request_row)));END IF;
  IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system AND is_active) OR NOT private.system_participation_allowed(p_system,actor) THEN RETURN jsonb_build_object('status','forbidden');END IF;
  IF EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=actor) THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF EXISTS(SELECT 1 FROM private.system_admission_requests r WHERE r.game_system_id=p_system AND r.user_id=actor AND r.status='pending') THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF(SELECT count(*) FROM private.system_admission_requests r WHERE r.user_id=actor AND r.created_at>=now()-interval '24 hours')>=10 OR(SELECT count(*) FROM private.system_admission_requests r WHERE r.user_id=actor AND r.game_system_id=p_system AND r.created_at>=now()-interval '24 hours')>=3 OR(SELECT count(*) FROM private.system_admission_requests r WHERE r.user_id=actor AND r.status='pending')>=5 THEN RETURN jsonb_build_object('status','quota_exceeded');END IF;
  INSERT INTO private.system_admission_requests(game_system_id,user_id,message,idempotency_key,initial_payload) VALUES(p_system,actor,NULLIF(private.management_trim(p_payload->>'message'),''),v_key,p_payload) RETURNING * INTO request_row;
 ELSE
  IF p_action='decide' AND NOT manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
  SELECT * INTO request_row FROM private.system_admission_requests r WHERE r.id=p_request AND r.game_system_id=p_system AND(manage OR r.user_id=actor) FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
  IF p_action='decide' THEN
   IF p_payload-ARRAY['decision','response','expected_revision','idempotency_key']<>'{}'::jsonb OR p_payload->>'decision' IS NULL OR p_payload->>'decision' NOT IN ('approve','reject') OR(p_payload->>'response' IS NOT NULL AND(jsonb_typeof(p_payload->'response')<>'string' OR private.management_text_length(p_payload->>'response')>2000)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   v_key:=(p_payload->>'idempotency_key')::uuid;IF v_key IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF request_row.decision_key=v_key THEN IF request_row.decision_payload<>p_payload THEN RETURN jsonb_build_object('status','conflict');END IF;RETURN jsonb_build_object('status','ok','data',jsonb_build_object('request',private.system_admission_json(request_row)));END IF;
  ELSIF p_action<>'cancel' OR request_row.user_id<>actor OR p_payload-ARRAY['expected_revision']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','forbidden');END IF;
  IF request_row.status<>'pending' OR jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' IS DISTINCT FROM request_row.revision::text THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF p_action='decide' AND p_payload->>'decision'='approve' THEN
   IF NOT private.system_participation_allowed(p_system,request_row.user_id) THEN RETURN jsonb_build_object('status','forbidden');END IF;
   IF EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=request_row.user_id) THEN RETURN jsonb_build_object('status','conflict');END IF;
   UPDATE private.system_admission_requests SET status='approved' WHERE id=request_row.id;
   IF NOT private.admit_system_user(p_system,request_row.user_id) THEN RAISE EXCEPTION 'Admission forbidden' USING ERRCODE='42501';END IF;
  END IF;
  UPDATE private.system_admission_requests r SET status=CASE WHEN p_action='cancel' THEN 'cancelled' WHEN p_payload->>'decision'='approve' THEN 'approved' ELSE 'rejected' END,response=NULLIF(private.management_trim(p_payload->>'response'),''),revision=r.revision+1,decision_key=v_key,decision_payload=CASE WHEN p_action='decide' THEN p_payload ELSE NULL END,decided_by=CASE WHEN p_action='decide' THEN actor ELSE NULL END,updated_at=clock_timestamp() WHERE r.id=p_request RETURNING * INTO request_row;
  IF p_action='decide' THEN INSERT INTO public.notifications(recipient_user_id,game_system_id,type,payload,deduplication_key) VALUES(request_row.user_id,p_system,'system_admission',jsonb_build_object('request_id',request_row.id,'status',request_row.status,'response',request_row.response),'admission:'||request_row.id||':'||request_row.revision) ON CONFLICT(recipient_user_id,deduplication_key) WHERE deduplication_key IS NOT NULL DO NOTHING;END IF;
 END IF;
 INSERT INTO private.system_admission_history(request_id,game_system_id,actor_user_id,action,snapshot) VALUES(request_row.id,p_system,actor,p_action,private.system_admission_json(request_row));
 INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_id) VALUES(p_system,actor,request_row.user_id,'admission_'||p_action,request_row.id);
 RETURN jsonb_build_object('status','ok','data',jsonb_build_object('request',private.system_admission_json(request_row)));
EXCEPTION WHEN insufficient_privilege THEN RETURN jsonb_build_object('status','forbidden');WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');WHEN foreign_key_violation OR unique_violation THEN RETURN jsonb_build_object('status','conflict');END $$;
REVOKE ALL ON FUNCTION private.system_admission_json(private.system_admission_requests),public.manage_system_admission(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_system_admission(TEXT,UUID,UUID,JSONB) TO authenticated;

DO $$ DECLARE source TEXT;BEGIN
 source:=pg_get_functiondef('private._manage_game_system_lifecycle(uuid,text)'::regprocedure);
 IF position('DELETE FROM public.notifications WHERE game_system_id = p_system_id;' IN source)=0 THEN RAISE EXCEPTION 'Unexpected system deletion routine';END IF;
 source:=replace(source,'DELETE FROM public.notifications WHERE game_system_id = p_system_id;',E'DELETE FROM private.system_community_posts WHERE game_system_id=p_system_id;\nDELETE FROM private.community_votes WHERE game_system_id=p_system_id;\nDELETE FROM private.community_polls WHERE game_system_id=p_system_id;\nDELETE FROM private.community_suggestions WHERE game_system_id=p_system_id;\nDELETE FROM private.system_admission_requests WHERE game_system_id=p_system_id;\nDELETE FROM private.system_event_registrations WHERE game_system_id=p_system_id;\nDELETE FROM private.system_event_reward_grants WHERE game_system_id=p_system_id;\nDELETE FROM private.system_event_reward_plans WHERE game_system_id=p_system_id;\nDELETE FROM public.game_system_events WHERE game_system_id=p_system_id;\nDELETE FROM private.system_event_series WHERE game_system_id=p_system_id;\nDELETE FROM public.notifications WHERE game_system_id = p_system_id;');EXECUTE source;
END $$;
CREATE FUNCTION private.lock_membership_system() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN PERFORM 1 FROM public.game_systems WHERE id=NEW.game_system_id FOR UPDATE;RETURN NEW;END $$;
CREATE TRIGGER admission_membership_lock BEFORE INSERT ON public.game_system_memberships FOR EACH ROW EXECUTE FUNCTION private.lock_membership_system();
CREATE FUNCTION private.reconcile_system_admission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE request_row private.system_admission_requests%ROWTYPE;BEGIN
 IF NEW.status<>'active' THEN RETURN NULL;END IF;
 FOR request_row IN UPDATE private.system_admission_requests SET status='approved',response='Entrada concluída por outro caminho autorizado.',revision=revision+1,updated_at=clock_timestamp() WHERE game_system_id=NEW.game_system_id AND user_id=NEW.user_id AND status='pending' RETURNING * LOOP
 INSERT INTO private.system_admission_history(request_id,game_system_id,actor_user_id,action,snapshot) VALUES(request_row.id,NEW.game_system_id,private.system_lobby_user_id(),'entry_completed',private.system_admission_json(request_row));
 INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_id) VALUES(NEW.game_system_id,private.system_lobby_user_id(),NEW.user_id,'admission_entry_completed',request_row.id);
 INSERT INTO public.notifications(recipient_user_id,game_system_id,type,payload,deduplication_key) VALUES(NEW.user_id,NEW.game_system_id,'system_admission',jsonb_build_object('request_id',request_row.id,'status','approved','response',request_row.response),'admission:'||request_row.id||':'||request_row.revision) ON CONFLICT(recipient_user_id,deduplication_key) WHERE deduplication_key IS NOT NULL DO NOTHING;
 END LOOP;RETURN NULL;END $$;
CREATE TRIGGER reconcile_system_admission AFTER INSERT OR UPDATE OF status ON public.game_system_memberships FOR EACH ROW EXECUTE FUNCTION private.reconcile_system_admission();
REVOKE ALL ON FUNCTION private.lock_membership_system(),private.reconcile_system_admission() FROM PUBLIC,anon,authenticated;
COMMIT;
