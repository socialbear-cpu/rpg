BEGIN;
CREATE FUNCTION private.is_valid_progression(p_rule JSONB) RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE point JSONB; previous NUMERIC:=-1; value NUMERIC;
BEGIN
 IF jsonb_typeof(p_rule) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF p_rule->>'mode'='linear' THEN
  RETURN p_rule ?& ARRAY['mode','cost'] AND p_rule-ARRAY['mode','cost']='{}'::jsonb
   AND jsonb_typeof(p_rule->'cost')='number' AND p_rule->>'cost' ~ '^[0-9]+$' AND (p_rule->>'cost')::numeric BETWEEN 1 AND 1000000;
 ELSIF p_rule->>'mode'='progressive' THEN
  RETURN p_rule ?& ARRAY['mode','base','increment'] AND p_rule-ARRAY['mode','base','increment']='{}'::jsonb
   AND jsonb_typeof(p_rule->'base')='number' AND p_rule->>'base' ~ '^[0-9]+$' AND (p_rule->>'base')::numeric BETWEEN 1 AND 1000000
   AND jsonb_typeof(p_rule->'increment')='number' AND p_rule->>'increment' ~ '^[0-9]+$' AND (p_rule->>'increment')::numeric BETWEEN 0 AND 1000000;
 ELSIF p_rule->>'mode'='custom' THEN
  IF NOT p_rule ?& ARRAY['mode','thresholds'] OR p_rule-ARRAY['mode','thresholds']<>'{}'::jsonb
   OR jsonb_typeof(p_rule->'thresholds') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(p_rule->'thresholds') NOT BETWEEN 2 AND 500 OR p_rule->'thresholds'->>0<>'0' THEN RETURN false; END IF;
  FOR point IN SELECT v FROM jsonb_array_elements(p_rule->'thresholds') a(v) LOOP
   IF jsonb_typeof(point)<>'number' OR point::text !~ '^[0-9]+$' THEN RETURN false; END IF;
   value:=point::text::numeric;
   IF value<=previous OR value>1000000000000 THEN RETURN false; END IF;
   previous:=value;
  END LOOP;
  RETURN true;
 END IF;
 RETURN false;
EXCEPTION WHEN numeric_value_out_of_range OR invalid_text_representation THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION private.is_valid_progression(JSONB) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.progression_threshold(p_rule JSONB,p_intervals BIGINT) RETURNS NUMERIC
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE last_index INTEGER; last_value NUMERIC; delta NUMERIC;
BEGIN
 IF p_rule->>'mode'='linear' THEN RETURN p_intervals::numeric*(p_rule->>'cost')::numeric; END IF;
 IF p_rule->>'mode'='progressive' THEN RETURN p_intervals::numeric*(p_rule->>'base')::numeric+p_intervals::numeric*(p_intervals-1)::numeric*(p_rule->>'increment')::numeric/2; END IF;
 last_index:=jsonb_array_length(p_rule->'thresholds')-1;
 IF p_intervals<=last_index THEN RETURN (p_rule->'thresholds'->>p_intervals::integer)::numeric; END IF;
 last_value:=(p_rule->'thresholds'->>last_index)::numeric;
 delta:=last_value-(p_rule->'thresholds'->>(last_index-1))::numeric;
 RETURN last_value+(p_intervals-last_index)::numeric*delta;
END $$;
REVOKE ALL ON FUNCTION private.progression_threshold(JSONB,BIGINT) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.progression_values(p_rule JSONB,p_xp BIGINT) RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE low BIGINT:=0; high BIGINT:=p_xp+1; mid BIGINT; threshold NUMERIC;
BEGIN
 IF NOT COALESCE(private.is_valid_progression(p_rule),false) OR p_xp IS NULL OR p_xp NOT BETWEEN 0 AND 9007199254740990 THEN RAISE EXCEPTION 'invalid_progression' USING ERRCODE='22023'; END IF;
 WHILE low+1<high LOOP
  mid:=(low+high)/2;
  IF private.progression_threshold(p_rule,mid)<=p_xp THEN low:=mid; ELSE high:=mid; END IF;
 END LOOP;
 threshold:=private.progression_threshold(p_rule,low);
 RETURN jsonb_build_object('level',low+1,'xp_in_level',(p_xp-threshold)::bigint,'xp_to_next_level',(private.progression_threshold(p_rule,low+1)-p_xp)::bigint);
END $$;
REVOKE ALL ON FUNCTION private.progression_values(JSONB,BIGINT) FROM PUBLIC,anon,authenticated;

