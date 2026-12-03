BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

SET LOCAL ROLE authenticated;

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.game_system_character_sheets'::regclass
      AND conname = 'game_system_character_sheets_no_conditions_check'
  ),
  'removes the legacy constraint that rejected all condition properties'
);

SELECT ok(
  private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"origin","label":"Origem","position":0,"components":[{"key":"origin","label":"Origem","type":"single_select","required":true,"position":0,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city"},{"label":"Floresta","value":"forest"}]}]},{"key":"visual","label":"Visual","position":1,"components":[{"key":"map","label":"Mapa","type":"visual_composition","composition_key":"map","condition":{"logic":"all","rules":[{"component_key":"origin","operator":"equals","value":"city"}]},"required":false,"position":0,"width":"full","show_on_card":false},{"key":"settlement","label":"Assentamento","type":"single_select","required":false,"position":1,"width":"full","show_on_card":false,"presentation":"canvas","composition_key":"map","options":[{"label":"Vila","value":"village","condition":{"logic":"all","rules":[{"component_key":"origin","operator":"equals","value":"city"}]},"x":5,"y":5,"width":30,"height":30,"rotation":0},{"label":"Acampamento","value":"camp","condition":{"logic":"all","rules":[{"component_key":"origin","operator":"equals","value":"forest"}]},"x":40,"y":5,"width":30,"height":30,"rotation":0}]}]}]}'::jsonb
  ),
  'accepts linked options and a visual composition conditional on an earlier choice'
);

SELECT * FROM finish();
ROLLBACK;
