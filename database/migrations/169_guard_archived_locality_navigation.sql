BEGIN;

-- Keep the authorization, revision check and audit installed by 132 and 137.
-- Lock the chat after its system, before inspecting the archive flags.
DO $migration$
DECLARE
    definition text := pg_get_functiondef('public.save_locality_navigation(uuid,uuid,jsonb)'::regprocedure);
    marker text := '    SELECT * INTO entry FROM private.locality_navigation WHERE room_id=p_room AND game_system_id=p_system;';
BEGIN
    IF strpos(definition, marker) = 0 THEN
        RAISE EXCEPTION 'Missing locality navigation revision check';
    END IF;
    EXECUTE replace(definition, marker, $guard$
    PERFORM 1 FROM public.chats WHERE id=p_room AND game_system_id=p_system FOR NO KEY UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    PERFORM 1 FROM private.lobby_room_settings WHERE chat_id=p_room FOR NO KEY UPDATE;
    IF EXISTS (SELECT 1 FROM public.chats WHERE id=p_room AND status <> 'active')
       OR EXISTS (SELECT 1 FROM private.lobby_room_settings WHERE chat_id=p_room AND is_archived)
    THEN RETURN '{"status":"archived"}'; END IF;
$guard$ || marker);
END;
$migration$;

COMMIT;