CREATE TABLE private.progression_versions(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL CHECK(revision>0),rule JSONB NOT NULL CHECK(private.is_valid_progression(rule)),created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(id,game_system_id),UNIQUE(game_system_id,revision)
);
CREATE TABLE private.game_system_progression(
 game_system_id UUID PRIMARY KEY REFERENCES public.game_systems(id) ON DELETE CASCADE,
 version_id UUID NOT NULL,revision INTEGER NOT NULL CHECK(revision>0),
 FOREIGN KEY(version_id,game_system_id) REFERENCES private.progression_versions(id,game_system_id) DEFERRABLE INITIALLY DEFERRED
);
ALTER TABLE private.progression_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.game_system_progression ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.progression_versions,private.game_system_progression FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.ensure_system_progression(p_system UUID) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE version UUID; cost INTEGER;
BEGIN
 PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
 SELECT version_id INTO version FROM private.game_system_progression WHERE game_system_id=p_system;
 IF FOUND THEN RETURN version; END IF;
 SELECT xp_per_level INTO cost FROM public.game_system_xp_settings WHERE game_system_id=p_system;
 INSERT INTO private.progression_versions(game_system_id,revision,rule) VALUES(p_system,1,jsonb_build_object('mode','linear','cost',COALESCE(cost,100))) RETURNING id INTO version;
 INSERT INTO private.game_system_progression(game_system_id,version_id,revision) VALUES(p_system,version,1);
 RETURN version;
END $$;
REVOKE ALL ON FUNCTION private.ensure_system_progression(UUID) FROM PUBLIC,anon,authenticated;
DO $$ DECLARE s UUID; BEGIN FOR s IN SELECT id FROM public.game_systems LOOP PERFORM private.ensure_system_progression(s); END LOOP; END $$;
ALTER TABLE public.characters ADD COLUMN progression_version_id UUID;
UPDATE public.characters c SET progression_version_id=p.version_id FROM private.game_system_progression p WHERE p.game_system_id=c.game_system_id;
ALTER TABLE public.characters ALTER COLUMN progression_version_id SET NOT NULL;
ALTER TABLE public.characters ADD CONSTRAINT character_progression_version_fk FOREIGN KEY(progression_version_id,game_system_id)
 REFERENCES private.progression_versions(id,game_system_id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX characters_progression_version_idx ON public.characters(progression_version_id);
CREATE FUNCTION private.bind_character_progression() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF TG_OP='INSERT' THEN NEW.progression_version_id:=private.ensure_system_progression(NEW.game_system_id);
 ELSIF NEW.progression_version_id IS DISTINCT FROM OLD.progression_version_id THEN RAISE EXCEPTION 'progression_version_immutable' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.bind_character_progression() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER bind_character_progression BEFORE INSERT OR UPDATE OF progression_version_id ON public.characters FOR EACH ROW EXECUTE FUNCTION private.bind_character_progression();
CREATE FUNCTION private.create_system_progression() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM private.ensure_system_progression(NEW.id);RETURN NEW;END $$;
REVOKE ALL ON FUNCTION private.create_system_progression() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER game_systems_create_zz_progression_defaults AFTER INSERT ON public.game_systems FOR EACH ROW EXECUTE FUNCTION private.create_system_progression();

CREATE FUNCTION private.system_progression(p_action TEXT,p_system UUID,p_payload JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE head private.game_system_progression%ROWTYPE; version private.progression_versions%ROWTYPE;
 rule JSONB; xp BIGINT; data JSONB; levels JSONB; characters BIGINT;
BEGIN
 IF private.system_lobby_user_id() IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system AND is_active) THEN RETURN jsonb_build_object('status','not_found'); END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_action IS NULL OR p_action NOT IN ('settings','preview','publish') THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 IF p_action='publish' THEN PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE; END IF;
 SELECT * INTO head FROM private.game_system_progression WHERE game_system_id=p_system;
 SELECT * INTO version FROM private.progression_versions WHERE id=head.version_id;
 SELECT count(*) INTO characters FROM public.characters WHERE game_system_id=p_system;
 IF p_action='settings' AND p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 IF p_action IN ('preview','publish') THEN
  rule:=p_payload->'rule';
  IF NOT COALESCE(private.is_valid_progression(rule),false) THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  IF p_action='preview' THEN
   IF NOT p_payload ?& ARRAY['rule','sample_xp'] OR p_payload-ARRAY['rule','sample_xp']<>'{}'::jsonb OR jsonb_typeof(p_payload->'sample_xp')<>'number' OR p_payload->>'sample_xp' !~ '^[0-9]+$' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   xp:=(p_payload->>'sample_xp')::bigint;
   data:=private.progression_values(rule,xp);
   SELECT jsonb_agg(jsonb_build_object('level',n+1,'total_xp',private.progression_threshold(rule,n)) ORDER BY n) INTO levels FROM generate_series(0,19) n;
   RETURN jsonb_build_object('status','ok','data',jsonb_build_object('values',data,'levels',levels,'preserved_characters',characters));
  END IF;
  IF NOT p_payload ?& ARRAY['rule','expected_revision','application'] OR p_payload-ARRAY['rule','expected_revision','application']<>'{}'::jsonb
   OR p_payload->>'application' IS DISTINCT FROM 'new_characters' OR jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' !~ '^[1-9][0-9]*$' OR (p_payload->>'expected_revision')::numeric>2147483647 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  IF head.revision<>(p_payload->>'expected_revision')::integer THEN RETURN jsonb_build_object('status','conflict'); END IF;
  INSERT INTO private.progression_versions(game_system_id,revision,rule) VALUES(p_system,head.revision+1,rule) RETURNING * INTO version;
  UPDATE private.game_system_progression SET version_id=version.id,revision=version.revision WHERE game_system_id=p_system;
  INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,private.system_lobby_user_id(),'publish_progression',version.id);
 END IF;
 RETURN jsonb_build_object('status','ok','data',jsonb_build_object('active_version',jsonb_build_object('id',version.id,'revision',version.revision,'rule',version.rule,'created_at',version.created_at),'existing_characters',characters));
