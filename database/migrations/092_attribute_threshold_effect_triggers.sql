BEGIN;

ALTER TABLE public.characters ADD COLUMN sheet_revision BIGINT NOT NULL DEFAULT 1
    CHECK (sheet_revision BETWEEN 1 AND 9007199254740991);

CREATE OR REPLACE FUNCTION private.is_valid_character_sheet_definition(p_definition JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    field JSONB;
    step JSONB;
    steps JSONB := '[]';
    components JSONB;
    v_default JSONB;
    activation JSONB;
    resource JSONB;
    threshold NUMERIC;
    lower_limit NUMERIC;
    upper_limit NUMERIC;
BEGIN
    IF p_definition ? 'resources' AND NOT private.valid_sheet_resources(p_definition->'resources') THEN
        RETURN false;
    END IF;
    -- Both trigger targets are resolved against this publication.
    FOR activation IN SELECT value->'activate_on' FROM jsonb_array_elements(p_definition->'effects')
        WHERE value ? 'activate_on'
    LOOP
        IF activation = '"level_up"'::jsonb THEN CONTINUE; END IF;
        IF jsonb_typeof(activation) IS DISTINCT FROM 'object'
            OR jsonb_typeof(activation->'direction') IS DISTINCT FROM 'string'
            OR activation->>'direction' NOT IN ('at_or_below', 'at_or_above')
            OR jsonb_typeof(activation->'threshold') IS DISTINCT FROM 'number' THEN
            RETURN false;
        END IF;
        threshold := (activation->'threshold')::numeric;

        CASE activation->>'event'
        WHEN 'resource_threshold' THEN
            IF jsonb_typeof(activation->'resource_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event','resource_key','direction','threshold'] <> '{}'::jsonb
                OR trunc(threshold) <> threshold THEN RETURN false; END IF;
            SELECT value INTO resource FROM jsonb_array_elements(p_definition->'resources')
            WHERE value->>'key' = activation->>'resource_key';
            IF NOT FOUND THEN RETURN false; END IF;
            lower_limit := (resource->'minimum')::integer;
            upper_limit := (resource->'maximum')::integer;
        WHEN 'attribute_threshold' THEN
            IF jsonb_typeof(activation->'attribute_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event','attribute_key','direction','threshold'] <> '{}'::jsonb
                OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'steps') s
                    CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f
                    WHERE f.value->>'key' = activation->>'attribute_key'
                      AND f.value->>'type' = 'number' AND NOT f.value ? 'formula'
                ) THEN RETURN false; END IF;
            lower_limit := -9007199254740991;
            upper_limit := 9007199254740991;
        ELSE RETURN false;
        END CASE;

        IF threshold NOT BETWEEN lower_limit AND upper_limit
            OR (activation->>'direction' = 'at_or_below' AND threshold = upper_limit)
            OR (activation->>'direction' = 'at_or_above' AND threshold = lower_limit) THEN
            RETURN false;
        END IF;
    END LOOP;

    FOR step IN SELECT jsonb_array_elements(p_definition->'steps') LOOP
        components := '[]';
        FOR field IN SELECT jsonb_array_elements(step->'components') LOOP
            IF field ? 'default_value' THEN
                v_default := field->'default_value';
                IF field->>'required' = 'true' AND (
                    (jsonb_typeof(v_default) = 'string' AND btrim(v_default#>>'{}') = '') OR v_default = '[]'::jsonb
                ) THEN RETURN false; END IF;
                CASE field->>'type'
                WHEN 'number' THEN
                    IF jsonb_typeof(v_default) <> 'number'
                        OR abs((v_default#>>'{}')::numeric) > 9007199254740991 THEN RETURN false; END IF;
                WHEN 'short_text', 'long_text' THEN
                    IF jsonb_typeof(v_default) <> 'string' OR length(v_default#>>'{}') > 10000
                    THEN RETURN false; END IF;
                WHEN 'single_select' THEN
                    IF field->>'selection_mode' = 'multiple' THEN
                        IF jsonb_typeof(v_default) <> 'array' OR EXISTS (
                            SELECT 1 FROM jsonb_array_elements(v_default) choice
                            WHERE jsonb_typeof(choice) <> 'string' OR NOT EXISTS (
                                SELECT 1 FROM jsonb_array_elements(field->'options') option
                                WHERE to_jsonb(COALESCE(option->>'value', option->>'label')) = choice
                            )
                        ) OR (SELECT count(DISTINCT value) FROM jsonb_array_elements(v_default)) <> jsonb_array_length(v_default)
                        THEN RETURN false; END IF;
                    ELSIF jsonb_typeof(v_default) <> 'string' OR NOT EXISTS (
                        SELECT 1 FROM jsonb_array_elements(field->'options') option
                        WHERE to_jsonb(COALESCE(option->>'value', option->>'label')) = v_default
                    ) THEN RETURN false; END IF;
                ELSE RETURN false;
                END CASE;
            END IF;
            components := components || jsonb_build_array(field - ARRAY['formula', 'default_value']);
        END LOOP;
        steps := steps || jsonb_build_array(jsonb_set(step, '{components}', components));
    END LOOP;
    IF NOT private.is_valid_sheet_before_values(jsonb_set(p_definition - ARRAY['resources', 'modifiers', 'effects'], '{steps}', steps))
    THEN RETURN false; END IF;
    RETURN private.validate_sheet_formula_dependencies(p_definition);
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION private.validate_character_sheet_answers() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE definition JSONB;field JSONB;v_answer JSONB;answer RECORD;available JSONB;required BOOLEAN;empty_answer BOOLEAN;expiry_cutoff TIMESTAMPTZ;
BEGIN
 SELECT p.definition INTO definition FROM private.sheet_publications p WHERE p.id=NEW.sheet_publication_id;
 IF TG_OP = 'UPDATE' AND definition ? 'effects' THEN
     expiry_cutoff := clock_timestamp();
     UPDATE private.character_effect_states
     SET active = false, expires_at = NULL, revision = revision + 1, changed_by = NULL, changed_at = expiry_cutoff
     WHERE character_id = NEW.id AND active AND expires_at <= expiry_cutoff;

     IF NEW.attributes IS DISTINCT FROM OLD.attributes THEN
         -- Compare the submitted base values before formula evaluation. Initialization,
         -- missing answers and derived recalculations cannot produce a crossing.
         PERFORM private.activate_character_conditions(NEW.id, (
             SELECT jsonb_agg(effect) FROM jsonb_array_elements(definition->'effects') effect
             CROSS JOIN LATERAL (SELECT effect->'activate_on' AS configuration) event_rule
             CROSS JOIN LATERAL (SELECT event_rule.configuration->>'attribute_key' AS attribute_key) target
             CROSS JOIN LATERAL (
                 SELECT OLD.attributes->target.attribute_key AS previous, NEW.attributes->target.attribute_key AS current
             ) base
             WHERE event_rule.configuration->>'event' = 'attribute_threshold'
               AND CASE
                   WHEN jsonb_typeof(base.previous) = 'number' AND jsonb_typeof(base.current) = 'number' THEN
                       CASE event_rule.configuration->>'direction'
                       WHEN 'at_or_below' THEN
                           base.previous::numeric > (event_rule.configuration->'threshold')::numeric
                           AND base.current::numeric <= (event_rule.configuration->'threshold')::numeric
                       WHEN 'at_or_above' THEN
                           base.previous::numeric < (event_rule.configuration->'threshold')::numeric
                           AND base.current::numeric >= (event_rule.configuration->'threshold')::numeric
                       ELSE false
                       END
                   ELSE false
               END
         ));
     END IF;
 END IF;
 NEW.attributes:=private.resolve_sheet_state(definition,NEW.attributes,false,
     CASE WHEN TG_OP = 'UPDATE' THEN private.character_sheet_context(definition, NEW.id, NEW.progression_version_id)
          ELSE '{}'::jsonb END)->'attributes';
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

CREATE FUNCTION private.set_character_sheet_revision()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.sheet_revision := 1;
    ELSE
        NEW.sheet_revision := OLD.sheet_revision + (NEW.attributes IS DISTINCT FROM OLD.attributes)::integer;
    END IF;
    RETURN NEW;
END;
$$;

-- Run after answer validation has replaced any supplied calculated values.
CREATE TRIGGER zzz_set_character_sheet_revision BEFORE INSERT OR UPDATE OF attributes, sheet_revision ON public.characters
FOR EACH ROW EXECUTE FUNCTION private.set_character_sheet_revision();

CREATE FUNCTION public.set_character_base_attribute(
    p_system UUID, p_character UUID, p_key TEXT, p_value NUMERIC, p_expected_revision BIGINT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    character RECORD;
    revision BIGINT;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NULL OR p_key !~ '^[a-z][a-z0-9_]{0,39}$' OR p_value IS NULL
        OR p_value NOT BETWEEN -9007199254740991 AND 9007199254740991
        OR p_expected_revision IS NULL OR p_expected_revision NOT BETWEEN 1 AND 9007199254740991 THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    SELECT c.sheet_revision, c.attributes, p.definition INTO character
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.user_id = actor AND c.status = 'active'
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(character.definition->'effects') effect
        WHERE effect#>>'{activate_on,event}' = 'attribute_threshold' AND effect#>>'{activate_on,attribute_key}' = p_key
    ) THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;

    revision := character.sheet_revision;
    IF p_expected_revision <> revision THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
    IF character.attributes->p_key IS DISTINCT FROM to_jsonb(p_value) THEN
        IF revision = 9007199254740991 THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
        BEGIN
            UPDATE public.characters SET attributes = jsonb_set(attributes, ARRAY[p_key], to_jsonb(p_value))
            WHERE id = p_character RETURNING sheet_revision INTO revision;
        EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
            RETURN jsonb_build_object('status', 'formula_error');
        END;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('sheet_revision', revision));
END;
$$;

REVOKE ALL ON FUNCTION private.set_character_sheet_revision(),
    public.set_character_base_attribute(UUID, UUID, TEXT, NUMERIC, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_character_base_attribute(UUID, UUID, TEXT, NUMERIC, BIGINT) TO authenticated;

COMMIT;
