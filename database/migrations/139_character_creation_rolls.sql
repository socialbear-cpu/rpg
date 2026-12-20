BEGIN;

CREATE FUNCTION private.draw_sheet_dice(p_faces INTEGER, p_quantity INTEGER)
RETURNS INTEGER[] LANGUAGE sql VOLATILE SET search_path='' AS $$
    SELECT array_agg(1 + floor(random() * p_faces)::integer ORDER BY draw)
    FROM generate_series(1, p_quantity) draw;
$$;

CREATE FUNCTION private.keep_sheet_dice(p_rolls INTEGER[], p_keep JSONB)
RETURNS INTEGER[] LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT CASE WHEN p_keep IS NULL THEN p_rolls ELSE ARRAY(
        SELECT value FROM unnest(p_rolls) WITH ORDINALITY AS die(value, position)
        ORDER BY CASE WHEN p_keep->>'mode' = 'highest' THEN -value ELSE value END, position
        LIMIT (p_keep->>'count')::integer
    ) END;
$$;

DO $migration$
DECLARE
    action_source TEXT := replace(pg_get_functiondef('private.execute_character_sheet_action(uuid,uuid,text,uuid)'::regprocedure),chr(13),'');
    draw_start CONSTANT TEXT := 'SELECT array_agg(1 + floor(random() * faces)::integer ORDER BY draw) INTO rolls';
    draw_statement TEXT;
    keep_marker CONSTANT TEXT := $old$kept := ARRAY(
                        SELECT value FROM unnest(final_rolls) WITH ORDINALITY AS die(value, position)
                        ORDER BY CASE WHEN keep_rule->>'mode' = 'highest' THEN -value ELSE value END, position
                        LIMIT (keep_rule->>'count')::integer
                    );$old$;
BEGIN
    IF strpos(action_source,draw_start)=0 OR strpos(action_source,replace(keep_marker,chr(13),''))=0 THEN
        RAISE EXCEPTION 'Unexpected character action dice implementation';
    END IF;
    draw_statement := substr(action_source,strpos(action_source,draw_start));
    draw_statement := left(draw_statement,strpos(draw_statement,';'));
    EXECUTE replace(replace(action_source,draw_statement,
        $$rolls := private.draw_sheet_dice(faces, (dice->>'quantity')::integer);$$),replace(keep_marker,chr(13),''),
        $$kept := private.keep_sheet_dice(final_rolls, keep_rule);$$);
END;
$migration$;

CREATE FUNCTION private.valid_creation_rolls(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
    creation JSONB := p_definition->'creation';
    rules JSONB := creation->'rolls';
    fields JSONB;
    rule JSONB;
    base JSONB;
    result JSONB;
    keep_rule JSONB;
BEGIN
    IF rules IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(rules)<>'array' OR jsonb_array_length(rules)>50 OR
        jsonb_array_length(rules)<>(SELECT count(DISTINCT value->>'field_key') FROM jsonb_array_elements(rules))
        THEN RETURN false; END IF;
    SELECT jsonb_object_agg(field->>'key',field) INTO fields FROM jsonb_array_elements(p_definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step->'components') field WHERE field ? 'key';
    FOR rule IN SELECT value FROM jsonb_array_elements(rules) LOOP
        base := fields->(rule->>'field_key');
        result := fields->(rule->>'result_key');
        keep_rule := rule->'keep';
        IF jsonb_typeof(rule) IS DISTINCT FROM 'object'
            OR rule-ARRAY['field_key','result_key','faces','quantity','modifier','keep','attempts','minimum','maximum']<>'{}'
            OR jsonb_typeof(rule->'field_key') IS DISTINCT FROM 'string'
            OR base->>'type' IS DISTINCT FROM 'number' OR base ?| ARRAY['default_value','formula']
            OR base#>>'{access,read}'='master'
            OR (base ? 'access' AND base#>>'{access,write}' NOT IN ('creation','player'))
            OR (base ? 'views' AND NOT base->'views' ? 'creation')
            OR NOT COALESCE(rule->'faces' IN ('4','6','8','10','12','20','100'),false)
            OR NOT private.creation_integer(rule->'quantity',1,20)
            OR NOT private.creation_integer(rule->'modifier',-100,100)
            OR NOT private.creation_integer(rule->'attempts',1,100)
            OR (keep_rule IS NOT NULL AND (jsonb_typeof(keep_rule) IS DISTINCT FROM 'object'
                OR keep_rule-ARRAY['mode','count']<>'{}' OR NOT COALESCE(keep_rule->>'mode' IN ('highest','lowest'),false)
                OR NOT private.creation_integer(keep_rule->'count',1,(rule->'quantity')::numeric)))
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(creation->'budgets') budget
                CROSS JOIN LATERAL jsonb_array_elements(budget->'fields') allocation
                WHERE allocation->>'field_key'=rule->>'field_key')
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(creation->'templates') template
                WHERE template->'values' ? (rule->>'field_key'))
            THEN RETURN false; END IF;
        IF rule ? 'result_key' AND (jsonb_typeof(rule->'result_key') IS DISTINCT FROM 'string'
            OR result->>'type' IS DISTINCT FROM 'number' OR NOT result ? 'formula'
            OR result#>>'{access,read}'='master' OR (result ? 'views' AND NOT result->'views' ? 'creation')
            OR NOT jsonb_path_exists(result->'formula','$.** ? (@.kind == "field" && @.key == $key)',
                jsonb_build_object('key',rule->'field_key'))) THEN RETURN false; END IF;
        IF (rule ? 'minimum' AND (jsonb_typeof(rule->'minimum') IS DISTINCT FROM 'number'
            OR abs((rule->'minimum')::numeric)>9007199254740991))
            OR (rule ? 'maximum' AND (jsonb_typeof(rule->'maximum') IS DISTINCT FROM 'number'
            OR abs((rule->'maximum')::numeric)>9007199254740991))
            OR (rule->'minimum')::numeric>(rule->'maximum')::numeric THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
