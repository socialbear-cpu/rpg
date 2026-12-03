BEGIN;

-- Conditions are validated by game_system_character_sheets_definition_check.
-- Remove the legacy guard that was added when conditions were temporarily disabled.
ALTER TABLE public.game_system_character_sheets
    DROP CONSTRAINT IF EXISTS game_system_character_sheets_no_conditions_check;

COMMIT;
