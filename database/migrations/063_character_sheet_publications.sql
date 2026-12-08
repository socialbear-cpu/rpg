BEGIN;
CREATE TABLE private.sheet_publications(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 revision BIGINT NOT NULL CHECK(revision>0),definition JSONB NOT NULL CHECK(private.is_valid_character_sheet_definition(definition)),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
 UNIQUE(game_system_id,revision),UNIQUE(game_system_id,id));
CREATE TABLE private.sheet_editorial_state(
 game_system_id UUID PRIMARY KEY REFERENCES public.game_systems(id) ON DELETE CASCADE,
 revision BIGINT NOT NULL DEFAULT 1 CHECK(revision>0),definition JSONB NOT NULL CHECK(private.is_valid_character_sheet_definition(definition)),
 published_id UUID NOT NULL,FOREIGN KEY(game_system_id,published_id) REFERENCES private.sheet_publications(game_system_id,id));
ALTER TABLE private.sheet_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.sheet_editorial_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.sheet_publications,private.sheet_editorial_state FROM PUBLIC,anon,authenticated;
-- A few legacy systems have never opened their empty sheet. Give those a real initial snapshot.
INSERT INTO public.game_system_character_sheets(game_system_id,definition)
 SELECT id,'{"version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}]}'::jsonb FROM public.game_systems
 ON CONFLICT(game_system_id) DO NOTHING;
INSERT INTO private.sheet_publications(game_system_id,revision,definition) SELECT game_system_id,1,definition FROM public.game_system_character_sheets;
INSERT INTO private.sheet_editorial_state(game_system_id,definition,published_id) SELECT game_system_id,definition,id FROM private.sheet_publications;
ALTER TABLE public.characters ADD COLUMN sheet_publication_id UUID;
UPDATE public.characters c SET sheet_publication_id=s.published_id FROM private.sheet_editorial_state s WHERE s.game_system_id=c.game_system_id;
ALTER TABLE public.characters ALTER COLUMN sheet_publication_id SET NOT NULL;
ALTER TABLE public.characters ADD CONSTRAINT character_sheet_publication_scope FOREIGN KEY(game_system_id,sheet_publication_id) REFERENCES private.sheet_publications(game_system_id,id);
CREATE FUNCTION private.initialize_sheet_publication() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE publication UUID;
BEGIN
 INSERT INTO private.sheet_publications(game_system_id,revision,definition) VALUES(NEW.game_system_id,1,NEW.definition) RETURNING id INTO publication;
 INSERT INTO private.sheet_editorial_state(game_system_id,definition,published_id) VALUES(NEW.game_system_id,NEW.definition,publication);
 RETURN NEW;
END $$;
CREATE TRIGGER initialize_sheet_publication AFTER INSERT ON public.game_system_character_sheets FOR EACH ROW EXECUTE FUNCTION private.initialize_sheet_publication();
CREATE FUNCTION private.bind_character_sheet_publication() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.sheet_publication_id IS DISTINCT FROM OLD.sheet_publication_id OR NEW.game_system_id IS DISTINCT FROM OLD.game_system_id THEN RAISE EXCEPTION 'Character sheet binding is immutable' USING ERRCODE='22023';END IF;
 ELSE
  PERFORM 1 FROM public.game_systems WHERE id=NEW.game_system_id FOR SHARE;
  INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(NEW.game_system_id,'{"version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}]}') ON CONFLICT DO NOTHING;
  SELECT published_id INTO NEW.sheet_publication_id FROM private.sheet_editorial_state WHERE game_system_id=NEW.game_system_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bind_character_sheet_publication BEFORE INSERT OR UPDATE OF sheet_publication_id,game_system_id ON public.characters FOR EACH ROW EXECUTE FUNCTION private.bind_character_sheet_publication();
