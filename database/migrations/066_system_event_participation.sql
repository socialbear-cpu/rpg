BEGIN;
CREATE TABLE private.system_event_series(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,definition JSONB NOT NULL,revision BIGINT NOT NULL DEFAULT 1,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(id,game_system_id));
ALTER TABLE public.game_system_events ADD COLUMN series_id UUID,ADD COLUMN series_ordinal INTEGER,ADD CONSTRAINT event_series_scope FOREIGN KEY(series_id,game_system_id) REFERENCES private.system_event_series(id,game_system_id),ADD CONSTRAINT event_series_ordinal UNIQUE(series_id,series_ordinal);
CREATE FUNCTION private.advance_event_series_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN UPDATE private.system_event_series SET revision=revision+1 WHERE id=CASE WHEN TG_OP='DELETE' THEN OLD.series_id ELSE NEW.series_id END;RETURN NULL;END $$;
CREATE TRIGGER advance_event_series_revision AFTER INSERT OR UPDATE OR DELETE ON public.game_system_events FOR EACH ROW EXECUTE FUNCTION private.advance_event_series_revision();
REVOKE ALL ON FUNCTION private.advance_event_series_revision() FROM PUBLIC,anon,authenticated;
CREATE TABLE private.system_event_registrations(
 event_id UUID NOT NULL,game_system_id UUID NOT NULL,user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered','cancelled')),attendance TEXT NOT NULL DEFAULT 'unvalidated' CHECK(attendance IN ('unvalidated','present','absent')),
 revision BIGINT NOT NULL DEFAULT 1,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(event_id,user_id),FOREIGN KEY(event_id,game_system_id) REFERENCES public.game_system_events(id,game_system_id));
