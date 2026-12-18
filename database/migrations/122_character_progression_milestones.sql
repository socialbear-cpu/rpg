BEGIN;

CREATE FUNCTION private.progression_limit(p_rule JSONB)
RETURNS BIGINT LANGUAGE sql IMMUTABLE SET search_path=''
AS $$
    SELECT least(COALESCE((p_rule->>'max_level')::bigint,9007199254740991),
        CASE WHEN p_rule->>'mode'='custom' AND p_rule->'extrapolate'='false'::jsonb
             THEN jsonb_array_length(p_rule->'thresholds') ELSE 9007199254740991 END);
$$;

CREATE FUNCTION private.valid_sheet_milestones(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path=''
AS $$
DECLARE
    catalogue JSONB := p_definition->'milestones';
    milestone JSONB;
    choice JSONB;
    entry RECORD;
    known JSONB := '{}';
BEGIN
    IF catalogue IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(catalogue)<>'array' OR jsonb_array_length(catalogue)>30 THEN RETURN false; END IF;
    FOR milestone IN SELECT value FROM jsonb_array_elements(catalogue) LOOP
        IF jsonb_typeof(milestone)<>'object' OR milestone-ARRAY['key','label','level','requires_approval','after','choices']<>'{}'
            OR NOT milestone ?& ARRAY['key','label','choices']
            OR jsonb_typeof(milestone->'key')<>'string' OR milestone->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR known ? (milestone->>'key')
            OR jsonb_typeof(milestone->'label')<>'string' OR length(btrim(milestone->>'label')) NOT BETWEEN 1 AND 80
            OR (milestone ? 'level' AND NOT private.creation_integer(milestone->'level',2,1000000))
            OR (milestone ? 'requires_approval' AND jsonb_typeof(milestone->'requires_approval')<>'boolean')
            OR jsonb_typeof(milestone->'choices')<>'array' OR jsonb_array_length(milestone->'choices') NOT BETWEEN 1 AND 10
            OR jsonb_array_length(milestone->'choices')<>(SELECT count(DISTINCT option->>'key') FROM jsonb_array_elements(milestone->'choices') option)
            THEN RETURN false; END IF;
        IF milestone ? 'after' AND (jsonb_typeof(milestone->'after')<>'object'
            OR (milestone->'after')-ARRAY['milestone_key','choice_key']<>'{}'
            OR jsonb_typeof(milestone#>'{after,milestone_key}') IS DISTINCT FROM 'string'
            OR jsonb_typeof(milestone#>'{after,choice_key}') IS DISTINCT FROM 'string'
            OR NOT COALESCE((known->(milestone#>>'{after,milestone_key}')) ? (milestone#>>'{after,choice_key}'),false))
            THEN RETURN false; END IF;
        FOR choice IN SELECT value FROM jsonb_array_elements(milestone->'choices') LOOP
            IF jsonb_typeof(choice)<>'object' OR choice-ARRAY['key','label','attributes','resources','ability_keys']<>'{}'
                OR NOT choice ?& ARRAY['key','label']
                OR jsonb_typeof(choice->'key')<>'string' OR choice->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(choice->'label')<>'string' OR length(btrim(choice->>'label')) NOT BETWEEN 1 AND 80
                THEN RETURN false; END IF;
            IF choice ? 'ability_keys' AND choice->'ability_keys'<>'[]'
                AND NOT private.equipment_bonuses_valid(p_definition,jsonb_build_object('ability_keys',choice->'ability_keys'))
                THEN RETURN false; END IF;
            IF choice ? 'attributes' AND (jsonb_typeof(choice->'attributes')<>'object'
                OR (SELECT count(*) FROM jsonb_each(choice->'attributes'))>10) THEN RETURN false; END IF;
            FOR entry IN SELECT * FROM jsonb_each(choice->'attributes') LOOP
                IF NOT private.creation_integer(entry.value,-1000000,1000000) OR entry.value='0'::jsonb OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'steps') step
                    CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
                    WHERE field->>'key'=entry.key AND field->>'type'='number' AND NOT field ? 'formula'
                        AND field#>>'{access,read}'='player' AND field#>>'{access,write}'='evolution'
                ) THEN RETURN false; END IF;
            END LOOP;
            IF choice ? 'resources' AND (jsonb_typeof(choice->'resources')<>'object'
                OR (SELECT count(*) FROM jsonb_each(choice->'resources'))>10) THEN RETURN false; END IF;
            FOR entry IN SELECT * FROM jsonb_each(choice->'resources') LOOP
                IF NOT private.creation_integer(entry.value,1,1000000) OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'resources') resource WHERE resource->>'key'=entry.key
                ) THEN RETURN false; END IF;
            END LOOP;
        END LOOP;
        known := known || jsonb_build_object(milestone->>'key',
            (SELECT jsonb_agg(option->'key') FROM jsonb_array_elements(milestone->'choices') option));
    END LOOP;
    RETURN true;
EXCEPTION WHEN invalid_parameter_value OR invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

DO $migration$
DECLARE
    rule_validator TEXT := pg_get_functiondef('private.is_valid_progression(jsonb)'::regprocedure);
    calculator TEXT := pg_get_functiondef('private.progression_values(jsonb,bigint)'::regprocedure);
    admin TEXT := pg_get_functiondef('private.system_progression(text,uuid,jsonb)'::regprocedure);
    sheet TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    mode_marker CONSTANT TEXT := $$IF p_rule->>'mode'='linear' THEN$$;
    loop_marker CONSTANT TEXT := ' WHILE low+1<high LOOP';
    next_marker CONSTANT TEXT := '(private.progression_threshold(p_rule,low+1)-p_xp)::bigint';
    levels_marker CONSTANT TEXT := 'FROM generate_series(0,19) n;';
    sheet_marker CONSTANT TEXT := 'IF NOT private.valid_sheet_creation(p_definition)';
    projection CONSTANT TEXT := $$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots','equipment_sets','creation']$$;
BEGIN
    IF strpos(rule_validator,mode_marker)=0 OR strpos(calculator,loop_marker)=0 OR strpos(calculator,next_marker)=0
        OR strpos(admin,levels_marker)=0 OR strpos(sheet,sheet_marker)=0 OR strpos(sheet,projection)=0
        THEN RAISE EXCEPTION 'Unexpected progression milestone extension point'; END IF;
    EXECUTE replace(rule_validator,mode_marker,$extension$
        IF (p_rule ? 'max_level' AND NOT private.creation_integer(p_rule->'max_level',1,1000000))
            OR (p_rule ? 'extrapolate' AND (p_rule->>'mode' IS DISTINCT FROM 'custom'
                OR jsonb_typeof(p_rule->'extrapolate')<>'boolean')) THEN RETURN false; END IF;
        p_rule := p_rule-ARRAY['max_level','extrapolate'];
    $extension$||mode_marker);
    calculator := replace(calculator,loop_marker,' high:=least(high,private.progression_limit(p_rule));'||chr(10)||loop_marker);
    EXECUTE replace(calculator,next_marker,'CASE WHEN low+1=private.progression_limit(p_rule) THEN 0 ELSE '||next_marker||' END');
    EXECUTE replace(admin,levels_marker,'FROM generate_series(0,19) n WHERE n<private.progression_limit(rule);');
    sheet := replace(sheet,sheet_marker,'IF NOT private.valid_sheet_milestones(p_definition) THEN RETURN false; END IF; '||sheet_marker);
    EXECUTE replace(sheet,projection,$$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots','equipment_sets','creation','milestones']$$);
END;
$migration$;

CREATE TABLE private.character_milestone_choices (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    milestone_key TEXT NOT NULL,
    choice_key TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','granted','rejected')),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY(character_id,milestone_key)
);
CREATE INDEX character_milestone_pending_idx ON private.character_milestone_choices(requested_at,character_id) WHERE status='pending';
ALTER TABLE private.character_milestone_choices ENABLE ROW LEVEL SECURITY;

CREATE TABLE private.progression_credit_requests (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    source_id UUID NOT NULL,
    amount INTEGER NOT NULL CHECK(amount>0),
    PRIMARY KEY(character_id,request_id)
);
ALTER TABLE private.progression_credit_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_milestone_choices,private.progression_credit_requests FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.milestone_is_available(p_character UUID,p_milestone JSONB,p_level BIGINT)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path=''
AS $$
    SELECT p_level>=COALESCE((p_milestone->>'level')::bigint,1)
        AND (NOT p_milestone ? 'after' OR EXISTS (
            SELECT 1 FROM private.character_milestone_choices previous
            WHERE previous.character_id=p_character AND previous.milestone_key=p_milestone#>>'{after,milestone_key}'
                AND previous.choice_key=p_milestone#>>'{after,choice_key}' AND previous.status='granted'
        ));
$$;

CREATE FUNCTION private.apply_milestone_choice(p_system UUID,p_character UUID,p_actor UUID,p_key TEXT,p_choice JSONB,p_definition JSONB)
RETURNS VOID LANGUAGE plpgsql SET search_path=''
AS $$
DECLARE
    reward RECORD;
    ability TEXT;
    answers JSONB;
    effects JSONB;
    recovered_count INTEGER;
BEGIN
    IF p_choice ? 'attributes' THEN
        SELECT attributes INTO STRICT answers FROM public.characters WHERE id=p_character;
        FOR reward IN SELECT * FROM jsonb_each(p_choice->'attributes') LOOP
            answers := jsonb_set(answers,ARRAY[reward.key],
                to_jsonb(COALESCE((answers->>reward.key)::numeric,0)+reward.value::numeric));
        END LOOP;
        UPDATE public.characters SET attributes=answers WHERE id=p_character;
    END IF;
    FOR ability IN SELECT value FROM jsonb_array_elements_text(p_choice->'ability_keys') LOOP
        IF NOT private.set_character_ability_grant(p_system,p_character,ability,'progression',p_key,true) THEN
            RAISE EXCEPTION 'Milestone ability unavailable' USING ERRCODE='22023';
        END IF;
    END LOOP;
    IF p_choice ? 'resources' THEN
        WITH proposed AS (
            SELECT state.resource_key,state.current_value AS previous,
                least(state.maximum,state.current_value+resource_delta.value::integer) AS next_value
            FROM private.character_resources state
            JOIN jsonb_each(p_choice->'resources') resource_delta ON resource_delta.key=state.resource_key
            WHERE state.character_id=p_character
        ), recovered AS (
            UPDATE private.character_resources state SET current_value=proposed.next_value,revision=state.revision+1
            FROM proposed WHERE state.character_id=p_character AND state.resource_key=proposed.resource_key
              AND proposed.next_value>proposed.previous
            RETURNING state.resource_key,state.revision,proposed.previous,state.current_value,state.maximum
        ), recorded AS (
            INSERT INTO private.character_resource_history(character_id,resource_key,revision,previous_value,current_value,
                previous_maximum,maximum,actor_user_id,operation)
            SELECT p_character,resource_key,revision,previous,current_value,maximum,maximum,p_actor,'recover' FROM recovered
            RETURNING resource_key,previous_value,current_value
        )
        SELECT (SELECT count(*) FROM recorded),jsonb_agg(effect) INTO recovered_count,effects
        FROM jsonb_array_elements(p_definition->'effects') effect
        JOIN recorded balance ON balance.resource_key=effect#>>'{activate_on,resource_key}'
        WHERE effect#>>'{activate_on,event}'='resource_threshold' AND effect#>>'{activate_on,direction}'='at_or_above'
            AND balance.previous_value<(effect#>>'{activate_on,threshold}')::integer
            AND balance.current_value>=(effect#>>'{activate_on,threshold}')::integer;
        PERFORM private.activate_character_conditions(p_character,effects);
        IF recovered_count>0 THEN UPDATE public.characters SET attributes=attributes WHERE id=p_character; END IF;
    END IF;
END;
$$;

CREATE FUNCTION public.character_progression_events(p_system UUID,p_character UUID,p_action TEXT,p_payload JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    master BOOLEAN;
    basis RECORD;
    current_level BIGINT;
    entries JSONB;
    milestone JSONB;
    choice JSONB;
    saved private.character_milestone_choices%ROWTYPE;
    receipt private.progression_credit_requests%ROWTYPE;
    v_key TEXT := p_payload->>'milestone_key';
    requested_choice TEXT := p_payload->>'choice_key';
    next_status TEXT;
    v_request_id UUID;
    v_source_id UUID;
    credited INTEGER;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor) OR NOT private.system_module_enabled(p_system,'experience')
        THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    IF p_action IS NULL OR p_action NOT IN ('status','claim','review','queue','credit') OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
        THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    master := private.has_system_role(p_system,ARRAY['owner']);
    IF p_action IN ('review','queue','credit') AND NOT master THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    IF p_action='queue' THEN
        IF p_character IS NOT NULL OR p_payload<>'{}' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
        SELECT COALESCE(jsonb_agg(row.entry ORDER BY row.requested_at,row.character_id,row.milestone_key),'[]') INTO entries
        FROM (
            SELECT jsonb_build_object('character_id',c.id,'character_name',c.character_name,'milestone_key',claim.milestone_key,
                'milestone_label',t->>'label','choice_label',o->>'label') AS entry,
                claim.requested_at,claim.character_id,claim.milestone_key
            FROM private.character_milestone_choices claim JOIN public.characters c ON c.id=claim.character_id
            JOIN private.sheet_publications p ON p.id=c.sheet_publication_id
            CROSS JOIN LATERAL jsonb_array_elements(p.definition->'milestones') t
            CROSS JOIN LATERAL jsonb_array_elements(t->'choices') o
            WHERE c.game_system_id=p_system AND c.status='active' AND claim.status='pending'
                AND t->>'key'=claim.milestone_key AND o->>'key'=claim.choice_key
            ORDER BY claim.requested_at,claim.character_id,claim.milestone_key LIMIT 50
        ) row;
        RETURN jsonb_build_object('status','ok','data',jsonb_build_object('entries',entries));
    END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    SELECT c.user_id,p.definition,version.rule INTO basis
    FROM public.characters c JOIN private.sheet_publications p ON p.id=c.sheet_publication_id
    JOIN private.progression_versions version ON version.id=c.progression_version_id
    WHERE c.id=p_character AND c.game_system_id=p_system AND c.status='active'
        AND (c.user_id=actor OR (master AND p_action IN ('review','credit')))
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;

    IF p_action='credit' THEN
        IF NOT p_payload ?& ARRAY['source_id','request_id'] OR p_payload-ARRAY['source_id','request_id']<>'{}'
            THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
        v_request_id := (p_payload->>'request_id')::uuid;
        v_source_id := (p_payload->>'source_id')::uuid;
        IF v_request_id IS NULL OR v_source_id IS NULL THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
        SELECT * INTO receipt FROM private.progression_credit_requests r
        WHERE r.character_id=p_character AND r.request_id=v_request_id;
        IF FOUND THEN
            IF receipt.source_id<>v_source_id THEN RETURN jsonb_build_object('status','conflict'); END IF;
            RETURN jsonb_build_object('status','ok','data',jsonb_build_object('amount',receipt.amount));
        END IF;
        PERFORM 1 FROM public.game_system_xp_sources s WHERE s.id=v_source_id AND s.game_system_id=p_system
            AND s.source_type='custom' AND s.is_enabled FOR SHARE;
        IF NOT FOUND THEN RETURN jsonb_build_object('status','unavailable'); END IF;
        credited := private.grant_character_xp(p_character,v_source_id,'manual:'||p_character||':'||v_request_id);
        IF credited<=0 THEN RETURN jsonb_build_object('status','unavailable'); END IF;
        INSERT INTO private.progression_credit_requests VALUES(p_character,v_request_id,v_source_id,credited);
        RETURN jsonb_build_object('status','ok','data',jsonb_build_object('amount',credited));
    END IF;

    SELECT (private.progression_values(basis.rule,COALESCE(sum(amount),0)::bigint)->>'level')::bigint INTO current_level
    FROM public.character_xp_ledger WHERE character_id=p_character;
    IF p_action='status' THEN
        IF p_payload<>'{}' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
        SELECT COALESCE(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('key',m.value->>'key','choice_key',claim.choice_key,'status',
            COALESCE(claim.status,CASE WHEN private.milestone_is_available(p_character,m.value,current_level) THEN 'available' ELSE 'locked' END)))
            ORDER BY m.position),'[]') INTO entries
        FROM jsonb_array_elements(basis.definition->'milestones') WITH ORDINALITY m(value,position)
        LEFT JOIN private.character_milestone_choices claim ON claim.character_id=p_character AND claim.milestone_key=m.value->>'key';
        RETURN jsonb_build_object('status','ok','data',jsonb_build_object('entries',entries));
    END IF;
    IF v_key IS NULL OR v_key !~ '^[a-z][a-z0-9_]{0,39}$' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    SELECT value INTO milestone FROM jsonb_array_elements(basis.definition->'milestones') WHERE value->>'key'=v_key;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
    SELECT * INTO saved FROM private.character_milestone_choices WHERE character_id=p_character AND milestone_key=v_key;
    IF p_action='claim' THEN
        IF requested_choice IS NULL OR p_payload-ARRAY['milestone_key','choice_key']<>'{}'
            THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
        IF saved.character_id IS NOT NULL THEN
            IF saved.choice_key<>requested_choice THEN RETURN jsonb_build_object('status','conflict'); END IF;
            RETURN jsonb_build_object('status','ok','data',jsonb_build_object('status',saved.status));
        END IF;
        IF NOT private.milestone_is_available(p_character,milestone,current_level) THEN RETURN jsonb_build_object('status','unavailable'); END IF;
        next_status := CASE WHEN NOT milestone ? 'level' OR milestone->'requires_approval'='true' THEN 'pending' ELSE 'granted' END;
    ELSE
        next_status := p_payload->>'decision';
        IF COALESCE(next_status,'') NOT IN ('granted','rejected') OR p_payload-ARRAY['milestone_key','decision']<>'{}'
            THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
        IF saved.character_id IS NULL THEN RETURN jsonb_build_object('status','not_found'); END IF;
        IF saved.status=next_status THEN RETURN jsonb_build_object('status','ok','data',jsonb_build_object('status',saved.status)); END IF;
        IF saved.status<>'pending' OR NOT private.system_entry_allowed(p_system,basis.user_id)
            OR NOT private.milestone_is_available(p_character,milestone,current_level) THEN RETURN jsonb_build_object('status','conflict'); END IF;
        requested_choice := saved.choice_key;
    END IF;
    SELECT value INTO choice FROM jsonb_array_elements(milestone->'choices') WHERE value->>'key'=requested_choice;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    IF next_status='granted' THEN PERFORM private.apply_milestone_choice(p_system,p_character,actor,v_key,choice,basis.definition); END IF;
    INSERT INTO private.character_milestone_choices(character_id,milestone_key,choice_key,status)
    VALUES(p_character,v_key,requested_choice,next_status)
    ON CONFLICT(character_id,milestone_key) DO UPDATE SET status=EXCLUDED.status;
    RETURN jsonb_build_object('status','ok','data',jsonb_build_object('status',next_status));
EXCEPTION WHEN invalid_text_representation THEN RETURN jsonb_build_object('status','invalid_input');
    WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception OR check_violation
        THEN RETURN jsonb_build_object('status','formula_error');
END;
$$;

REVOKE ALL ON FUNCTION private.progression_limit(JSONB),private.valid_sheet_milestones(JSONB),
    private.milestone_is_available(UUID,JSONB,BIGINT),private.apply_milestone_choice(UUID,UUID,UUID,TEXT,JSONB,JSONB),
    public.character_progression_events(UUID,UUID,TEXT,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.character_progression_events(UUID,UUID,TEXT,JSONB) TO authenticated;

COMMIT;