CREATE FUNCTION private.sheet_publication_impact(p_system UUID,p_definition JSONB) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE character RECORD;old_field JSONB;new_field JSONB;issues JSONB:='[]';reason TEXT;answer JSONB;
BEGIN
 FOR character IN SELECT c.id,c.attributes,p.definition FROM public.characters c JOIN private.sheet_publications p ON p.id=c.sheet_publication_id WHERE c.game_system_id=p_system LOOP
  FOR old_field IN SELECT f.value FROM jsonb_array_elements(character.definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f LOOP
   answer:=character.attributes->(old_field->>'key');IF answer IS NULL OR answer='null'::jsonb THEN CONTINUE;END IF;
   SELECT f.value INTO new_field FROM jsonb_array_elements(p_definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f WHERE f.value->>'key'=old_field->>'key';
   reason:=NULL;
   IF new_field IS NULL THEN reason:='used_field_removed';
   ELSIF new_field->>'type' IS DISTINCT FROM old_field->>'type' OR COALESCE(new_field->>'selection_mode','single') IS DISTINCT FROM COALESCE(old_field->>'selection_mode','single') THEN reason:='used_type_changed';
   ELSIF old_field->>'type'='single_select' AND EXISTS(SELECT 1 FROM jsonb_array_elements(old_field->'options') o WHERE (answer=to_jsonb(COALESCE(o.value->>'value',o.value->>'label')) OR answer @> jsonb_build_array(COALESCE(o.value->>'value',o.value->>'label'))) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(new_field->'options') n WHERE COALESCE(n.value->>'value',n.value->>'label')=COALESCE(o.value->>'value',o.value->>'label'))) THEN reason:='used_option_removed';END IF;
   IF reason IS NOT NULL THEN issues:=issues||jsonb_build_array(jsonb_build_object('key',old_field->>'key','reason',reason,'character_id',character.id));END IF;
  END LOOP;
  FOR new_field IN SELECT f.value FROM jsonb_array_elements(p_definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f WHERE f.value->>'required'='true' AND f.value->>'type'<>'visual_composition' LOOP
   IF (NOT character.attributes ? (new_field->>'key') OR character.attributes->(new_field->>'key')='null'::jsonb) AND NOT new_field ? 'default_value' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(character.definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f WHERE f.value->>'key'=new_field->>'key' AND f.value->>'required'='true') THEN issues:=issues||jsonb_build_array(jsonb_build_object('key',new_field->>'key','reason','required_without_default','character_id',character.id));END IF;
  END LOOP;
 END LOOP;
 RETURN jsonb_build_object('compatible',jsonb_array_length(issues)=0,'issues',issues,'existing_characters',(SELECT count(*) FROM public.characters WHERE game_system_id=p_system));
END $$;
CREATE FUNCTION public.get_character_sheet_version(p_system UUID,p_character UUID) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result JSONB;
BEGIN
 IF private.system_lobby_user_id() IS NULL OR NOT private.can_access_game_system(p_system) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('game_system_id',p_system,'definition',p.definition) INTO result FROM public.characters c JOIN private.sheet_publications p ON p.id=c.sheet_publication_id WHERE c.id=p_character AND c.game_system_id=p_system AND (c.user_id=auth.uid() OR private.has_system_role(p_system,ARRAY['owner']));
 IF result IS NULL THEN RAISE EXCEPTION 'Not found' USING ERRCODE='P0002';END IF;RETURN result;
END $$;
CREATE FUNCTION public.manage_character_sheet(p_action TEXT,p_system UUID,p_resource UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
<<editor>>
DECLARE state private.sheet_editorial_state%ROWTYPE;definition JSONB;data JSONB;impact JSONB;publication UUID;publication_revision BIGINT;
BEGIN
 IF private.system_lobby_user_id() IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 SELECT * INTO state FROM private.sheet_editorial_state WHERE game_system_id=p_system FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF p_action='versions' THEN
  IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT jsonb_build_object('versions',COALESCE(jsonb_agg(jsonb_build_object('id',id,'revision',revision,'created_at',created_at,'active',id=state.published_id) ORDER BY revision DESC),'[]')) INTO data FROM private.sheet_publications WHERE game_system_id=p_system;
 ELSIF p_action IN ('draft','save_draft','impact','publish','restore','restore_impact') THEN
  IF p_action='draft' AND p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF p_action IN ('save_draft','publish','restore') THEN
   IF jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR (p_payload->>'expected_revision')!~'^[1-9][0-9]{0,14}$' OR p_payload-ARRAY['expected_revision','definition']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF (p_payload->>'expected_revision')::bigint<>state.revision THEN RETURN jsonb_build_object('status','conflict');END IF;
  END IF;
  definition:=state.definition;
  IF p_action IN ('save_draft','impact') THEN
   definition:=p_payload->'definition';
   IF NOT private.is_valid_character_sheet_definition(definition) OR definition IS NULL THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  ELSIF p_action IN ('restore','restore_impact') THEN
   SELECT p.definition INTO definition FROM private.sheet_publications p WHERE p.id=p_resource AND p.game_system_id=p_system;
   IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
  END IF;
  IF p_action IN ('impact','publish','restore','restore_impact') THEN
   impact:=private.sheet_publication_impact(p_system,definition);
   IF p_action IN ('impact','restore_impact') THEN RETURN jsonb_build_object('status','ok','data',impact);END IF;
   IF NOT (impact->>'compatible')::boolean THEN RETURN jsonb_build_object('status','incompatible','impact',impact);END IF;
  END IF;
  IF p_action IN ('publish','restore') THEN
   SELECT COALESCE(max(revision),0)+1 INTO publication_revision FROM private.sheet_publications WHERE game_system_id=p_system;
   INSERT INTO private.sheet_publications(game_system_id,revision,definition,created_by) VALUES(p_system,publication_revision,definition,auth.uid()) RETURNING id INTO publication;
   UPDATE public.game_system_character_sheets s SET definition=editor.definition WHERE s.game_system_id=p_system;
   UPDATE private.sheet_editorial_state SET definition=editor.definition,published_id=publication,revision=revision+1 WHERE game_system_id=p_system RETURNING * INTO state;
   INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,auth.uid(),'publish_character_sheet',publication);
  ELSIF p_action='save_draft' THEN
   UPDATE private.sheet_editorial_state SET definition=editor.definition,revision=revision+1 WHERE game_system_id=p_system RETURNING * INTO state;
  END IF;
  data:=jsonb_build_object('definition',state.definition,'revision',state.revision,'published_id',state.published_id);
 ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
 RETURN jsonb_build_object('status','ok','data',data);
END $$;
-- The old write path has no revision token. Refuse it instead of silently bypassing publication.
CREATE OR REPLACE FUNCTION public.update_game_system_character_sheet(p_system_id UUID,p_definition JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Use revisioned character sheet publishing' USING ERRCODE='40001';END $$;
REVOKE INSERT,UPDATE,DELETE ON public.game_system_character_sheets FROM PUBLIC,anon,authenticated;
DO $$ DECLARE columns TEXT;BEGIN SELECT string_agg(quote_ident(attname),',') INTO columns FROM pg_attribute WHERE attrelid='public.game_system_character_sheets'::regclass AND attnum>0 AND NOT attisdropped;EXECUTE 'REVOKE INSERT ('||columns||'), UPDATE ('||columns||') ON public.game_system_character_sheets FROM PUBLIC,anon,authenticated';END $$;
REVOKE ALL ON FUNCTION private.initialize_sheet_publication(),private.bind_character_sheet_publication(),private.sheet_publication_impact(UUID,JSONB),public.manage_character_sheet(TEXT,UUID,UUID,JSONB),public.get_character_sheet_version(UUID,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_character_sheet(TEXT,UUID,UUID,JSONB),public.get_character_sheet_version(UUID,UUID) TO authenticated;
COMMIT;
