BEGIN;

DO $$
DECLARE
    source TEXT := pg_get_functiondef('public.character_progression_events(uuid,uuid,text,jsonb)'::regprocedure);
    mat TEXT := pg_get_functiondef('private.system_modules_preview(uuid,jsonb)'::regprocedure);
    lock_marker TEXT := '    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;';
    old_guard TEXT := '    IF p_action<>''status'' THEN PERFORM private.require_system_module(p_system,''experience'',false); END IF;';
    known_claim TEXT := '    SELECT * INTO saved FROM private.character_milestone_choices';
    queue_marker TEXT := '                AND t->>''key''=claim.milestone_key';
    status_marker TEXT := '        RETURN jsonb_build_object(''status'',''ok'',''data'',jsonb_build_object(''entries'',entries));';
    listing_marker TEXT := 'LEFT JOIN private.character_milestone_choices claim ON claim.character_id=p_character AND claim.milestone_key=m.value->>''key'';';
    review_marker TEXT := '    WHERE c.game_system_id=p_system AND c.status=''active'' AND m.status=''pending'';';
BEGIN
    IF strpos(source,lock_marker)=0 OR strpos(source,old_guard)=0 OR strpos(source,known_claim)=0
        OR strpos(source,queue_marker)=0 OR strpos(source,status_marker)=0 OR strpos(source,listing_marker)=0
        OR strpos(mat,review_marker)=0 OR strpos(source,' OR NOT private.system_module_enabled(p_system,''experience'')')=0
        THEN RAISE EXCEPTION 'Missing narrative milestone boundary'; END IF;
    source:=replace(source,' OR NOT private.system_module_enabled(p_system,''experience'')','');
    source:=replace(source,old_guard,'    IF p_action=''credit'' THEN PERFORM private.require_system_module(p_system,''experience'',false); END IF;');
    source:=replace(source,queue_marker,
        '                AND (private.system_module_enabled(p_system,''experience'') OR NOT (t ? ''level''))'||E'\n'||queue_marker);
    source:=replace(source,listing_marker,replace(listing_marker,';',
        E'\n        WHERE private.system_module_enabled(p_system,''experience'') OR NOT (m.value ? ''level'');'));
    source:=replace(source,known_claim,$sql$
    IF milestone ? 'level' THEN PERFORM private.require_system_module(p_system,'experience',false); END IF;
$sql$||known_claim);
    EXECUTE source;

    EXECUTE replace(mat,review_marker,$sql$
    WHERE c.game_system_id=p_system AND c.status='active' AND m.status='pending'
        AND NOT EXISTS (
            SELECT FROM private.sheet_publications p
            CROSS JOIN LATERAL jsonb_array_elements(p.definition->'milestones') milestone
            WHERE p.id=c.sheet_publication_id AND p.game_system_id=c.game_system_id
                AND milestone->>'key'=m.milestone_key AND NOT (milestone ? 'level')
        );
$sql$);
END;
$$;

COMMIT;