EXCEPTION WHEN invalid_parameter_value OR invalid_text_representation OR numeric_value_out_of_range OR check_violation THEN RETURN jsonb_build_object('status','invalid_input');
END $$;
REVOKE ALL ON FUNCTION private.system_progression(TEXT,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.system_progression(TEXT,UUID,JSONB) TO authenticated;
CREATE FUNCTION public.system_progression(p_action TEXT,p_system UUID,p_payload JSONB DEFAULT '{}') RETURNS JSONB
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.system_progression(p_action,p_system,p_payload); $$;
REVOKE ALL ON FUNCTION public.system_progression(TEXT,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.system_progression(TEXT,UUID,JSONB) TO authenticated;

-- Keep every legacy authorization/history gate; replace only the level resolver.
DO $$ DECLARE source TEXT; BEGIN
 source:=pg_get_functiondef('private._get_character_xp_summary(uuid)'::regprocedure);
 IF position('floor(v_total_xp::NUMERIC / v_xp_per_level)::INTEGER + 1' IN source)=0 THEN RAISE EXCEPTION 'Unexpected legacy XP summary'; END IF;
 source:=replace(source,'v_history JSONB;','v_history JSONB; v_progression JSONB;');
 source:=replace(source,E'    RETURN jsonb_build_object(\n        ''character_id''',E'    SELECT private.progression_values(v.rule,v_total_xp) INTO v_progression FROM public.characters c JOIN private.progression_versions v ON v.id=c.progression_version_id WHERE c.id=p_character_id;\n    RETURN jsonb_build_object(\n        ''character_id''');
 source:=replace(source,'floor(v_total_xp::NUMERIC / v_xp_per_level)::INTEGER + 1','(v_progression->>''level'')::bigint');
 source:=replace(source,'mod(v_total_xp, v_xp_per_level)::INTEGER','(v_progression->>''xp_in_level'')::bigint');
 source:=replace(source,'v_xp_per_level - (v_progression->>''xp_in_level'')::bigint','(v_progression->>''xp_to_next_level'')::bigint');
 EXECUTE source;
 source:=pg_get_functiondef('private._set_game_system_xp_settings(uuid,jsonb)'::regprocedure);
 source:=regexp_replace(source,'\mBEGIN\M','BEGIN IF private.has_system_role(p_game_system_id,ARRAY[''owner'']) AND jsonb_typeof(p_settings->''xp_per_level'')=''number'' AND (p_settings->>''xp_per_level'') ~ ''^[0-9]+$'' AND (p_settings->>''xp_per_level'')::numeric BETWEEN 1 AND 1000000 AND EXISTS(SELECT 1 FROM public.game_system_xp_settings s WHERE s.game_system_id=p_game_system_id AND s.xp_per_level::text IS DISTINCT FROM p_settings->>''xp_per_level'') THEN RETURN jsonb_build_object(''status'',''conflict''); END IF;','i');
 EXECUTE source;
END $$;
CREATE FUNCTION private.guard_legacy_progression_change() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NEW.xp_per_level IS DISTINCT FROM OLD.xp_per_level THEN RAISE EXCEPTION 'Use versioned progression publication' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_legacy_progression_change() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_legacy_progression_change BEFORE UPDATE OF xp_per_level ON public.game_system_xp_settings FOR EACH ROW EXECUTE FUNCTION private.guard_legacy_progression_change();
COMMIT;