CREATE INDEX event_registration_character ON private.system_event_registrations(character_id,event_id);
CREATE TABLE private.system_event_registration_requests(user_id UUID NOT NULL,event_id UUID NOT NULL,idempotency_key UUID NOT NULL,character_id UUID NOT NULL,registration_revision BIGINT NOT NULL,PRIMARY KEY(user_id,event_id,idempotency_key),FOREIGN KEY(event_id,user_id) REFERENCES private.system_event_registrations(event_id,user_id) ON DELETE CASCADE);
ALTER TABLE private.system_event_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.system_event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.system_event_registration_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_event_series,private.system_event_registrations,private.system_event_registration_requests FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION private.system_event_registered_count(p_event UUID) RETURNS INTEGER LANGUAGE sql STABLE SET search_path='' AS $$ SELECT count(*)::integer FROM private.system_event_registrations r WHERE r.event_id=p_event AND r.status='registered'; $$;
DO $$ DECLARE source TEXT;BEGIN source:=pg_get_functiondef('private.system_event_json(public.game_system_events)'::regprocedure);source:=replace(source,'''registered_count'',private.system_event_registered_count(p_event.id)', '''registered_count'',private.system_event_registered_count(p_event.id),''series_id'',p_event.series_id,''series_ordinal'',p_event.series_ordinal,''series_revision'',(SELECT revision FROM private.system_event_series WHERE id=p_event.series_id)');EXECUTE source;END $$;
CREATE FUNCTION private.event_registration_json(r private.system_event_registrations) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$ SELECT jsonb_build_object('user_id',r.user_id,'character_id',r.character_id,'status',r.status,'attendance',r.attendance,'revision',r.revision,'updated_at',r.updated_at); $$;
CREATE FUNCTION private.event_series_preview(p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE v_frequency TEXT:=p_payload->>'frequency';v_count INTEGER;v_start TIMESTAMP;v_end TIMESTAMP;v_candidate TIMESTAMP;v_candidate_end TIMESTAMP;v_result JSONB:='[]';v_i INTEGER;v_skip BOOLEAN;v_choices JSONB;v_start_options JSONB;v_end_options JSONB;v_ready BOOLEAN:=true;v_s TIMESTAMPTZ;v_e TIMESTAMPTZ;
BEGIN
 IF jsonb_typeof(p_payload)<>'object' OR p_payload-ARRAY['title','description','timezone','local_starts_at','local_ends_at','location_id','registration_enabled','capacity','expected_revision','frequency','count','choices']<>'{}'::jsonb OR v_frequency IS NULL OR v_frequency NOT IN ('daily','weekly','monthly') OR jsonb_typeof(p_payload->'count') IS DISTINCT FROM 'number' OR (p_payload->>'count')::numeric<>trunc((p_payload->>'count')::numeric) OR (p_payload->>'count')::numeric NOT BETWEEN 1 AND 52 OR jsonb_typeof(p_payload->'choices') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid series' USING ERRCODE='22023';END IF;
 v_count:=(p_payload->>'count')::integer;PERFORM private.event_time_candidates(p_payload->>'local_starts_at',p_payload->>'timezone');PERFORM private.event_time_candidates(p_payload->>'local_ends_at',p_payload->>'timezone');v_start:=(p_payload->>'local_starts_at')::timestamp;v_end:=(p_payload->>'local_ends_at')::timestamp;
 IF v_end<=v_start OR v_end-v_start>interval '7 days' THEN RAISE EXCEPTION 'Invalid series duration' USING ERRCODE='22023';END IF;
 FOR v_i IN 0..v_count-1 LOOP
  v_candidate:=v_start+CASE v_frequency WHEN 'daily' THEN make_interval(days=>v_i) WHEN 'weekly' THEN make_interval(days=>7*v_i) ELSE make_interval(months=>v_i) END;
  IF v_candidate>=v_start+interval '12 months' THEN RAISE EXCEPTION 'Series exceeds twelve months' USING ERRCODE='22023';END IF;
  IF v_frequency='monthly' AND extract(day FROM v_candidate)<>extract(day FROM v_start) THEN CONTINUE;END IF;
  v_candidate_end:=v_candidate+(v_end-v_start);v_choices:=COALESCE(p_payload->'choices'->v_i::text,'{}');
  IF jsonb_typeof(v_choices)<>'object' OR v_choices-ARRAY['skip','start_offset_seconds','end_offset_seconds']<>'{}'::jsonb OR(v_choices ? 'skip' AND jsonb_typeof(v_choices->'skip')<>'boolean') THEN RAISE EXCEPTION 'Invalid choice' USING ERRCODE='22023';END IF;
  v_skip:=COALESCE((v_choices->>'skip')::boolean,false);v_start_options:=private.event_time_candidates(to_char(v_candidate,'YYYY-MM-DD"T"HH24:MI'),p_payload->>'timezone');v_end_options:=private.event_time_candidates(to_char(v_candidate_end,'YYYY-MM-DD"T"HH24:MI'),p_payload->>'timezone');
  SELECT(o->>'instant')::timestamptz INTO v_s FROM jsonb_array_elements(v_start_options)o WHERE(jsonb_array_length(v_start_options)=1 AND NOT v_choices ? 'start_offset_seconds') OR o->>'offset_seconds'=v_choices->>'start_offset_seconds' LIMIT 1;
  SELECT(o->>'instant')::timestamptz INTO v_e FROM jsonb_array_elements(v_end_options)o WHERE(jsonb_array_length(v_end_options)=1 AND NOT v_choices ? 'end_offset_seconds') OR o->>'offset_seconds'=v_choices->>'end_offset_seconds' LIMIT 1;
  IF NOT v_skip AND(v_s IS NULL OR v_e IS NULL OR v_e<=v_s) THEN v_ready:=false;END IF;
  v_result:=v_result||jsonb_build_array(jsonb_build_object('ordinal',v_i,'local_starts_at',to_char(v_candidate,'YYYY-MM-DD"T"HH24:MI'),'local_ends_at',to_char(v_candidate_end,'YYYY-MM-DD"T"HH24:MI'),'start_options',v_start_options,'end_options',v_end_options,'skipped',v_skip,'starts_at',v_s,'ends_at',v_e));
 END LOOP;
 IF jsonb_array_length(v_result)=0 THEN RAISE EXCEPTION 'Empty series' USING ERRCODE='22023';END IF;
 RETURN jsonb_build_object('occurrences',v_result,'ready',v_ready);
END $$;
CREATE FUNCTION public.manage_event_participation(p_action TEXT,p_system UUID,p_event UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.system_lobby_user_id();manage BOOLEAN;event public.game_system_events%ROWTYPE;registration private.system_event_registrations%ROWTYPE;v_before JSONB;v_data JSONB;v_preview JSONB;v_series UUID;v_occ JSONB;v_saved JSONB;v_events JSONB:='[]';v_target UUID;v_character UUID;v_key UUID;v_request private.system_event_registration_requests%ROWTYPE;v_revision BIGINT;v_page INTEGER;v_size INTEGER;v_head BIGINT;v_choice JSONB;v_input JSONB;
BEGIN
 IF actor IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','forbidden');END IF;
 PERFORM 1 FROM public.game_systems s WHERE s.id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 actor:=private.system_lobby_user_id();IF actor IS NULL THEN RETURN jsonb_build_object('status','forbidden');END IF;
 manage:=private.has_system_role(p_system,ARRAY['owner']);
 IF NOT manage AND(NOT private.system_participation_allowed(p_system) OR NOT private.can_access_game_system(p_system) OR NOT private.has_system_role(p_system,ARRAY['user','mod','owner'])) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF p_action IN ('series_preview','series_create') THEN
  IF NOT manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
  v_preview:=private.event_series_preview(p_payload);
  IF p_action='series_preview' THEN RETURN jsonb_build_object('status','ok','data',v_preview);END IF;
  IF NOT(v_preview->>'ready')::boolean THEN RETURN jsonb_build_object('status','invalid_time');END IF;
  INSERT INTO private.system_event_series(game_system_id,definition) VALUES(p_system,p_payload) RETURNING id INTO v_series;
  FOR v_occ IN SELECT value FROM jsonb_array_elements(v_preview->'occurrences') LOOP
   IF(v_occ->>'skipped')::boolean THEN CONTINUE;END IF;
   v_saved:=public.manage_system_event('save_legacy',p_system,NULL,(p_payload-ARRAY['frequency','count','choices','local_starts_at','local_ends_at'])||jsonb_build_object('starts_at',v_occ->>'starts_at','ends_at',v_occ->>'ends_at'));
   IF v_saved->>'status'<>'ok' THEN RAISE EXCEPTION 'Invalid series event' USING ERRCODE='22023';END IF;
   UPDATE public.game_system_events SET series_id=v_series,series_ordinal=(v_occ->>'ordinal')::integer WHERE id=(v_saved#>>'{data,event,id}')::uuid RETURNING * INTO event;
   INSERT INTO private.system_event_history(game_system_id,event_id,actor_user_id,action,before_snapshot,after_snapshot) VALUES(p_system,event.id,actor,'series_link',v_saved#>'{data,event}',private.system_event_json(event));
   v_events:=v_events||jsonb_build_array(private.system_event_json(event));
  END LOOP;
  IF jsonb_array_length(v_events)=0 THEN RAISE EXCEPTION 'All occurrences skipped' USING ERRCODE='22023';END IF;
  SELECT jsonb_agg(private.system_event_json(e) ORDER BY e.series_ordinal) INTO v_events FROM public.game_system_events e WHERE e.series_id=v_series;
  RETURN jsonb_build_object('status','ok','data',jsonb_build_object('series_id',v_series,'events',v_events));
 END IF;
 SELECT * INTO event FROM public.game_system_events e WHERE e.id=p_event AND e.game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF p_action='participants' THEN
  IF p_payload-ARRAY['page','page_size']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;v_page:=COALESCE((p_payload->>'page')::integer,1);v_size:=COALESCE((p_payload->>'page_size')::integer,20);IF v_page NOT BETWEEN 1 AND 100000 OR v_size NOT BETWEEN 1 AND 100 THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT jsonb_build_object('mine',(SELECT private.event_registration_json(own) FROM private.system_event_registrations own WHERE own.event_id=p_event AND own.user_id=actor),'registrations',COALESCE((SELECT jsonb_agg(private.event_registration_json(r)||jsonb_build_object('character_name',c.character_name,'display_name',COALESCE(pr.display_name,pr.username)) ORDER BY r.created_at,r.user_id) FROM(SELECT * FROM private.system_event_registrations x WHERE x.event_id=p_event AND(manage OR x.user_id=actor) ORDER BY x.created_at,x.user_id LIMIT v_size OFFSET(v_page-1)*v_size)r JOIN public.characters c ON c.id=r.character_id LEFT JOIN public.user_profiles pr ON pr.user_id=r.user_id),'[]'::jsonb),'total',(SELECT count(*) FROM private.system_event_registrations x WHERE x.event_id=p_event AND(manage OR x.user_id=actor)),'page',v_page,'page_size',v_size,'registered_count',private.system_event_registered_count(p_event),'capacity',event.capacity) INTO v_data;
  RETURN jsonb_build_object('status','ok','data',v_data);
 END IF;
 IF p_action IN ('series_future','series_future_preview') THEN
  IF NOT manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
  SELECT revision INTO v_head FROM private.system_event_series WHERE id=event.series_id;
  IF event.series_id IS NULL OR event.status<>'scheduled' OR event.starts_at<=now() OR p_payload->>'expected_revision' IS DISTINCT FROM event.revision::text OR p_payload->>'expected_series_revision' IS DISTINCT FROM v_head::text THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF jsonb_typeof(p_payload->'future_choices') IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each(p_payload->'future_choices') c WHERE c.key !~ '^(?:[0-9]|[1-4][0-9]|5[01])$') THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_series:=event.series_id;v_data:=jsonb_build_object('ready',true,'occurrences','[]'::jsonb);
  FOR event IN SELECT * FROM public.game_system_events e WHERE e.series_id=v_series AND e.starts_at>=event.starts_at AND e.starts_at>now() AND e.status='scheduled' ORDER BY e.starts_at,e.id FOR UPDATE LOOP
   v_choice:=COALESCE(p_payload->'future_choices'->event.series_ordinal::text,'{}'::jsonb);
   v_input:=(p_payload-ARRAY['expected_series_revision','future_choices','start_offset_seconds','end_offset_seconds','local_starts_at','local_ends_at'])||jsonb_build_object('expected_revision',event.revision,'local_starts_at',to_char(event.starts_at AT TIME ZONE(p_payload->>'timezone'),'YYYY-MM-DD')||substring(p_payload->>'local_starts_at',11),'local_ends_at',to_char(event.ends_at AT TIME ZONE(p_payload->>'timezone'),'YYYY-MM-DD')||substring(p_payload->>'local_ends_at',11));
   v_preview:=private.event_series_preview(v_input||jsonb_build_object('frequency','daily','count',1,'choices',jsonb_build_object('0',v_choice)));
   v_occ:=(v_preview#>'{occurrences,0}')||jsonb_build_object('ordinal',event.series_ordinal);
   v_data:=jsonb_build_object('ready',(v_data->>'ready')::boolean AND(v_preview->>'ready')::boolean,'occurrences',(v_data->'occurrences')||jsonb_build_array(v_occ));
   IF p_action='series_future_preview' OR(v_occ->>'skipped')::boolean THEN CONTINUE;END IF;
   IF NOT(v_preview->>'ready')::boolean THEN RAISE EXCEPTION 'Future time choice required' USING ERRCODE='40001';END IF;
   v_saved:=public.manage_system_event('save',p_system,event.id,v_input||(v_choice-'skip'));
   IF v_saved->>'status'<>'ok' THEN RAISE EXCEPTION 'Future update conflicts' USING ERRCODE='40001';END IF;
   v_events:=v_events||jsonb_build_array(v_saved#>'{data,event}');
  END LOOP;
  IF p_action='series_future_preview' THEN RETURN jsonb_build_object('status','ok','data',v_data);END IF;
  RETURN jsonb_build_object('status','ok','data',jsonb_build_object('events',v_events));
 END IF;
 IF p_action='attendance' AND NOT manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
 v_target:=CASE WHEN p_action='attendance' THEN(p_payload->>'user_id')::uuid ELSE actor END;
 SELECT * INTO registration FROM private.system_event_registrations r WHERE r.event_id=p_event AND r.user_id=v_target FOR UPDATE;
 IF FOUND THEN v_before:=private.event_registration_json(registration);END IF;
 IF p_action='register' THEN
  IF p_payload-ARRAY['character_id','idempotency_key','expected_revision']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_character:=(p_payload->>'character_id')::uuid;v_key:=(p_payload->>'idempotency_key')::uuid;
  IF v_key IS NULL OR v_character IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT * INTO v_request FROM private.system_event_registration_requests r WHERE r.user_id=actor AND r.event_id=p_event AND r.idempotency_key=v_key;
  IF FOUND THEN
   IF v_request.character_id<>v_character OR registration.status<>'registered' OR registration.revision<>v_request.registration_revision THEN RETURN jsonb_build_object('status','conflict');END IF;
   RETURN jsonb_build_object('status','ok','data',jsonb_build_object('registration',private.event_registration_json(registration)));
  END IF;
  IF NOT event.registration_enabled OR event.status<>'scheduled' OR event.starts_at<=now() THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF registration.event_id IS NOT NULL AND p_payload->>'expected_revision' IS DISTINCT FROM registration.revision::text THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF NOT private.system_participation_allowed(p_system,actor) OR NOT EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=p_system AND m.user_id=actor AND m.status='active') THEN RETURN jsonb_build_object('status','forbidden');END IF;
  PERFORM 1 FROM public.characters c WHERE c.id=v_character AND c.user_id=actor AND c.game_system_id=p_system AND c.status='active' FOR SHARE;IF NOT FOUND THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF (registration.event_id IS NULL OR registration.status='cancelled') AND private.system_event_registered_count(p_event)>=event.capacity THEN RETURN jsonb_build_object('status','full');END IF;
  INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id) VALUES(p_event,p_system,actor,v_character) ON CONFLICT(event_id,user_id) DO UPDATE SET character_id=v_character,status='registered',attendance='unvalidated',revision=private.system_event_registrations.revision+1,updated_at=clock_timestamp() RETURNING * INTO registration;
  INSERT INTO private.system_event_registration_requests(user_id,event_id,idempotency_key,character_id,registration_revision) VALUES(actor,p_event,v_key,v_character,registration.revision);
 ELSIF p_action IN ('cancel_registration','attendance') THEN
  IF registration.event_id IS NULL THEN RETURN jsonb_build_object('status','not_found');END IF;
  IF jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' IS DISTINCT FROM registration.revision::text THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF p_action='cancel_registration' THEN
   IF p_payload-ARRAY['expected_revision']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF event.status<>'scheduled' OR event.starts_at<=now() OR registration.status<>'registered' THEN RETURN jsonb_build_object('status','conflict');END IF;
   UPDATE private.system_event_registrations SET status='cancelled',revision=revision+1,updated_at=clock_timestamp() WHERE event_id=p_event AND user_id=actor RETURNING * INTO registration;
  ELSE
   IF p_payload-ARRAY['user_id','attendance','expected_revision']<>'{}'::jsonb OR p_payload->>'attendance' IS NULL OR p_payload->>'attendance' NOT IN ('present','absent','unvalidated') THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF event.status<>'in_progress' OR registration.status<>'registered' THEN RETURN jsonb_build_object('status','conflict');END IF;
   UPDATE private.system_event_registrations SET attendance=p_payload->>'attendance',revision=revision+1,updated_at=clock_timestamp() WHERE event_id=p_event AND user_id=v_target RETURNING * INTO registration;
  END IF;
 ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
 INSERT INTO private.system_event_history(game_system_id,event_id,actor_user_id,action,before_snapshot,after_snapshot) VALUES(p_system,p_event,actor,p_action,jsonb_build_object('registration',v_before),jsonb_build_object('registration',private.event_registration_json(registration)));
 RETURN jsonb_build_object('status','ok','data',jsonb_build_object('registration',private.event_registration_json(registration)));
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR invalid_parameter_value OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');WHEN serialization_failure THEN RETURN jsonb_build_object('status','conflict');WHEN foreign_key_violation THEN RETURN jsonb_build_object('status','conflict');
END $$;
REVOKE ALL ON FUNCTION private.event_registration_json(private.system_event_registrations),private.event_series_preview(JSONB),public.manage_event_participation(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_event_participation(TEXT,UUID,UUID,JSONB) TO authenticated;
COMMIT;
