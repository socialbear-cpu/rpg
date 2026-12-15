BEGIN;

-- Authorized game_systems updates must be able to evaluate the modules CHECK.
GRANT EXECUTE ON FUNCTION private.valid_system_modules(JSONB) TO authenticated;

COMMIT;
