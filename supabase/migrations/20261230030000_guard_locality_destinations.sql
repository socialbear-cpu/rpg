BEGIN;

-- The existing system lock serializes map edits. Recheck referenced rooms
-- after waiting for an archive or deletion in another transaction.
DO $migration$
DECLARE
    definition text := pg_get_functiondef('public.save_locality_navigation(uuid,uuid,jsonb)'::regprocedure);
    marker text := '    IF (parent_value IS NOT NULL AND NOT private.locality_text_room(p_system,parent_value)) OR EXISTS (';
BEGIN
    IF strpos(definition, marker) = 0 OR strpos(definition, 'RETURN ''{"status":"archived"}''') = 0 THEN
        RAISE EXCEPTION 'Expected the locality navigation guards through migration 169';
    END IF;
    EXECUTE replace(definition, marker, $guard$
    PERFORM 1 FROM public.chats c
      WHERE c.game_system_id=p_system AND (c.id=parent_value OR c.id=ANY(destinations))
      ORDER BY c.id FOR SHARE;
    PERFORM 1 FROM private.lobby_room_settings s
      JOIN public.chats c ON c.id=s.chat_id
      WHERE c.game_system_id=p_system AND (c.id=parent_value OR c.id=ANY(destinations))
      ORDER BY s.chat_id FOR SHARE OF s;

    -- Keep existing links dormant for restoration, but do not add new ones.
    IF EXISTS (
        SELECT 1 FROM public.chats c
        LEFT JOIN private.lobby_room_settings s ON s.chat_id=c.id
        WHERE c.game_system_id=p_system AND (c.status<>'active' OR COALESCE(s.is_archived,false))
          AND ((c.id=parent_value AND entry.parent_id IS DISTINCT FROM parent_value)
            OR (c.id=ANY(destinations) AND NOT EXISTS (
                SELECT 1 FROM private.locality_routes r
                WHERE r.game_system_id=p_system AND r.from_id=p_room AND r.to_id=c.id
            )))
    ) THEN RETURN '{"status":"not_found"}'; END IF;
$guard$ || marker);
END;
$migration$;

COMMIT;
