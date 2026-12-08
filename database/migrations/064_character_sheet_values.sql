BEGIN;
CREATE FUNCTION private.sheet_expression_refs(p_expression JSONB) RETURNS TEXT[] LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE entry RECORD;node JSONB;total INTEGER:=0;source_length INTEGER:=0;refs TEXT[]:=ARRAY[]::text[];
BEGIN
 IF p_expression IS NULL OR length(p_expression::text)>16000 THEN RAISE EXCEPTION 'Invalid expression' USING ERRCODE='22023';END IF;
 FOR entry IN WITH RECURSIVE nodes(value,depth) AS(SELECT p_expression,0 UNION ALL SELECT child.value,n.depth+1 FROM nodes n CROSS JOIN LATERAL jsonb_array_elements(CASE n.value->>'kind' WHEN 'binary' THEN jsonb_build_array(n.value->'left',n.value->'right') WHEN 'call' THEN CASE WHEN jsonb_typeof(n.value->'args')='array' THEN n.value->'args' ELSE '[]'::jsonb END ELSE '[]'::jsonb END) child WHERE n.depth<=16) SELECT * FROM nodes LOOP
  total:=total+1;node:=entry.value;
  IF total>256 OR entry.depth>16 OR jsonb_typeof(node) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Expression limit' USING ERRCODE='22023';END IF;
  CASE node->>'kind'
  WHEN 'number' THEN source_length:=source_length+length(node->>'value');IF jsonb_typeof(node->'value') IS DISTINCT FROM 'number' OR node-ARRAY['kind','value']<>'{}'::jsonb OR abs((node->>'value')::numeric)>9007199254740991 THEN RAISE EXCEPTION 'Invalid number' USING ERRCODE='22023';END IF;
  WHEN 'field' THEN source_length:=source_length+length(node->>'key');IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key')!~'^[a-z][a-z0-9_]{0,39}$' OR node-ARRAY['kind','key']<>'{}'::jsonb THEN RAISE EXCEPTION 'Invalid reference' USING ERRCODE='22023';END IF;refs:=array_append(refs,node->>'key');
  WHEN 'binary' THEN source_length:=source_length+5;IF NOT node ?& ARRAY['kind','left','right','operator'] OR jsonb_typeof(node->'operator') IS DISTINCT FROM 'string' OR node->>'operator' NOT IN ('+','-','*','/') OR node-ARRAY['kind','left','right','operator']<>'{}'::jsonb THEN RAISE EXCEPTION 'Invalid operator' USING ERRCODE='22023';END IF;
  WHEN 'call' THEN IF NOT node ?& ARRAY['kind','name','args'] OR jsonb_typeof(node->'name') IS DISTINCT FROM 'string' OR node->>'name' NOT IN ('min','max','floor','ceil') OR jsonb_typeof(node->'args') IS DISTINCT FROM 'array' OR jsonb_array_length(node->'args') NOT BETWEEN 1 AND 20 OR (node->>'name' IN ('floor','ceil') AND jsonb_array_length(node->'args')<>1) OR node-ARRAY['kind','name','args']<>'{}'::jsonb THEN RAISE EXCEPTION 'Invalid function' USING ERRCODE='22023';END IF;source_length:=source_length+length(node->>'name')+2+2*(jsonb_array_length(node->'args')-1);
  ELSE RAISE EXCEPTION 'Invalid expression node' USING ERRCODE='22023';END CASE;
  IF source_length>1000 THEN RAISE EXCEPTION 'Expression source limit' USING ERRCODE='22023';END IF;
 END LOOP;RETURN refs;
