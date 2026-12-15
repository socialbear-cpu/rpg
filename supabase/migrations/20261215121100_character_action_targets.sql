BEGIN;

ALTER TABLE private.character_sheet_action_executions
    ADD COLUMN target_table_id UUID,
    ADD COLUMN target JSONB,
    ADD CHECK ((target_table_id IS NULL) = (target IS NULL));

ALTER FUNCTION private.valid_sheet_actions(JSONB, JSONB, JSONB, JSONB) RENAME TO valid_sheet_actions_base;
CREATE FUNCTION private.valid_sheet_actions(p_actions JSONB, p_resources JSONB, p_steps JSONB, p_effects JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
BEGIN
    IF jsonb_typeof(p_actions) IS DISTINCT FROM 'array' OR jsonb_array_length(p_actions) > 20 THEN
        RETURN false;
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_actions) action
        WHERE jsonb_typeof(action) <> 'object'
            OR (action ? 'requires_target' AND jsonb_typeof(action->'requires_target') <> 'boolean')
    ) THEN RETURN false; END IF;
    RETURN private.valid_sheet_actions_base(
        (SELECT COALESCE(jsonb_agg(action - 'requires_target' ORDER BY position), '[]'::jsonb)
         FROM jsonb_array_elements(p_actions) WITH ORDINALITY AS entries(action, position)),
        p_resources, p_steps, p_effects);
