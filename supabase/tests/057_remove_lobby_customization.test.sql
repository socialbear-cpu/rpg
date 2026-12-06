BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(1);
SELECT hasnt_table('public', 'game_system_lobby_settings', 'Lobby customization storage is removed');
SELECT * FROM finish();
ROLLBACK;