END $$;
CREATE FUNCTION private.evaluate_sheet_expression(node JSONB,answers JSONB,depth INTEGER DEFAULT 0) RETURNS DOUBLE PRECISION LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE value DOUBLE PRECISION;l DOUBLE PRECISION;r DOUBLE PRECISION;arg JSONB;
BEGIN
 IF depth>16 THEN RAISE EXCEPTION 'Expression depth' USING ERRCODE='22023';END IF;
 CASE node->>'kind'
 WHEN 'number' THEN value:=(node->>'value')::numeric;
 WHEN 'field' THEN IF jsonb_typeof(answers->(node->>'key')) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Missing numeric answer' USING ERRCODE='22023';END IF;value:=(answers->>(node->>'key'))::numeric;
 WHEN 'binary' THEN l:=private.evaluate_sheet_expression(node->'left',answers,depth+1);r:=private.evaluate_sheet_expression(node->'right',answers,depth+1);CASE node->>'operator' WHEN '+' THEN value:=l+r;WHEN '-' THEN value:=l-r;WHEN '*' THEN value:=l*r;WHEN '/' THEN IF r=0 THEN RAISE EXCEPTION 'Division by zero' USING ERRCODE='22023';END IF;value:=l/r;ELSE RAISE EXCEPTION 'Invalid operator' USING ERRCODE='22023';END CASE;
 WHEN 'call' THEN FOR arg IN SELECT jsonb_array_elements(node->'args') LOOP r:=private.evaluate_sheet_expression(arg,answers,depth+1);value:=CASE WHEN value IS NULL THEN r WHEN node->>'name'='min' THEN least(value,r) ELSE greatest(value,r) END;END LOOP;IF node->>'name'='floor' THEN value:=floor(value);ELSIF node->>'name'='ceil' THEN value:=ceil(value);END IF;
 ELSE RAISE EXCEPTION 'Invalid expression' USING ERRCODE='22023';END CASE;
 IF value IS NULL OR abs(value)>9007199254740991 THEN RAISE EXCEPTION 'Expression overflow' USING ERRCODE='22023';END IF;RETURN value;
END $$;