END;
$$;
REVOKE ALL ON FUNCTION private.valid_sheet_actions(JSONB, JSONB, JSONB, JSONB) FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.execute_character_sheet_action(UUID, UUID, TEXT, UUID) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.execute_character_sheet_action(UUID, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.execute_character_sheet_action(
    p_system UUID, p_character UUID, p_key TEXT, p_request UUID,
    p_table UUID, p_target UUID
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    configured_action JSONB;
    saved RECORD;
    room_status TEXT;
    room_phase TEXT;
    can_target BOOLEAN := false;
    target_identity JSONB;
    result JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_request IS NULL OR p_key IS NULL OR p_key !~ '^[a-z][a-z0-9_]{0,39}$'
        OR (p_table IS NULL) <> (p_target IS NULL) THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system, actor) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system
            AND user_id = actor AND status = 'active' AND sheet_publication_id IS NOT NULL
    ) THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    IF p_table IS NOT NULL AND private.voice_system_member(p_system) THEN
        -- Join, leave and permission changes serialize on this room row.
        SELECT room.status, voice.phase INTO room_status, room_phase
        FROM public.chats room JOIN public.voice_tables voice ON voice.chat_id = room.id
        WHERE room.id = p_table AND room.game_system_id = p_system
        FOR UPDATE OF room;
        can_target := FOUND AND room_status = 'active' AND room_phase <> 'closed'
            AND private.chat_permission(p_table, 'view')
            AND EXISTS (SELECT 1 FROM public.chat_members WHERE chat_id = p_table AND character_id = p_character)
            AND EXISTS (SELECT 1 FROM public.chat_members WHERE chat_id = p_table AND character_id = p_target)
            AND p_target <> p_character;
    END IF;

    -- Characters can share multiple tables. Lock their rows in ID order across tables.
    PERFORM 1 FROM public.characters
    WHERE game_system_id = p_system AND (id = p_character OR (can_target AND id = p_target))
    ORDER BY id FOR NO KEY UPDATE;
    SELECT p.definition INTO definition
    FROM public.characters c JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
    WHERE c.id = p_character AND c.game_system_id = p_system AND c.user_id = actor AND c.status = 'active';
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    SELECT action_key, cost, roll_result, target_table_id, target INTO saved
    FROM private.character_sheet_action_executions WHERE character_id = p_character AND request_id = p_request;
    IF FOUND THEN
        IF saved.action_key <> p_key OR saved.target_table_id IS DISTINCT FROM p_table
            OR (saved.target->>'character_id')::uuid IS DISTINCT FROM p_target THEN
            RETURN jsonb_build_object('status', 'conflict');
        END IF;
        RETURN jsonb_build_object('status', 'ok', 'data', jsonb_strip_nulls(jsonb_build_object(
            'action_key', p_key, 'cost', saved.cost, 'roll', saved.roll_result, 'target', saved.target)));
    END IF;

    SELECT action INTO configured_action
    FROM jsonb_array_elements(definition->'actions') action WHERE action->>'key' = p_key;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
    IF configured_action->'requires_target' = 'true'::jsonb THEN
        IF NOT can_target THEN RETURN jsonb_build_object('status', 'target_unavailable'); END IF;
        SELECT jsonb_build_object('character_id', c.id, 'character_name', c.character_name) INTO target_identity
        FROM public.characters c JOIN public.users u ON u.id = c.user_id AND u.is_active
        WHERE c.id = p_target AND c.game_system_id = p_system AND c.status = 'active'
            AND private.system_entry_allowed(p_system, c.user_id);
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'target_unavailable'); END IF;
    ELSIF p_target IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    result := private.execute_character_sheet_action(p_system, p_character, p_key, p_request);
    IF result->>'status' = 'ok' AND target_identity IS NOT NULL THEN
        UPDATE private.character_sheet_action_executions SET target_table_id = p_table, target = target_identity
        WHERE character_id = p_character AND request_id = p_request;
        result := jsonb_set(result, '{data,target}', target_identity);
    END IF;
    RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.execute_character_sheet_action(UUID, UUID, TEXT, UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_character_sheet_action(UUID, UUID, TEXT, UUID, UUID, UUID) TO authenticated;

CREATE FUNCTION public.execute_character_sheet_action(p_system UUID, p_character UUID, p_key TEXT, p_request UUID)
RETURNS JSONB LANGUAGE sql SET search_path = ''
AS $$
    SELECT public.execute_character_sheet_action(p_system, p_character, p_key, p_request, NULL, NULL);
$$;
REVOKE ALL ON FUNCTION public.execute_character_sheet_action(UUID, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_character_sheet_action(UUID, UUID, TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_character_sheet_actions(p_system UUID, p_character UUID, p_before UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    cursor_time TIMESTAMPTZ := 'infinity';
    result JSONB;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.characters
        WHERE id = p_character AND game_system_id = p_system AND user_id = actor AND status = 'active'
    ) THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    IF p_before IS NOT NULL THEN
        SELECT executed_at INTO cursor_time FROM private.character_sheet_action_executions
        WHERE character_id = p_character AND request_id = p_before;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
    END IF;

    -- The receipt breaks ties between executions with the same timestamp.
    WITH page AS MATERIALIZED (
        SELECT request_id, executed_at, action_key, cost, roll_result, target
        FROM private.character_sheet_action_executions
        WHERE character_id = p_character AND (executed_at, request_id) < (cursor_time, p_before)
        ORDER BY executed_at DESC, request_id DESC
        LIMIT 21
    ), visible AS (
        SELECT * FROM page ORDER BY executed_at DESC, request_id DESC LIMIT 20
    )
    SELECT jsonb_build_object(
        'executions', COALESCE(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'request_id', request_id, 'executed_at', executed_at, 'action_key', action_key, 'cost', cost, 'roll', roll_result, 'target', target
        )) ORDER BY executed_at DESC, request_id DESC), '[]'::jsonb),
        'next_cursor', CASE WHEN (SELECT count(*) FROM page) > 20
            THEN (SELECT request_id FROM visible ORDER BY executed_at, request_id LIMIT 1) END
    ) INTO result FROM visible;
    RETURN jsonb_build_object('status', 'ok', 'data', result);
END;
$$;

REVOKE ALL ON FUNCTION public.list_character_sheet_actions(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_character_sheet_actions(UUID, UUID, UUID) TO authenticated;

COMMIT;
