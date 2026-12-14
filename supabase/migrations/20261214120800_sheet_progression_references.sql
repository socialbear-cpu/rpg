BEGIN;

CREATE OR REPLACE FUNCTION private.sheet_expression_refs(p_expression JSONB, p_choices JSONB,
    OUT numeric_refs TEXT[], OUT uses_selection BOOLEAN)
RETURNS RECORD
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    entry RECORD;
    node JSONB;
    total INTEGER := 0;
    source_length INTEGER := 0;
    function_name TEXT;
    argument_count INTEGER;
BEGIN
    numeric_refs := ARRAY[]::text[];
    uses_selection := false;
    IF p_expression IS NULL OR length(p_expression::text) > 16000 THEN
        RAISE EXCEPTION 'Invalid expression' USING ERRCODE = '22023';
    END IF;
    FOR entry IN
        WITH RECURSIVE nodes(value, depth) AS (
            SELECT p_expression, 0
            UNION ALL
            SELECT child.value, nodes.depth + 1
            FROM nodes
            CROSS JOIN LATERAL jsonb_array_elements(CASE
                WHEN nodes.value->>'kind' = 'binary' THEN jsonb_build_array(nodes.value->'left', nodes.value->'right')
                WHEN nodes.value->>'kind' = 'call' AND jsonb_typeof(nodes.value->'args') = 'array' THEN nodes.value->'args'
                ELSE '[]'::jsonb END) child
            WHERE nodes.depth <= 16
        )
        SELECT * FROM nodes
    LOOP
        total := total + 1;
        node := entry.value;
        IF total > 256 OR entry.depth > 16 OR jsonb_typeof(node) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Expression limit' USING ERRCODE = '22023';
        END IF;
        CASE node->>'kind'
        WHEN 'number' THEN
            IF jsonb_typeof(node->'value') IS DISTINCT FROM 'number' OR node - ARRAY['kind','value'] <> '{}'::jsonb
                OR abs((node->>'value')::numeric) > 9007199254740991 THEN
                RAISE EXCEPTION 'Invalid number' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(node->>'value');
        WHEN 'field' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR node - ARRAY['kind','key'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid reference' USING ERRCODE = '22023';
            END IF;
            numeric_refs := array_append(numeric_refs, node->>'key');
            source_length := source_length + length(node->>'key');
        WHEN 'progression' THEN
            IF jsonb_typeof(node->'reference') IS DISTINCT FROM 'string'
                OR node->>'reference' NOT IN ('progression_level', 'progression_xp')
                OR node - ARRAY['kind','reference'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid progression reference' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(node->>'reference') + 2;
        WHEN 'resource' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(node->'reference') IS DISTINCT FROM 'string'
                OR node->>'reference' NOT IN ('resource_current', 'resource_max')
                OR node - ARRAY['kind','key','reference'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid resource reference' USING ERRCODE = '22023';
            END IF;
            numeric_refs := array_append(numeric_refs, '@resource:' || (node->>'key'));
            uses_selection := true; -- Resource values also depend on the character.
            source_length := source_length + length(node->>'reference') + 2 + length(node->>'key');
        WHEN 'selection' THEN
            IF jsonb_typeof(node->'key') IS DISTINCT FROM 'string' OR (node->>'key') !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(node->'option') IS DISTINCT FROM 'string'
                OR length(node->>'option') NOT BETWEEN 1 AND 80
                OR node - ARRAY['kind','key','option'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid choice reference' USING ERRCODE = '22023';
            END IF;
            IF jsonb_typeof(p_choices->(node->>'key')) IS DISTINCT FROM 'array'
                OR NOT (p_choices->(node->>'key')) ? (node->>'option') THEN
                RAISE EXCEPTION 'Unknown choice option' USING ERRCODE = '22023';
            END IF;
            uses_selection := true;
            source_length := source_length + 12 + length(node->>'key') + length((node->'option')::text);
        WHEN 'binary' THEN
            IF NOT node ?& ARRAY['kind','left','right','operator']
                OR jsonb_typeof(node->'operator') IS DISTINCT FROM 'string'
                OR node->>'operator' NOT IN ('+','-','*','/','<','<=','>','>=','==','!=','&&','||')
                OR node - ARRAY['kind','left','right','operator'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid operator' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + 4 + length(node->>'operator');
        WHEN 'call' THEN
            function_name := node->>'name';
            IF NOT node ?& ARRAY['kind','name','args'] OR jsonb_typeof(node->'name') IS DISTINCT FROM 'string'
                OR function_name NOT IN ('min','max','floor','ceil','not','if')
                OR jsonb_typeof(node->'args') IS DISTINCT FROM 'array'
                OR node - ARRAY['kind','name','args'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid function' USING ERRCODE = '22023';
            END IF;
            argument_count := jsonb_array_length(node->'args');
            IF argument_count NOT BETWEEN 1 AND 20
                OR (function_name IN ('floor','ceil','not') AND argument_count <> 1)
                OR (function_name = 'if' AND argument_count <> 3) THEN
                RAISE EXCEPTION 'Invalid function arguments' USING ERRCODE = '22023';
            END IF;
            source_length := source_length + length(function_name) + 2 + 2 * (argument_count - 1);
        ELSE RAISE EXCEPTION 'Invalid expression node' USING ERRCODE = '22023';
        END CASE;
        IF source_length > 1000 THEN
            RAISE EXCEPTION 'Expression source limit' USING ERRCODE = '22023';
        END IF;
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION private.evaluate_sheet_expression(node JSONB, answers JSONB, depth INTEGER DEFAULT 0)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    value DOUBLE PRECISION;
    l DOUBLE PRECISION;
    r DOUBLE PRECISION;
    arg JSONB;
    selection JSONB;
    operator TEXT := node->>'operator';
    function_name TEXT := node->>'name';
BEGIN
    IF depth > 16 THEN RAISE EXCEPTION 'Expression depth' USING ERRCODE = '22023'; END IF;
    CASE node->>'kind'
    WHEN 'number' THEN value := (node->>'value')::numeric;
    WHEN 'field' THEN
        IF jsonb_typeof(answers->(node->>'key')) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing numeric answer' USING ERRCODE = '22023';
        END IF;
        value := (answers->>(node->>'key'))::numeric;
    WHEN 'progression' THEN
        selection := answers->'@progression'->
            (CASE node->>'reference' WHEN 'progression_level' THEN 'level' WHEN 'progression_xp' THEN 'total_xp' END);
        IF jsonb_typeof(selection) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing progression value' USING ERRCODE = '22023';
        END IF;
        value := selection::numeric;
    WHEN 'resource' THEN
        selection := answers->'@resources'->(node->>'key')->
            (CASE node->>'reference' WHEN 'resource_current' THEN 'current' WHEN 'resource_max' THEN 'maximum' END);
        IF jsonb_typeof(selection) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing resource value' USING ERRCODE = '22023';
        END IF;
        value := selection::numeric;
    WHEN 'selection' THEN
        selection := answers->(node->>'key');
        RETURN CASE jsonb_typeof(selection)
            WHEN 'string' THEN (selection = node->'option')::integer
            WHEN 'array' THEN (selection ? (node->>'option'))::integer
            ELSE 0
        END;
    WHEN 'binary' THEN
        l := private.evaluate_sheet_expression(node->'left', answers, depth + 1);
        IF operator = '&&' AND l = 0 THEN RETURN 0; END IF;
        IF operator = '||' AND l <> 0 THEN RETURN 1; END IF;
        r := private.evaluate_sheet_expression(node->'right', answers, depth + 1);
        CASE operator
        WHEN '+' THEN value := l + r;
        WHEN '-' THEN value := l - r;
        WHEN '*' THEN value := l * r;
        WHEN '/' THEN
            IF r = 0 THEN RAISE EXCEPTION 'Division by zero' USING ERRCODE = '22023'; END IF;
            value := l / r;
        WHEN '<' THEN value := (l < r)::integer;
        WHEN '<=' THEN value := (l <= r)::integer;
        WHEN '>' THEN value := (l > r)::integer;
        WHEN '>=' THEN value := (l >= r)::integer;
        WHEN '==' THEN value := (l = r)::integer;
        WHEN '!=' THEN value := (l <> r)::integer;
        WHEN '&&', '||' THEN value := (r <> 0)::integer;
        ELSE RAISE EXCEPTION 'Invalid operator' USING ERRCODE = '22023';
        END CASE;
    WHEN 'call' THEN
        IF function_name = 'if' THEN
            l := private.evaluate_sheet_expression(node->'args'->0, answers, depth + 1);
            RETURN private.evaluate_sheet_expression(node->'args'->(CASE WHEN l <> 0 THEN 1 ELSE 2 END), answers, depth + 1);
        END IF;
        FOR arg IN SELECT jsonb_array_elements(node->'args') LOOP
            r := private.evaluate_sheet_expression(arg, answers, depth + 1);
            value := CASE WHEN value IS NULL THEN r WHEN function_name = 'min' THEN least(value, r) ELSE greatest(value, r) END;
        END LOOP;
        CASE function_name
        WHEN 'floor' THEN value := floor(value);
        WHEN 'ceil' THEN value := ceil(value);
        WHEN 'not' THEN value := (value = 0)::integer;
        ELSE NULL;
        END CASE;
    ELSE RAISE EXCEPTION 'Invalid expression' USING ERRCODE = '22023';
    END CASE;
    IF value IS NULL OR abs(value) > 9007199254740991 THEN
        RAISE EXCEPTION 'Expression overflow' USING ERRCODE = '22023';
    END IF;
    RETURN value;
END;
$$;

CREATE OR REPLACE FUNCTION private.resolve_sheet_state(p_definition JSONB, p_answers JSONB, p_only_defaults BOOLEAN, p_current JSONB)
RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    fields JSONB;
    field JSONB;
    resource JSONB;
    resource_key TEXT;
    resource_states JSONB := '{}';
    progression JSONB := COALESCE(p_current->'@progression', '{"level":1,"total_xp":0}'::jsonb);
    evaluation_context JSONB;
    capacity INTEGER;
    field_key TEXT;
    pending JSONB := '{}';
    choices JSONB := '{}';
    numeric_keys TEXT[] := ARRAY[]::text[];
    resolved TEXT[] := ARRAY[]::text[];
    result JSONB := p_answers;
    refs TEXT[];
    depends_on_selection BOOLEAN;
    progress BOOLEAN;
BEGIN
    IF jsonb_typeof(p_answers) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Invalid answers' USING ERRCODE = '22023';
    END IF;
    SELECT COALESCE(jsonb_agg(component.value), '[]')
    INTO fields
    FROM jsonb_array_elements(p_definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step.value->'components') component;

    FOR field IN SELECT value FROM jsonb_array_elements(fields) LOOP
        field_key := field->>'key';
        IF field->>'type' = 'number' THEN
            numeric_keys := array_append(numeric_keys, field_key);
        ELSIF field->>'type' = 'single_select' THEN
            choices := choices || jsonb_build_object(field_key, (
                SELECT COALESCE(jsonb_agg(COALESCE(value->>'value', value->>'label')), '[]')
                FROM jsonb_array_elements(field->'options')
            ));
        END IF;
        IF field ? 'formula' THEN
            IF field->>'type' <> 'number' THEN
                RAISE EXCEPTION 'Formula requires numeric field' USING ERRCODE = '22023';
            END IF;
            result := result - field_key;
        ELSE
            resolved := array_append(resolved, field_key);
            IF NOT result ? field_key AND field ? 'default_value' THEN
                result := result || jsonb_build_object(field_key, field->'default_value');
            END IF;
        END IF;
    END LOOP;

    IF NOT p_only_defaults THEN
        result := private.prune_sheet_defaults(p_definition, result, p_answers);
    END IF;

    FOR resource IN SELECT value FROM jsonb_array_elements(p_definition->'resources') LOOP
        resource_key := '@resource:' || (resource->>'key');
        numeric_keys := array_append(numeric_keys, resource_key);
        refs := ARRAY[]::text[];
        depends_on_selection := false;
        IF resource ? 'maximum_formula' THEN
            SELECT numeric_refs, uses_selection INTO refs, depends_on_selection
            FROM private.sheet_expression_refs(resource->'maximum_formula', choices);
        END IF;
        pending := pending || jsonb_build_object(resource_key, jsonb_build_object(
            'formula', resource->'maximum_formula', 'refs', refs, 'uses_selection', depends_on_selection, 'resource', resource
        ));
    END LOOP;

    FOR field IN SELECT value FROM jsonb_array_elements(fields) WHERE value ? 'formula' LOOP
        SELECT numeric_refs, uses_selection INTO refs, depends_on_selection
        FROM private.sheet_expression_refs(field->'formula', choices);
        pending := pending || jsonb_build_object(field->>'key', jsonb_build_object(
            'formula', field->'formula', 'refs', refs, 'uses_selection', depends_on_selection
        ));
    END LOOP;

    IF EXISTS (
        SELECT 1 FROM jsonb_each(pending) entry
        WHERE NOT ARRAY(SELECT jsonb_array_elements_text(entry.value->'refs')) <@ numeric_keys
    ) THEN
        RAISE EXCEPTION 'Unknown numeric or resource reference' USING ERRCODE = '22023';
    END IF;

    WHILE pending <> '{}'::jsonb LOOP
        progress := false;
        FOR field_key, field IN SELECT key, value FROM jsonb_each(pending) LOOP
            refs := ARRAY(SELECT jsonb_array_elements_text(field->'refs'));
            IF NOT refs <@ resolved THEN CONTINUE; END IF;
            IF NOT p_only_defaults OR (NOT (field->>'uses_selection')::boolean AND result ?& refs) THEN
                evaluation_context := result || jsonb_build_object('@resources', resource_states, '@progression', progression);
                IF field ? 'resource' THEN
                    resource := field->'resource';
                    resource_key := resource->>'key';
                    capacity := private.sheet_resource_capacity(resource, evaluation_context);
                    resource_states := resource_states || jsonb_build_object(resource_key, jsonb_build_object(
                        'maximum', capacity, 'current', least(capacity, COALESCE((p_current->>resource_key)::integer, (resource->'initial')::integer))
                    ));
                ELSE
                    result := result || jsonb_build_object(field_key,
                        private.evaluate_sheet_expression(field->'formula', evaluation_context));
                END IF;
            END IF;
            resolved := array_append(resolved, field_key);
            pending := pending - field_key;
            progress := true;
        END LOOP;
        IF NOT progress THEN
            RAISE EXCEPTION 'Circular expression' USING ERRCODE = '22023';
        END IF;
    END LOOP;
    RETURN jsonb_build_object('attributes', result, 'resources', resource_states);
END;
$$;

CREATE FUNCTION private.character_sheet_context(p_definition JSONB, p_character UUID, p_version UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
DECLARE
    context JSONB := private.character_resource_values(p_character);
    total_xp BIGINT;
    progression JSONB;
BEGIN
    IF jsonb_path_exists(p_definition, '$.**.kind ? (@ == "progression")') THEN
        SELECT COALESCE(sum(amount), 0) INTO total_xp
        FROM public.character_xp_ledger WHERE character_id = p_character;
        SELECT private.progression_values(rule, total_xp) INTO STRICT progression
        FROM private.progression_versions WHERE id = p_version;

        -- Reserved keys are never part of the character's answers or resource definitions.
        context := context || jsonb_build_object('@progression',
            jsonb_build_object('level', progression->'level', 'total_xp', total_xp));
    END IF;
    RETURN context;
END;
$$;

CREATE OR REPLACE FUNCTION private.validate_character_sheet_answers() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE definition JSONB;field JSONB;v_answer JSONB;answer RECORD;available JSONB;required BOOLEAN;empty_answer BOOLEAN;
BEGIN
 SELECT p.definition INTO definition FROM private.sheet_publications p WHERE p.id=NEW.sheet_publication_id;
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

CREATE OR REPLACE FUNCTION private.recalculate_character_resource_capacity()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    definition JSONB;
    states JSONB;
    state RECORD;
    capacity INTEGER;
    next_value INTEGER;
BEGIN
    SELECT publication.definition INTO definition FROM private.sheet_publications publication
    WHERE publication.id = NEW.sheet_publication_id;
    IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(definition->'resources') WHERE value ? 'maximum_formula'
    ) THEN RETURN NEW; END IF;

    -- The character row was locked before evaluating or mutating its resource rows.
    states := private.resolve_sheet_state(definition, NEW.attributes, false,
        private.character_sheet_context(definition, NEW.id, NEW.progression_version_id))->'resources';
    FOR state IN
        SELECT resource_key, revision, maximum, current_value FROM private.character_resources WHERE character_id = NEW.id
    LOOP
        capacity := (states->state.resource_key->'maximum')::integer;
        IF capacity = state.maximum THEN CONTINUE; END IF;
        next_value := (states->state.resource_key->'current')::integer;
        UPDATE private.character_resources SET maximum = capacity, current_value = next_value, revision = revision + 1
        WHERE character_id = NEW.id AND resource_key = state.resource_key;
        INSERT INTO private.character_resource_history(character_id, resource_key, revision,
            previous_value, current_value, previous_maximum, maximum, actor_user_id)
        VALUES (NEW.id, state.resource_key, state.revision + 1, state.current_value, next_value,
            state.maximum, capacity, private.system_lobby_user_id());
    END LOOP;
    RETURN NEW;
END;
$$;

CREATE FUNCTION private.recalculate_sheet_after_xp_credit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    PERFORM c.id FROM public.characters c
    JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = NEW.character_id AND c.game_system_id = NEW.game_system_id
        AND jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")')
    FOR NO KEY UPDATE OF c;

    IF FOUND THEN
        -- Resolve in a separate statement after the lock so the ledger includes earlier committed credits.
        UPDATE public.characters SET attributes = attributes WHERE id = NEW.character_id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER recalculate_sheet_after_xp_credit AFTER INSERT ON public.character_xp_ledger
FOR EACH ROW EXECUTE FUNCTION private.recalculate_sheet_after_xp_credit();

CREATE OR REPLACE FUNCTION private.grant_event_rewards(event public.game_system_events) RETURNS VOID LANGUAGE plpgsql SET search_path='' AS $$
DECLARE snapshot JSONB;registration private.system_event_registrations%ROWTYPE;character public.characters%ROWTYPE;grant_id UUID;balance NUMERIC;v_item UUID;v_source UUID;v_quantity INTEGER;v_money NUMERIC;v_xp INTEGER;
BEGIN
 IF EXISTS(SELECT 1 FROM private.system_event_registrations r WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='unvalidated') THEN RAISE EXCEPTION 'Validate attendance first' USING ERRCODE='P0002';END IF;
 SELECT p.snapshot INTO snapshot FROM private.system_event_reward_plans p WHERE p.event_id=event.id;
 IF snapshot IS NULL THEN RETURN;END IF;
 v_item:=(snapshot->>'item_id')::uuid;v_source:=(snapshot->>'xp_source_id')::uuid;v_quantity:=(snapshot->>'quantity')::integer;v_money:=(snapshot->>'currency_amount')::numeric;v_xp:=(snapshot->>'xp_amount')::integer;
 IF v_item IS NULL AND v_money=0 AND v_source IS NULL THEN RETURN;END IF;
 IF v_source IS NOT NULL THEN PERFORM 1 FROM public.game_system_xp_sources s WHERE s.id=v_source AND s.game_system_id=event.game_system_id AND s.is_enabled FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Reward source disabled' USING ERRCODE='P0002';END IF;END IF;
 IF v_item IS NOT NULL THEN PERFORM 1 FROM public.items i WHERE i.id=v_item AND i.game_system_id=event.game_system_id AND NOT i.is_archived FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Reward item unavailable' USING ERRCODE='P0002';END IF;END IF;
 -- Lock characters in the same order as wallets before any reward can write either row.
 PERFORM c.id FROM public.characters c
 JOIN private.system_event_registrations r ON r.character_id=c.id
 WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='present'
 ORDER BY c.id FOR NO KEY UPDATE OF c;
 PERFORM w.character_id FROM public.character_wallets w JOIN private.system_event_registrations r ON r.character_id=w.character_id WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='present' ORDER BY w.character_id FOR UPDATE OF w;
 FOR registration IN SELECT * FROM private.system_event_registrations r WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='present' ORDER BY r.character_id LOOP
  SELECT * INTO character FROM public.characters c WHERE c.id=registration.character_id AND c.user_id=registration.user_id AND c.game_system_id=event.game_system_id AND c.status='active';
  IF NOT FOUND OR NOT private.system_participation_allowed(event.game_system_id,registration.user_id) OR NOT EXISTS(SELECT 1 FROM public.game_system_memberships m JOIN public.users u ON u.id=m.user_id WHERE m.game_system_id=event.game_system_id AND m.user_id=registration.user_id AND m.status='active' AND u.is_active) THEN RAISE EXCEPTION 'Participant unavailable' USING ERRCODE='P0002';END IF;
  PERFORM 1 FROM public.users u WHERE u.id=registration.user_id AND u.is_active FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE='P0002';END IF;
  INSERT INTO private.system_event_reward_grants(event_id,character_id,game_system_id,snapshot) VALUES(event.id,character.id,event.game_system_id,snapshot) ON CONFLICT(event_id,character_id) DO NOTHING RETURNING id INTO grant_id;
  IF NOT FOUND THEN CONTINUE;END IF;
  IF v_money>0 THEN
   UPDATE public.character_wallets w SET balance=w.balance+v_money WHERE w.character_id=character.id AND w.balance+v_money<=99999999999999.99 RETURNING w.balance INTO balance;
   IF NOT FOUND THEN RAISE EXCEPTION 'Wallet limit' USING ERRCODE='P0002';END IF;
   INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,currency_name_snapshot,item_id_snapshot,item_name_snapshot) VALUES(character.id,event.game_system_id,v_money,balance,'event_reward',grant_id,snapshot->>'currency_name',v_item,snapshot->>'item_name');
  END IF;
  IF v_item IS NOT NULL THEN
   IF COALESCE((SELECT i.quantity FROM public.character_inventory i WHERE i.character_id=character.id AND i.item_id=v_item AND i.metadata='{}'::jsonb),0)::bigint+v_quantity>2147483647 THEN RAISE EXCEPTION 'Inventory limit' USING ERRCODE='P0002';END IF;
   INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES(character.id,v_item,v_quantity) ON CONFLICT(character_id,item_id,metadata) DO UPDATE SET quantity=public.character_inventory.quantity+EXCLUDED.quantity;
  END IF;
  IF v_source IS NOT NULL THEN
   IF (SELECT COALESCE(sum(l.amount),0)+v_xp FROM public.character_xp_ledger l WHERE l.character_id=character.id)>9007199254740990 THEN RAISE EXCEPTION 'XP limit' USING ERRCODE='P0002';END IF;
   INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,source_name_snapshot,event_key,amount) VALUES(event.game_system_id,character.id,v_source,snapshot->>'xp_type',snapshot->>'xp_name','event:'||event.id||':character:'||character.id,v_xp);
  END IF;
 END LOOP;
END $$;

REVOKE ALL ON FUNCTION private.character_sheet_context(JSONB, UUID, UUID),
    private.recalculate_sheet_after_xp_credit() FROM PUBLIC, anon, authenticated;

COMMIT;
