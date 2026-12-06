BEGIN;

-- Lobby presentation now uses the standard layout for every system.
DROP TABLE IF EXISTS public.game_system_lobby_settings;

COMMIT;
