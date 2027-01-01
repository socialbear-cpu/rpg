BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

SET LOCAL ROLE authenticated;

SELECT ok(
  private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"city_art","label":"Arte urbana","type":"visual_composition","composition_key":"city_art","required":false,"position":0,"width":"full","show_on_card":false},{"key":"field_art","label":"Arte rural","type":"visual_composition","composition_key":"field_art","required":false,"position":1,"width":"full","show_on_card":false},{"key":"origin","label":"Origem","type":"single_select","required":true,"position":2,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city","composition_key":"city_art"},{"label":"Campo","value":"field","composition_key":"field_art"}]}]}]}'::jsonb
  ),
  'accepts option links to compositions regardless of component ordering'
);

SELECT ok(
  NOT private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"origin","label":"Origem","type":"single_select","required":true,"position":0,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city","composition_key":"missing_art"}]}]}]}'::jsonb
  ),
  'rejects links to compositions that do not exist in the same step'
);

SELECT ok(
  NOT private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"city_art","label":"Arte urbana","type":"visual_composition","composition_key":"city_art","required":false,"position":0,"width":"full","show_on_card":false},{"key":"origin","label":"Origem","type":"single_select","required":true,"position":1,"width":"full","show_on_card":false,"presentation":"canvas","options":[{"label":"Cidade","value":"city","composition_key":"city_art","x":5,"y":5,"width":30,"height":30,"rotation":0}]}]}]}'::jsonb
  ),
  'rejects general composition links on canvas options'
);

SELECT ok(
  private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[{"key":"origin","label":"Origem","type":"single_select","required":true,"position":0,"width":"full","show_on_card":false,"presentation":"select","options":[{"label":"Cidade","value":"city"}]}]}]}'::jsonb
  ),
  'continues accepting existing definitions without composition links'
);

SELECT * FROM finish();
ROLLBACK;
