BEGIN;
CREATE FUNCTION private.management_trim(p_value TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$ SELECT btrim(p_value,chr(9)||chr(10)||chr(11)||chr(12)||chr(13)||chr(32)||chr(160)||chr(5760)||(SELECT string_agg(chr(n),'') FROM generate_series(8192,8202)n)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279)); $$;
CREATE FUNCTION private.management_text_length(p_value TEXT) RETURNS INTEGER LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$ SELECT char_length(p_value)+char_length(regexp_replace(p_value,U&'[^\+010000-\+10FFFF]','','g')); $$;
REVOKE ALL ON FUNCTION private.management_trim(TEXT),private.management_text_length(TEXT) FROM PUBLIC,anon,authenticated;
ALTER TABLE public.game_system_events
 ADD COLUMN timezone TEXT NOT NULL DEFAULT 'UTC',
 ADD COLUMN status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','in_progress','finished','cancelled')),
 ADD COLUMN revision BIGINT NOT NULL DEFAULT 1 CHECK(revision>0),
 ADD COLUMN location_id UUID,
 ADD COLUMN registration_enabled BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN capacity INTEGER CHECK(capacity BETWEEN 1 AND 500),
 ADD COLUMN finished_at TIMESTAMPTZ,
 ADD COLUMN cancelled_at TIMESTAMPTZ,
 ADD CONSTRAINT event_registration_capacity CHECK((registration_enabled AND capacity IS NOT NULL) OR (NOT registration_enabled AND capacity IS NULL)),
 ADD CONSTRAINT event_location_scope FOREIGN KEY(location_id,game_system_id) REFERENCES public.chats(id,game_system_id),
 ADD CONSTRAINT event_identity_scope UNIQUE(id,game_system_id);