EXCEPTION WHEN invalid_parameter_value OR invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.valid_sheet_creation(jsonb)'::regprocedure);
    materializer TEXT := pg_get_functiondef('private.materialize_creation(uuid,uuid,text,jsonb,text,jsonb)'::regprocedure);
    keys_marker CONSTANT TEXT := $$ARRAY['budgets','groups','templates','requires_approval']$$;
    answer_marker CONSTANT TEXT := $$IF NOT private.creation_answers_valid(creation,new_character.attributes) THEN$$;
BEGIN
    IF strpos(validator,keys_marker)=0 OR strpos(materializer,answer_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected creation extension point';
    END IF;
    validator := replace(validator,keys_marker,$$ARRAY['budgets','groups','templates','requires_approval','rolls']$$);
    EXECUTE replace(validator,'IF creation IS NULL THEN RETURN true; END IF;',
        'IF creation IS NULL THEN RETURN true; END IF; IF NOT private.valid_creation_rolls(p_definition) THEN RETURN false; END IF;');
    EXECUTE replace(materializer,answer_marker,$extension$
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(creation->'rolls') rule
            CROSS JOIN LATERAL (SELECT new_character.attributes->COALESCE(rule->>'result_key',rule->>'field_key') AS value) result
            WHERE jsonb_typeof(result.value) IS DISTINCT FROM 'number'
                OR result.value::numeric < (rule->'minimum')::numeric OR result.value::numeric > (rule->'maximum')::numeric
        ) THEN RAISE EXCEPTION 'Creation roll result outside limits' USING ERRCODE='22023'; END IF;
    $extension$||answer_marker);
END;
$migration$;

CREATE TABLE private.creation_roll_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    publication_id UUID NOT NULL REFERENCES private.sheet_publications(id),
    revision INTEGER NOT NULL DEFAULT 0,
    UNIQUE (system_id,user_id,publication_id)
);

