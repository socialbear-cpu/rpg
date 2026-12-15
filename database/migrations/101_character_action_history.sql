BEGIN;

CREATE INDEX character_sheet_action_history_order
ON private.character_sheet_action_executions(character_id, executed_at DESC, request_id DESC);

CREATE FUNCTION public.list_character_sheet_actions(p_system UUID, p_character UUID, p_before UUID DEFAULT NULL)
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
        SELECT request_id, executed_at, action_key, cost, roll_result
        FROM private.character_sheet_action_executions
        WHERE character_id = p_character AND (executed_at, request_id) < (cursor_time, p_before)
        ORDER BY executed_at DESC, request_id DESC
        LIMIT 21
    ), visible AS (
        SELECT * FROM page ORDER BY executed_at DESC, request_id DESC LIMIT 20
    )
    SELECT jsonb_build_object(
        'executions', COALESCE(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'request_id', request_id, 'executed_at', executed_at, 'action_key', action_key, 'cost', cost, 'roll', roll_result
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