CREATE FUNCTION private.sheet_condition_matches(condition JSONB,answers JSONB) RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE rule JSONB;current JSONB;filled BOOLEAN;matches BOOLEAN;equal_value BOOLEAN;contains_value BOOLEAN;result BOOLEAN;
BEGIN
 IF condition IS NULL THEN RETURN true;END IF;result:=condition->>'logic'='all';
 FOR rule IN SELECT jsonb_array_elements(condition->'rules') LOOP
  current:=answers->(rule->>'component_key');filled:=current IS NOT NULL AND current<>'null'::jsonb AND current<>'[]'::jsonb AND NOT(jsonb_typeof(current)='string' AND btrim(current#>>'{}')='');
  equal_value:=COALESCE(current=to_jsonb(rule->>'value') OR (jsonb_typeof(current)='array' AND current @> jsonb_build_array(rule->>'value')),false);
  contains_value:=COALESCE((jsonb_typeof(current)='array' AND current @> jsonb_build_array(rule->>'value')) OR (jsonb_typeof(current)='string' AND position((rule->>'value') IN (current#>>'{}'))>0),false);
  matches:=CASE rule->>'operator' WHEN 'is_filled' THEN filled WHEN 'is_empty' THEN NOT filled WHEN 'equals' THEN equal_value WHEN 'not_equals' THEN NOT equal_value WHEN 'contains' THEN contains_value WHEN 'not_contains' THEN NOT contains_value ELSE false END;
  IF condition->>'logic'='all' THEN result:=result AND matches;ELSE result:=result OR matches;END IF;
 END LOOP;RETURN result;
END $$;
CREATE FUNCTION private.sheet_choice_visible(definition JSONB,field JSONB,answers JSONB) RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE step JSONB;composition JSONB;composition_key TEXT;
BEGIN
 IF field->>'presentation'<>'canvas' THEN RETURN true;END IF;
 SELECT s.value INTO step FROM jsonb_array_elements(definition->'steps') s WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(s.value->'components') f WHERE f.value->>'key'=field->>'key');
 composition_key:=field->>'composition_key';IF composition_key IS NULL THEN SELECT f.value->>'composition_key' INTO composition_key FROM jsonb_array_elements(step->'components') f WHERE f.value->>'type'='visual_composition' ORDER BY (f.value->>'position')::int LIMIT 1;END IF;
 SELECT f.value INTO composition FROM jsonb_array_elements(step->'components') f WHERE f.value->>'type'='visual_composition' AND f.value->>'composition_key'=composition_key;
 RETURN private.sheet_condition_matches(composition->'condition',answers);
END $$;
CREATE FUNCTION private.prune_sheet_defaults(definition JSONB,answers JSONB,supplied JSONB) RETURNS JSONB LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE field JSONB;result JSONB:=answers;available JSONB;
BEGIN
 FOR field IN SELECT f.value FROM jsonb_array_elements(definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f ORDER BY (s.value->>'position')::int,(f.value->>'position')::int LOOP
  IF field->>'type'<>'single_select' OR supplied ? (field->>'key') OR NOT field ? 'default_value' THEN CONTINUE;END IF;
  SELECT COALESCE(jsonb_agg(to_jsonb(COALESCE(o.value->>'value',o.value->>'label'))),'[]') INTO available FROM jsonb_array_elements(field->'options') o WHERE private.sheet_condition_matches(o.value->'condition',result);
  IF NOT private.sheet_choice_visible(definition,field,result) OR (jsonb_typeof(result->(field->>'key'))='array' AND NOT (available @> (result->(field->>'key')))) OR (jsonb_typeof(result->(field->>'key'))='string' AND NOT available @> jsonb_build_array(result->(field->>'key'))) THEN result:=result-(field->>'key');END IF;
 END LOOP;RETURN result;
END $$;
CREATE FUNCTION private.resolve_sheet_values(definition JSONB,answers JSONB) RETURNS JSONB LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE fields JSONB;field JSONB;ref TEXT;refs TEXT[];done TEXT[]:=ARRAY[]::text[];progress BOOLEAN;remaining INTEGER;pass INTEGER;result JSONB:=answers;
BEGIN
 IF jsonb_typeof(answers) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid answers' USING ERRCODE='22023';END IF;
 SELECT COALESCE(jsonb_agg(f.value),'[]') INTO fields FROM jsonb_array_elements(definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f;
 FOR field IN SELECT jsonb_array_elements(fields) LOOP
  IF field ? 'formula' THEN result:=result-(field->>'key');
  ELSIF NOT result ? (field->>'key') AND field ? 'default_value' THEN result:=result||jsonb_build_object(field->>'key',field->'default_value');END IF;
  IF NOT field ? 'formula' THEN done:=array_append(done,field->>'key');END IF;
 END LOOP;
 FOR pass IN 1..51 LOOP
  progress:=false;remaining:=0;
  FOR field IN SELECT jsonb_array_elements(fields) LOOP
   IF (field->>'key')=ANY(done) THEN CONTINUE;END IF;remaining:=remaining+1;
   IF field->>'type'<>'number' THEN RAISE EXCEPTION 'Formula requires numeric field' USING ERRCODE='22023';END IF;
   refs:=private.sheet_expression_refs(field->'formula');
   FOREACH ref IN ARRAY refs LOOP IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(fields) f WHERE f->>'key'=ref AND f->>'type'='number') THEN RAISE EXCEPTION 'Unknown numeric reference' USING ERRCODE='22023';END IF;END LOOP;
   IF refs<@done THEN result:=result||jsonb_build_object(field->>'key',private.evaluate_sheet_expression(field->'formula',result));done:=array_append(done,field->>'key');progress:=true;END IF;
  END LOOP;
  IF remaining=0 THEN RETURN private.prune_sheet_defaults(definition,result,answers);END IF;IF NOT progress THEN RAISE EXCEPTION 'Circular expression' USING ERRCODE='22023';END IF;
 END LOOP;RAISE EXCEPTION 'Expression limit' USING ERRCODE='22023';
END $$;
ALTER FUNCTION private.is_valid_character_sheet_definition(JSONB) RENAME TO is_valid_sheet_before_values;
CREATE FUNCTION private.is_valid_character_sheet_definition(p_definition JSONB) RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE field JSONB;step JSONB;steps JSONB:='[]';components JSONB;sample JSONB:='{}';v_default JSONB;
BEGIN
 FOR step IN SELECT jsonb_array_elements(p_definition->'steps') LOOP
  components:='[]';FOR field IN SELECT jsonb_array_elements(step->'components') LOOP
   IF field ? 'default_value' THEN
    v_default:=field->'default_value';
    IF field->>'required'='true' AND ((jsonb_typeof(v_default)='string' AND btrim(v_default#>>'{}')='') OR v_default='[]'::jsonb) THEN RETURN false;END IF;
    IF field->>'type'='number' THEN IF jsonb_typeof(v_default)<>'number' OR abs((v_default#>>'{}')::numeric)>9007199254740991 THEN RETURN false;END IF;
    ELSIF field->>'type' IN ('short_text','long_text') THEN IF jsonb_typeof(v_default)<>'string' OR length(v_default#>>'{}')>10000 THEN RETURN false;END IF;
    ELSIF field->>'type'='single_select' THEN
     IF field->>'selection_mode'='multiple' THEN IF jsonb_typeof(v_default)<>'array' OR EXISTS(SELECT 1 FROM jsonb_array_elements(v_default) v WHERE jsonb_typeof(v)<>'string' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(field->'options') o WHERE to_jsonb(COALESCE(o->>'value',o->>'label'))=v)) THEN RETURN false;END IF;
     ELSIF jsonb_typeof(v_default)<>'string' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(field->'options') o WHERE to_jsonb(COALESCE(o->>'value',o->>'label'))=v_default) THEN RETURN false;END IF;
    ELSE RETURN false;END IF;
   END IF;
   IF field->>'type'='number' THEN sample:=sample||jsonb_build_object(field->>'key',COALESCE(field->'default_value','1'::jsonb));END IF;
   IF field ? 'formula' THEN IF field->>'type'<>'number' THEN RETURN false;END IF;PERFORM private.sheet_expression_refs(field->'formula');END IF;
   components:=components||jsonb_build_array(field-ARRAY['formula','default_value']);
  END LOOP;steps:=steps||jsonb_build_array(jsonb_set(step,'{components}',components));
 END LOOP;
 IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition,'{steps}',steps)) THEN RETURN false;END IF;
 PERFORM private.resolve_sheet_values(p_definition,sample);RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;

CREATE FUNCTION private.validate_character_sheet_answers() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE definition JSONB;field JSONB;v_answer JSONB;answer RECORD;available JSONB;required BOOLEAN;empty_answer BOOLEAN;
BEGIN
 SELECT p.definition INTO definition FROM private.sheet_publications p WHERE p.id=NEW.sheet_publication_id;
 NEW.attributes:=private.resolve_sheet_values(definition,NEW.attributes);
 FOR answer IN SELECT key FROM jsonb_each(NEW.attributes) LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f WHERE f.value->>'key'=answer.key AND f.value->>'type'<>'visual_composition') THEN RAISE EXCEPTION 'Unknown character attribute' USING ERRCODE='22023';END IF;
 END LOOP;
 FOR field IN SELECT f.value FROM jsonb_array_elements(definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f ORDER BY (s.value->>'position')::int,(f.value->>'position')::int LOOP
  IF field->>'type'='visual_composition' THEN CONTINUE;END IF;
  v_answer:=NEW.attributes->(field->>'key');required:=field->>'required'='true';
  IF field->>'type'='single_select' THEN
   IF NOT private.sheet_choice_visible(definition,field,NEW.attributes) THEN IF NEW.attributes ? (field->>'key') THEN RAISE EXCEPTION 'Hidden answer' USING ERRCODE='22023';END IF;CONTINUE;END IF;
   SELECT COALESCE(jsonb_agg(to_jsonb(COALESCE(o.value->>'value',o.value->>'label'))),'[]') INTO available FROM jsonb_array_elements(field->'options') o WHERE private.sheet_condition_matches(o.value->'condition',NEW.attributes);
   required:=required AND jsonb_array_length(available)>0;
  END IF;
  empty_answer:=v_answer IS NULL OR v_answer='null'::jsonb OR v_answer='[]'::jsonb OR (jsonb_typeof(v_answer)='string' AND btrim(v_answer#>>'{}')='');
  IF empty_answer THEN IF required THEN RAISE EXCEPTION 'Required answer' USING ERRCODE='22023';END IF;NEW.attributes:=NEW.attributes-(field->>'key');CONTINUE;END IF;
  IF field->>'type'='number' THEN IF jsonb_typeof(v_answer)<>'number' OR abs((v_answer#>>'{}')::numeric)>9007199254740991 THEN RAISE EXCEPTION 'Invalid numeric answer' USING ERRCODE='22023';END IF;
  ELSIF field->>'type' IN ('short_text','long_text') THEN IF jsonb_typeof(v_answer)<>'string' OR length(v_answer#>>'{}')>10000 THEN RAISE EXCEPTION 'Invalid text answer' USING ERRCODE='22023';END IF;
  ELSIF field->>'type'='single_select' THEN
   IF field->>'selection_mode'='multiple' THEN IF jsonb_typeof(v_answer)<>'array' OR NOT available @> v_answer OR (SELECT count(*) FROM jsonb_array_elements(v_answer))<>(SELECT count(DISTINCT v.value) FROM jsonb_array_elements(v_answer) v) THEN RAISE EXCEPTION 'Invalid choice' USING ERRCODE='22023';END IF;
   ELSIF jsonb_typeof(v_answer)<>'string' OR NOT available @> jsonb_build_array(v_answer) THEN RAISE EXCEPTION 'Invalid choice' USING ERRCODE='22023';END IF;
  END IF;
 END LOOP;RETURN NEW;
END $$;
-- Alphabetical order binds the published version before validating answers.
CREATE TRIGGER zz_validate_character_sheet_answers BEFORE INSERT OR UPDATE OF attributes ON public.characters FOR EACH ROW EXECUTE FUNCTION private.validate_character_sheet_answers();
REVOKE ALL ON FUNCTION private.sheet_condition_matches(JSONB,JSONB),private.sheet_choice_visible(JSONB,JSONB,JSONB),private.prune_sheet_defaults(JSONB,JSONB,JSONB),private.sheet_expression_refs(JSONB),private.evaluate_sheet_expression(JSONB,JSONB,INTEGER),private.resolve_sheet_values(JSONB,JSONB),private.validate_character_sheet_answers(),private.is_valid_character_sheet_definition(JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.is_valid_character_sheet_definition(JSONB) TO authenticated;

ALTER TABLE public.game_system_character_sheets DROP CONSTRAINT game_system_character_sheets_definition_check;
ALTER TABLE public.game_system_character_sheets ADD CONSTRAINT game_system_character_sheets_definition_check CHECK(private.is_valid_character_sheet_definition(definition));
ALTER TABLE private.sheet_publications DROP CONSTRAINT sheet_publications_definition_check;
ALTER TABLE private.sheet_publications ADD CONSTRAINT sheet_publications_definition_check CHECK(private.is_valid_character_sheet_definition(definition));
ALTER TABLE private.sheet_editorial_state DROP CONSTRAINT sheet_editorial_state_definition_check;
ALTER TABLE private.sheet_editorial_state ADD CONSTRAINT sheet_editorial_state_definition_check CHECK(private.is_valid_character_sheet_definition(definition));
COMMIT;