UPDATE public.game_system_events e SET timezone=COALESCE(s.daily_login_timezone,'UTC'),status=CASE WHEN e.started_at IS NULL THEN 'scheduled' ELSE 'in_progress' END FROM public.game_systems s WHERE s.id=e.game_system_id;
CREATE INDEX system_event_status_date_idx ON public.game_system_events(game_system_id,status,starts_at,id);
CREATE TABLE private.system_event_history(
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 event_id UUID NOT NULL,actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
 action TEXT NOT NULL,before_snapshot JSONB,after_snapshot JSONB,occurred_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX system_event_history_lookup ON private.system_event_history(game_system_id,event_id,id DESC);
ALTER TABLE private.system_event_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_event_history FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.system_event_registered_count(p_event UUID) RETURNS INTEGER LANGUAGE sql STABLE SET search_path='' AS $$ SELECT 0; $$;
CREATE FUNCTION private.event_locality_json(p_system UUID,p_location UUID) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('location_id',c.id,'location_name',c.name) FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id WHERE c.id=p_location AND c.game_system_id=p_system AND(private.has_system_role(p_system,ARRAY['owner']) OR(c.status='active' AND NOT COALESCE(l.is_archived,false) AND private.chat_permission(c.id,'view')));
$$;
REVOKE ALL ON FUNCTION private.event_locality_json(UUID,UUID) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.system_event_json(p_event public.game_system_events) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',p_event.id,'game_system_id',p_event.game_system_id,'title',p_event.title,'description',p_event.description,'starts_at',p_event.starts_at,'ends_at',p_event.ends_at,'started_at',p_event.started_at,'created_at',p_event.created_at,'updated_at',p_event.updated_at,'timezone',p_event.timezone,'status',p_event.status,'revision',p_event.revision,'location_id',(private.event_locality_json(p_event.game_system_id,p_event.location_id)->'location_id'),'location_name',(private.event_locality_json(p_event.game_system_id,p_event.location_id)->'location_name'),'registration_enabled',p_event.registration_enabled,'capacity',p_event.capacity,'finished_at',p_event.finished_at,'cancelled_at',p_event.cancelled_at,'registered_count',private.system_event_registered_count(p_event.id));
$$;
CREATE FUNCTION private.event_time_candidates(p_local TEXT,p_timezone TEXT) RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE v_local TIMESTAMP;v_result JSONB;
BEGIN
 IF p_local IS NULL OR p_local !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$' OR NOT EXISTS(SELECT 1 FROM pg_timezone_names n WHERE n.name=p_timezone) THEN RAISE EXCEPTION 'Invalid local time' USING ERRCODE='22023';END IF;
 v_local:=p_local::timestamp;
 IF to_char(v_local,'YYYY-MM-DD"T"HH24:MI')<>p_local THEN RAISE EXCEPTION 'Invalid local time' USING ERRCODE='22023';END IF;
 WITH offsets AS(SELECT DISTINCT extract(epoch FROM ((t AT TIME ZONE p_timezone)-(t AT TIME ZONE 'UTC')))::integer AS seconds FROM generate_series((v_local AT TIME ZONE 'UTC')-interval '2 days',(v_local AT TIME ZONE 'UTC')+interval '2 days',interval '30 minutes') t),
 candidates AS(SELECT (v_local AT TIME ZONE 'UTC')-seconds*interval '1 second' instant,seconds FROM offsets)
 SELECT COALESCE(jsonb_agg(jsonb_build_object('instant',c.instant,'offset_seconds',c.seconds) ORDER BY c.instant),'[]') INTO v_result FROM candidates c WHERE c.instant AT TIME ZONE p_timezone=v_local;
 RETURN v_result;
END $$;
CREATE FUNCTION private.guard_system_event_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.id IS DISTINCT FROM OLD.id OR NEW.game_system_id IS DISTINCT FROM OLD.game_system_id THEN RAISE EXCEPTION 'Immutable event identity' USING ERRCODE='22023';END IF;
 NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER system_event_revision BEFORE UPDATE ON public.game_system_events FOR EACH ROW EXECUTE FUNCTION private.guard_system_event_revision();
CREATE FUNCTION public.manage_system_event(p_action TEXT,p_system UUID,p_event UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_actor UUID:=private.system_lobby_user_id();v_manage BOOLEAN;v_active BOOLEAN;v_event public.game_system_events%ROWTYPE;v_before JSONB;v_data JSONB;
 v_from DATE;v_to DATE;v_zone TEXT;v_page INTEGER;v_size INTEGER;v_status TEXT;
 v_starts TIMESTAMPTZ;v_ends TIMESTAMPTZ;v_start_options JSONB;v_end_options JSONB;
 v_location UUID;v_registration BOOLEAN;v_capacity INTEGER;v_revision BIGINT;
BEGIN
 IF v_actor IS NULL THEN RETURN jsonb_build_object('status','forbidden');END IF;
 v_manage:=private.has_system_role(p_system,ARRAY['owner']);
 SELECT s.is_active INTO v_active FROM public.game_systems s WHERE s.id=p_system;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF NOT v_manage AND (NOT v_active OR NOT private.can_access_game_system(p_system) OR NOT private.has_system_role(p_system,ARRAY['owner','mod','user'])) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 IF p_action='agenda' THEN
  IF NOT p_payload ?& ARRAY['from','to','timezone'] OR p_payload-ARRAY['from','to','timezone','status','page','page_size']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_from:=(p_payload->>'from')::date;v_to:=(p_payload->>'to')::date;v_zone:=p_payload->>'timezone';v_status:=p_payload->>'status';v_page:=COALESCE((p_payload->>'page')::integer,1);v_size:=COALESCE((p_payload->>'page_size')::integer,50);
  IF v_from IS NULL OR v_to IS NULL OR v_to<=v_from OR v_to-v_from>366 OR NOT EXISTS(SELECT 1 FROM pg_timezone_names n WHERE n.name=v_zone) OR v_page NOT BETWEEN 1 AND 100000 OR v_size NOT BETWEEN 1 AND 100 OR(v_status IS NOT NULL AND v_status NOT IN ('scheduled','in_progress','finished','cancelled')) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  WITH filtered AS(SELECT e.* FROM public.game_system_events e WHERE e.game_system_id=p_system AND e.starts_at<(v_to::timestamp AT TIME ZONE v_zone) AND e.ends_at>(v_from::timestamp AT TIME ZONE v_zone) AND(v_status IS NULL OR e.status=v_status)),paged AS(SELECT * FROM filtered ORDER BY starts_at,id LIMIT v_size OFFSET (v_page-1)*v_size)
  SELECT jsonb_build_object('days',COALESCE((SELECT jsonb_agg(jsonb_build_object('date',d.day::date,'count',d.total) ORDER BY d.day) FROM (SELECT day,count(f.id) total FROM generate_series(v_from::timestamp,(v_to-1)::timestamp,interval '1 day') day JOIN filtered f ON f.starts_at<((day+interval '1 day') AT TIME ZONE v_zone) AND f.ends_at>(day AT TIME ZONE v_zone) GROUP BY day) d),'[]'::jsonb),'events',COALESCE((SELECT jsonb_agg(private.system_event_json((SELECT e FROM public.game_system_events e WHERE e.id=p.id)) ORDER BY p.starts_at,p.id) FROM paged p),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
 ELSIF p_action='legacy_list' THEN
  IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT jsonb_build_object('events',COALESCE(jsonb_agg(private.system_event_json(e) ORDER BY e.starts_at,e.id),'[]'::jsonb)) INTO v_data FROM public.game_system_events e WHERE e.game_system_id=p_system;
 ELSIF p_action='details' THEN
  IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT * INTO v_event FROM public.game_system_events e WHERE e.id=p_event AND e.game_system_id=p_system;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;v_data:=jsonb_build_object('event',private.system_event_json(v_event));
 ELSE
  IF NOT v_manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
  IF p_action='time_preview' THEN
   IF NOT p_payload ?& ARRAY['timezone','local_starts_at','local_ends_at'] OR p_payload-ARRAY['timezone','local_starts_at','local_ends_at']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   v_data:=jsonb_build_object('start_options',private.event_time_candidates(p_payload->>'local_starts_at',p_payload->>'timezone'),'end_options',private.event_time_candidates(p_payload->>'local_ends_at',p_payload->>'timezone'));
  ELSIF p_action='history' THEN
   IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   SELECT jsonb_build_object('history',COALESCE(jsonb_agg(jsonb_build_object('id',h.id::text,'action',h.action,'occurred_at',h.occurred_at,'actor_name',COALESCE(pr.display_name,pr.username),'before',h.before_snapshot,'after',h.after_snapshot) ORDER BY h.id DESC),'[]')) INTO v_data FROM (SELECT * FROM private.system_event_history hist WHERE hist.game_system_id=p_system AND hist.event_id=p_event ORDER BY hist.id DESC LIMIT 100) h LEFT JOIN public.user_profiles pr ON pr.user_id=h.actor_user_id;
  ELSE
   SELECT s.is_active INTO v_active FROM public.game_systems s WHERE s.id=p_system FOR UPDATE;
   IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
   v_actor:=private.system_lobby_user_id();v_manage:=private.has_system_role(p_system,ARRAY['owner']);
   IF v_actor IS NULL OR NOT v_manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
   IF p_event IS NOT NULL THEN SELECT * INTO v_event FROM public.game_system_events e WHERE e.id=p_event AND e.game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;v_before:=private.system_event_json(v_event);END IF;
   IF p_event IS NOT NULL OR p_action='save' THEN
    IF jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR(p_payload->>'expected_revision')::numeric<>trunc((p_payload->>'expected_revision')::numeric) OR(p_payload->>'expected_revision')::numeric NOT BETWEEN 1 AND 9007199254740991 THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    v_revision:=(p_payload->>'expected_revision')::bigint;
    IF v_revision<>(CASE WHEN p_event IS NULL THEN 1 ELSE v_event.revision END) THEN RETURN jsonb_build_object('status','conflict');END IF;
   END IF;
   IF p_action IN ('save','save_legacy') THEN
    IF p_event IS NOT NULL AND v_event.status IN ('finished','cancelled') THEN RETURN jsonb_build_object('status','conflict');END IF;
    IF p_payload-ARRAY['title','description','timezone','local_starts_at','local_ends_at','starts_at','ends_at','location_id','registration_enabled','capacity','expected_revision','start_offset_seconds','end_offset_seconds']<>'{}'::jsonb OR jsonb_typeof(p_payload->'title') IS DISTINCT FROM 'string' OR private.management_text_length(private.management_trim(p_payload->>'title')) NOT BETWEEN 1 AND 120 OR (p_payload->>'description' IS NOT NULL AND(jsonb_typeof(p_payload->'description')<>'string' OR private.management_text_length(p_payload->>'description')>2000)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF (p_payload ? 'capacity' AND p_payload->'capacity'<>'null'::jsonb AND (jsonb_typeof(p_payload->'capacity')<>'number' OR (p_payload->>'capacity')::numeric<>trunc((p_payload->>'capacity')::numeric) OR (p_payload->>'capacity')::numeric NOT BETWEEN 1 AND 500)) OR(p_payload ? 'registration_enabled' AND jsonb_typeof(p_payload->'registration_enabled') IS DISTINCT FROM 'boolean') THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF EXISTS(SELECT 1 FROM jsonb_each(p_payload) x WHERE x.key IN ('start_offset_seconds','end_offset_seconds') AND(jsonb_typeof(x.value)<>'number' OR (x.value#>>'{}')::numeric<>trunc((x.value#>>'{}')::numeric) OR (x.value#>>'{}')::numeric NOT BETWEEN -86400 AND 86400)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    v_zone:=COALESCE(p_payload->>'timezone',v_event.timezone,'UTC');
    IF NOT EXISTS(SELECT 1 FROM pg_timezone_names n WHERE n.name=v_zone) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF p_action='save' THEN
     IF NOT p_payload ?& ARRAY['title','description','timezone','local_starts_at','local_ends_at','location_id','registration_enabled','capacity','expected_revision'] OR p_payload ?| ARRAY['starts_at','ends_at'] THEN RETURN jsonb_build_object('status','invalid_input');END IF;
     v_start_options:=private.event_time_candidates(p_payload->>'local_starts_at',v_zone);v_end_options:=private.event_time_candidates(p_payload->>'local_ends_at',v_zone);
     IF jsonb_array_length(v_start_options)=0 OR jsonb_array_length(v_end_options)=0 THEN RETURN jsonb_build_object('status','invalid_time');END IF;
     IF (jsonb_array_length(v_start_options)>1 AND p_payload->>'start_offset_seconds' IS NULL) OR(jsonb_array_length(v_end_options)>1 AND p_payload->>'end_offset_seconds' IS NULL) THEN RETURN jsonb_build_object('status','ambiguous_time');END IF;
     SELECT (o.value->>'instant')::timestamptz INTO v_starts FROM jsonb_array_elements(v_start_options) o WHERE p_payload->>'start_offset_seconds' IS NULL OR(o.value->>'offset_seconds')::integer=(p_payload->>'start_offset_seconds')::integer LIMIT 1;
     SELECT (o.value->>'instant')::timestamptz INTO v_ends FROM jsonb_array_elements(v_end_options) o WHERE p_payload->>'end_offset_seconds' IS NULL OR(o.value->>'offset_seconds')::integer=(p_payload->>'end_offset_seconds')::integer LIMIT 1;
    ELSE
     IF NOT p_payload ?& ARRAY['title','starts_at','ends_at'] OR p_payload ?| ARRAY['local_starts_at','local_ends_at','start_offset_seconds','end_offset_seconds'] THEN RETURN jsonb_build_object('status','invalid_input');END IF;v_starts:=(p_payload->>'starts_at')::timestamptz;v_ends:=(p_payload->>'ends_at')::timestamptz;
    END IF;
    IF p_action='save' AND p_event IS NOT NULL THEN
     IF v_starts=v_event.starts_at-((v_event.starts_at AT TIME ZONE v_zone)-date_trunc('minute',v_event.starts_at AT TIME ZONE v_zone)) THEN v_starts:=v_event.starts_at;END IF;
     IF v_ends=v_event.ends_at-((v_event.ends_at AT TIME ZONE v_zone)-date_trunc('minute',v_event.ends_at AT TIME ZONE v_zone)) THEN v_ends:=v_event.ends_at;END IF;
    END IF;
    IF v_starts IS NULL OR v_ends IS NULL OR v_ends<=v_starts THEN RETURN jsonb_build_object('status','invalid_time');END IF;
    v_location:=COALESCE((p_payload->>'location_id')::uuid,CASE WHEN p_payload ? 'location_id' THEN NULL ELSE v_event.location_id END);
    v_registration:=COALESCE((p_payload->>'registration_enabled')::boolean,v_event.registration_enabled,false);v_capacity:=CASE WHEN p_payload ? 'capacity' THEN(p_payload->>'capacity')::integer ELSE v_event.capacity END;
    IF p_action='save' AND jsonb_typeof(p_payload->'registration_enabled') IS DISTINCT FROM 'boolean' OR(v_registration AND(v_capacity IS NULL OR v_capacity NOT BETWEEN 1 AND 500)) OR(NOT v_registration AND v_capacity IS NOT NULL) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF COALESCE(v_capacity,0)<private.system_event_registered_count(p_event) THEN RETURN jsonb_build_object('status','conflict');END IF;
    IF v_location IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id WHERE c.id=v_location AND c.game_system_id=p_system AND c.status='active' AND NOT COALESCE(l.is_archived,false)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF p_event IS NULL THEN INSERT INTO public.game_system_events(game_system_id,title,description,starts_at,ends_at,timezone,location_id,registration_enabled,capacity) VALUES(p_system,private.management_trim(p_payload->>'title'),NULLIF(private.management_trim(p_payload->>'description'),''),v_starts,v_ends,v_zone,v_location,v_registration,v_capacity) RETURNING * INTO v_event;
    ELSE UPDATE public.game_system_events e SET title=private.management_trim(p_payload->>'title'),description=NULLIF(private.management_trim(p_payload->>'description'),''),starts_at=v_starts,ends_at=v_ends,timezone=v_zone,location_id=v_location,registration_enabled=v_registration,capacity=v_capacity WHERE e.id=p_event RETURNING * INTO v_event;END IF;
   ELSE
    IF p_event IS NULL OR p_payload-ARRAY['expected_revision']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
    IF p_action IN ('start','finish') AND NOT v_active THEN RETURN jsonb_build_object('status','forbidden');END IF;
    IF p_action='start' THEN
     IF v_event.status<>'scheduled' THEN RETURN jsonb_build_object('status','conflict');END IF;
     UPDATE public.game_system_events e SET status='in_progress',started_at=clock_timestamp() WHERE e.id=p_event RETURNING * INTO v_event;
    ELSIF p_action='finish' THEN
     IF v_event.status<>'in_progress' THEN RETURN jsonb_build_object('status','conflict');END IF;
     UPDATE public.game_system_events e SET status='finished',finished_at=clock_timestamp() WHERE e.id=p_event RETURNING * INTO v_event;
    ELSIF p_action='cancel' THEN
     IF v_event.status NOT IN ('scheduled','in_progress') THEN RETURN jsonb_build_object('status','conflict');END IF;
     UPDATE public.game_system_events e SET status='cancelled',cancelled_at=clock_timestamp() WHERE e.id=p_event RETURNING * INTO v_event;
    ELSIF p_action='delete' THEN
     IF v_event.status<>'scheduled' OR private.system_event_registered_count(p_event)>0 OR EXISTS(SELECT 1 FROM private.system_event_history h WHERE h.event_id=p_event AND h.action<>'create') THEN RETURN jsonb_build_object('status','conflict');END IF;
     DELETE FROM public.game_system_events e WHERE e.id=p_event;
    ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
   END IF;
   v_data:=jsonb_build_object('event',private.system_event_json(v_event));
   INSERT INTO private.system_event_history(game_system_id,event_id,actor_user_id,action,before_snapshot,after_snapshot) VALUES(p_system,v_event.id,v_actor,CASE WHEN p_action IN ('save','save_legacy') THEN CASE WHEN p_event IS NULL THEN 'create' ELSE 'update' END ELSE p_action END,v_before,CASE WHEN p_action='delete' THEN NULL ELSE v_data->'event' END);
   INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,v_actor,p_action||'_event',v_event.id);
  END IF;
 END IF;
 RETURN jsonb_build_object('status','ok','data',v_data);
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR invalid_parameter_value OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');
 WHEN foreign_key_violation THEN RETURN jsonb_build_object('status','conflict');
END $$;
REVOKE INSERT,UPDATE,DELETE ON public.game_system_events FROM PUBLIC,anon,authenticated;
DO $$ DECLARE v_columns TEXT;BEGIN SELECT string_agg(quote_ident(attname),',') INTO v_columns FROM pg_attribute WHERE attrelid='public.game_system_events'::regclass AND attnum>0 AND NOT attisdropped;EXECUTE 'REVOKE INSERT ('||v_columns||'), UPDATE ('||v_columns||') ON public.game_system_events FROM PUBLIC,anon,authenticated';END $$;
REVOKE ALL ON FUNCTION private.system_event_registered_count(UUID),private.system_event_json(public.game_system_events),private.event_time_candidates(TEXT,TEXT),private.guard_system_event_revision(),public.manage_system_event(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_system_event(TEXT,UUID,UUID,JSONB) TO authenticated;
DO $$ DECLARE v_source TEXT;BEGIN
 v_source:=pg_get_functiondef('private.system_administration(text,uuid,uuid,jsonb)'::regprocedure);
 IF position('SELECT * FROM public.game_system_events WHERE' IN v_source)=0 THEN RAISE EXCEPTION 'Unexpected overview event projection';END IF;
 v_source:=replace(v_source,'SELECT * FROM public.game_system_events WHERE','SELECT id,game_system_id,title,description,starts_at,ends_at,started_at,created_at,updated_at FROM public.game_system_events WHERE');
 v_source:=replace(v_source,'ends_at>=now() ORDER BY starts_at,id LIMIT 10','ends_at>=now() AND status NOT IN (''finished'',''cancelled'') ORDER BY starts_at,id LIMIT 10');EXECUTE v_source;
END $$;
REVOKE SELECT ON public.game_system_events FROM authenticated;
DO $$ DECLARE cols TEXT;BEGIN SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute WHERE attrelid='public.game_system_events'::regclass AND attnum>0 AND NOT attisdropped AND attname<>'location_id';EXECUTE 'GRANT SELECT ('||cols||') ON public.game_system_events TO authenticated';END $$;
COMMIT;