CREATE TABLE private.creation_roll_attempts (
    draft_id UUID NOT NULL REFERENCES private.creation_roll_drafts(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    revision INTEGER NOT NULL,
    field_key TEXT NOT NULL,
    attempt INTEGER NOT NULL,
    result JSONB NOT NULL,
    PRIMARY KEY (draft_id,request_id),
    UNIQUE (draft_id,field_key,attempt)
);

CREATE TABLE private.creation_roll_submissions (
    draft_id UUID NOT NULL REFERENCES private.creation_roll_drafts(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    input JSONB NOT NULL,
    result JSONB NOT NULL,
    PRIMARY KEY (draft_id,request_id)
);

ALTER TABLE private.creation_roll_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.creation_roll_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.creation_roll_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.creation_roll_drafts, private.creation_roll_attempts, private.creation_roll_submissions
FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.latest_creation_rolls(p_draft UUID)
RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$
    SELECT COALESCE(jsonb_object_agg(field_key,result),'{}') FROM (
        SELECT DISTINCT ON (field_key) field_key,result FROM private.creation_roll_attempts
        WHERE draft_id=p_draft ORDER BY field_key,attempt DESC
    ) latest;
$$;

CREATE OR REPLACE FUNCTION public.get_current_character_sheet(p_system UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
    IF private.system_lobby_user_id() IS NULL OR NOT private.can_access_game_system(p_system) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
    END IF;
    RETURN (SELECT jsonb_build_object('game_system_id',p_system,'definition',private.sheet_visible_definition(p.definition))
        || CASE WHEN COALESCE(jsonb_array_length(p.definition#>'{creation,rolls}'),0)>0
            THEN jsonb_build_object('publication_id',p.id) ELSE '{}'::jsonb END
        FROM private.sheet_editorial_state s JOIN private.sheet_publications p ON p.id=s.published_id
        WHERE s.game_system_id=p_system);
END;
$$;

CREATE FUNCTION public.get_creation_roll_draft(p_system UUID,p_publication UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    draft private.creation_roll_drafts%ROWTYPE;
    publication RECORD;
BEGIN
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
    END IF;
    SELECT p.id,p.definition INTO publication FROM private.sheet_editorial_state s
    JOIN private.sheet_publications p ON p.id=s.published_id WHERE s.game_system_id=p_system;
    IF NOT FOUND OR publication.id IS DISTINCT FROM p_publication
        OR COALESCE(jsonb_array_length(publication.definition#>'{creation,rolls}'),0)=0 THEN
        RAISE EXCEPTION 'Creation sheet changed' USING ERRCODE='P1390';
    END IF;
    INSERT INTO private.creation_roll_drafts(system_id,user_id,publication_id)
    VALUES(p_system,actor,p_publication) ON CONFLICT (system_id,user_id,publication_id) DO NOTHING;
    SELECT * INTO draft FROM private.creation_roll_drafts
    WHERE system_id=p_system AND user_id=actor AND publication_id=p_publication FOR SHARE;
    RETURN jsonb_build_object('draft_id',draft.id,'revision',draft.revision,'results',private.latest_creation_rolls(draft.id));
END;
$$;

CREATE FUNCTION public.roll_creation_attribute(p_system UUID,p_draft UUID,p_revision INTEGER,p_field TEXT,p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    draft private.creation_roll_drafts%ROWTYPE;
    previous private.creation_roll_attempts%ROWTYPE;
    rule JSONB;
    dice INTEGER[];
    kept INTEGER[];
    attempt_number INTEGER;
    result JSONB;
BEGIN
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
    END IF;
    IF p_request IS NULL OR p_field IS NULL OR p_revision IS NULL THEN
        RAISE EXCEPTION 'Invalid creation roll' USING ERRCODE='22023';
    END IF;
    SELECT * INTO draft FROM private.creation_roll_drafts
    WHERE id=p_draft AND system_id=p_system AND user_id=actor FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Draft unavailable' USING ERRCODE='P0002'; END IF;
    SELECT * INTO previous FROM private.creation_roll_attempts WHERE draft_id=draft.id AND request_id=p_request;
    IF FOUND THEN
        IF previous.field_key<>p_field OR previous.revision<>p_revision+1 THEN
            RAISE EXCEPTION 'Request identifier already used' USING ERRCODE='P1390';
        END IF;
        RETURN jsonb_build_object('revision',previous.revision,'result',previous.result);
    END IF;
    IF draft.revision<>p_revision THEN RAISE EXCEPTION 'Creation draft changed' USING ERRCODE='P1390'; END IF;
    SELECT entry INTO rule FROM private.sheet_editorial_state s
    JOIN private.sheet_publications p ON p.id=s.published_id
    CROSS JOIN LATERAL jsonb_array_elements(p.definition#>'{creation,rolls}') entry
    WHERE s.game_system_id=p_system AND p.id=draft.publication_id AND entry->>'field_key'=p_field;
    IF NOT FOUND THEN RAISE EXCEPTION 'Creation roll unavailable' USING ERRCODE='P1390'; END IF;
    SELECT COALESCE(max(attempt),0)+1 INTO attempt_number FROM private.creation_roll_attempts
    WHERE draft_id=draft.id AND field_key=p_field;
    IF attempt_number>(rule->>'attempts')::integer THEN
        RAISE EXCEPTION 'Creation roll limit reached' USING ERRCODE='P1390';
    END IF;
    dice := private.draw_sheet_dice((rule->>'faces')::integer,(rule->>'quantity')::integer);
    kept := private.keep_sheet_dice(dice,rule->'keep');
    result := jsonb_build_object('attempt',attempt_number,'rolls',dice,'kept',kept,
        'total',(SELECT sum(value) FROM unnest(kept) value)+(rule->>'modifier')::integer);
    INSERT INTO private.creation_roll_attempts(draft_id,request_id,revision,field_key,attempt,result)
    VALUES(draft.id,p_request,p_revision+1,p_field,attempt_number,result);
    UPDATE private.creation_roll_drafts SET revision=p_revision+1 WHERE id=draft.id;
    RETURN jsonb_build_object('revision',p_revision+1,'result',result);
END;
$$;

ALTER FUNCTION public.create_sheet_character(UUID,TEXT,JSONB,TEXT) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.create_sheet_character(UUID,TEXT,JSONB,TEXT) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.create_sheet_character(p_system UUID,p_name TEXT,p_attributes JSONB,p_template TEXT,p_rolls JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    publication RECORD;
    draft private.creation_roll_drafts%ROWTYPE;
    receipt private.creation_roll_submissions%ROWTYPE;
    submission_id UUID;
    roll_values JSONB;
    submitted JSONB;
    result JSONB;
BEGIN
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor) THEN
        RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
    END IF;
    IF jsonb_typeof(p_attributes) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Invalid creation attributes' USING ERRCODE='22023';
    END IF;
    IF p_rolls IS NOT NULL THEN
        IF jsonb_typeof(p_rolls) IS DISTINCT FROM 'object'
            OR NOT private.creation_integer(p_rolls->'revision',0,5000)
            OR p_rolls->>'request_id' IS NULL OR p_rolls->>'draft_id' IS NULL THEN
            RAISE EXCEPTION 'Invalid creation submission' USING ERRCODE='22023';
        END IF;
        submission_id := (p_rolls->>'request_id')::uuid;
        SELECT * INTO draft FROM private.creation_roll_drafts
        WHERE id=(p_rolls->>'draft_id')::uuid AND user_id=actor AND system_id=p_system FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Draft unavailable' USING ERRCODE='P0002'; END IF;
        submitted := jsonb_build_object('name',p_name,'attributes',p_attributes,'template',p_template,'rolls',p_rolls);
        SELECT * INTO receipt FROM private.creation_roll_submissions s
        WHERE s.draft_id=draft.id AND s.request_id=submission_id;
        IF FOUND THEN
            IF receipt.input<>submitted THEN RAISE EXCEPTION 'Request identifier already used' USING ERRCODE='P1390'; END IF;
            RETURN receipt.result;
        END IF;
    END IF;
    SELECT p.id,p.definition INTO publication FROM private.sheet_editorial_state s
    JOIN private.sheet_publications p ON p.id=s.published_id WHERE s.game_system_id=p_system;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sheet not found' USING ERRCODE='P0002'; END IF;
    IF COALESCE(jsonb_array_length(publication.definition#>'{creation,rolls}'),0)=0 AND p_rolls IS NULL THEN
        RETURN private.create_sheet_character(p_system,p_name,p_attributes,p_template);
    END IF;
    IF draft.publication_id IS DISTINCT FROM publication.id OR draft.revision IS DISTINCT FROM (p_rolls->>'revision')::integer THEN
        RAISE EXCEPTION 'Creation draft changed or missing' USING ERRCODE='P1390';
    END IF;
    roll_values := private.latest_creation_rolls(draft.id);
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(publication.definition#>'{creation,rolls}') rule
        WHERE NOT roll_values ? (rule->>'field_key') OR p_attributes ? (rule->>'field_key')) THEN
        RAISE EXCEPTION 'Missing roll or manually submitted roll value' USING ERRCODE='22023';
    END IF;
    result := private.create_sheet_character(p_system,p_name,p_attributes || COALESCE((
        SELECT jsonb_object_agg(key,value->'total') FROM jsonb_each(roll_values)
    ),'{}'),p_template);
    INSERT INTO private.creation_roll_submissions(draft_id,request_id,input,result)
    VALUES(draft.id,submission_id,submitted,result);
    RETURN result;
EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'Invalid creation submission' USING ERRCODE='22023';
END;
$$;

CREATE FUNCTION public.create_sheet_character(p_system UUID,p_name TEXT,p_attributes JSONB,p_template TEXT)
RETURNS JSONB LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
    SELECT public.create_sheet_character(p_system,p_name,p_attributes,p_template,NULL);
$$;

REVOKE ALL ON FUNCTION private.draw_sheet_dice(INTEGER,INTEGER),private.keep_sheet_dice(INTEGER[],JSONB),
    private.valid_creation_rolls(JSONB),private.latest_creation_rolls(UUID),public.get_creation_roll_draft(UUID,UUID),
    public.roll_creation_attribute(UUID,UUID,INTEGER,TEXT,UUID),public.create_sheet_character(UUID,TEXT,JSONB,TEXT,JSONB),
    public.create_sheet_character(UUID,TEXT,JSONB,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_creation_roll_draft(UUID,UUID),public.roll_creation_attribute(UUID,UUID,INTEGER,TEXT,UUID),
    public.create_sheet_character(UUID,TEXT,JSONB,TEXT,JSONB),public.create_sheet_character(UUID,TEXT,JSONB,TEXT) TO authenticated;

COMMIT;
