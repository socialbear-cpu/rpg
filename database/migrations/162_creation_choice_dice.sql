BEGIN;

DO $migration$
DECLARE
    validator text := pg_get_functiondef('private.valid_creation_rolls(jsonb)'::regprocedure);
    submitter text := pg_get_functiondef('public.create_sheet_character(uuid,text,jsonb,text,jsonb)'::regprocedure);
    keys_marker CONSTANT text := $$'result_key','bonuses','faces'$$;
    check_marker CONSTANT text := $$IF rule ? 'result_key' AND$$;
    submit_marker CONSTANT text := $$roll_values := private.latest_creation_rolls(draft.id);$$;
BEGIN
    IF strpos(validator,keys_marker)=0 OR strpos(validator,check_marker)=0 OR strpos(submitter,submit_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected creation dice extension point';
    END IF;
    validator := replace(validator,keys_marker,$$'result_key','bonuses','dice_by_choice','faces'$$);
    EXECUTE replace(validator,check_marker,$check$
        IF rule ? 'dice_by_choice' THEN
            DECLARE
                mapping jsonb := rule->'dice_by_choice';
                src jsonb := fields->(mapping->>'field_key');
                entries jsonb := mapping->'options';
            BEGIN
                IF jsonb_typeof(mapping) IS DISTINCT FROM 'object'
                    OR mapping - ARRAY['field_key','options'] <> '{}'
                    OR jsonb_typeof(mapping->'field_key') IS DISTINCT FROM 'string'
                    OR src->>'type' IS DISTINCT FROM 'single_select' OR src->>'selection_mode'='multiple'
                    OR src#>>'{access,read}'='master'
                    OR (src ? 'access' AND src#>>'{access,write}' NOT IN ('creation','player'))
                    OR (src ? 'views' AND NOT src->'views' ? 'creation')
                    OR jsonb_typeof(entries) IS DISTINCT FROM 'array'
                    OR jsonb_array_length(entries) NOT BETWEEN 1 AND 50
                    OR jsonb_array_length(entries) <> jsonb_array_length(src->'options')
                    OR jsonb_array_length(entries) <> (SELECT count(DISTINCT item->>'option') FROM jsonb_array_elements(entries) item)
                    OR EXISTS (
                        SELECT 1 FROM jsonb_array_elements(entries) item
                        WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
                            OR item - ARRAY['option','faces'] <> '{}'
                            OR jsonb_typeof(item->'option') IS DISTINCT FROM 'string'
                            OR NOT COALESCE(item->'faces' IN ('4','6','8','10','12','20','100'),false)
                            OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(src->'options') opt
                                WHERE COALESCE(opt->>'value',opt->>'label')=item->>'option')
                    ) THEN RETURN false; END IF;
            END;
        END IF;
        $check$ || check_marker);
    submitter := replace(submitter,'0,5000)','0,250000)');
    EXECUTE replace(submitter,submit_marker,submit_marker || $submit$
    -- Only the submitted option can supply a total. Never merge other choices into the sheet.
    SELECT COALESCE(jsonb_object_agg(rule->>'field_key',roll_values->storage_key),'{}')
    INTO roll_values
    FROM jsonb_array_elements(publication.definition#>'{creation,rolls}') rule
    CROSS JOIN LATERAL (SELECT (rule->>'field_key') ||
        CASE WHEN rule ? 'dice_by_choice' THEN ':' || (p_attributes->>(rule#>>'{dice_by_choice,field_key}'))
             ELSE '' END AS storage_key) keys
    WHERE roll_values ? storage_key AND (NOT rule ? 'dice_by_choice' OR
        p_attributes->(rule#>>'{dice_by_choice,field_key}') = roll_values->storage_key->'choice');
    $submit$);
END;
$migration$;

DROP FUNCTION public.roll_creation_attribute(UUID,UUID,INTEGER,TEXT,UUID);
CREATE FUNCTION public.roll_creation_attribute(p_system UUID,p_draft UUID,p_revision INTEGER,p_field TEXT,p_request UUID,p_choice TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    draft private.creation_roll_drafts%ROWTYPE;
    previous private.creation_roll_attempts%ROWTYPE;
    -- Field keys cannot contain a colon. Each option has its own attempt budget.
    storage_key TEXT := p_field || COALESCE(':' || p_choice,'');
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
        IF previous.result->>'choice' IS DISTINCT FROM p_choice OR previous.field_key<>storage_key OR previous.revision<>p_revision+1 THEN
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
    WHERE draft_id=draft.id AND field_key=storage_key;
    IF attempt_number>(rule->>'attempts')::integer THEN
        RAISE EXCEPTION 'Creation roll limit reached' USING ERRCODE='P1390';
    END IF;
    IF rule ? 'dice_by_choice' THEN
        SELECT jsonb_set(rule,'{faces}',item->'faces') INTO rule
        FROM jsonb_array_elements(rule#>'{dice_by_choice,options}') item WHERE item->>'option'=p_choice;
        IF NOT FOUND THEN RAISE EXCEPTION 'Choose a valid die option' USING ERRCODE='22023'; END IF;
    ELSIF p_choice IS NOT NULL THEN
        RAISE EXCEPTION 'Unexpected die option' USING ERRCODE='22023';
    END IF;
    dice := private.draw_sheet_dice((rule->>'faces')::integer,(rule->>'quantity')::integer);
    kept := private.keep_sheet_dice(dice,rule->'keep');
    result := jsonb_build_object('attempt',attempt_number,'rolls',dice,'kept',kept,
        'total',(SELECT sum(value) FROM unnest(kept) value)+(rule->>'modifier')::integer);
    IF p_choice IS NOT NULL THEN result := result || jsonb_build_object('choice',p_choice); END IF;
    INSERT INTO private.creation_roll_attempts(draft_id,request_id,revision,field_key,attempt,result)
    VALUES(draft.id,p_request,p_revision+1,storage_key,attempt_number,result);
    UPDATE private.creation_roll_drafts SET revision=p_revision+1 WHERE id=draft.id;
    RETURN jsonb_build_object('revision',p_revision+1,'result',result);
END;
$$;

REVOKE ALL ON FUNCTION public.roll_creation_attribute(UUID,UUID,INTEGER,TEXT,UUID,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.roll_creation_attribute(UUID,UUID,INTEGER,TEXT,UUID,TEXT) TO authenticated;

COMMIT;
