BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES ('28000000-0000-4000-8000-000000000001', 'visual-sheet-owner@example.test', '{}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '28000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"28000000-0000-4000-8000-000000000001","aal":"aal2"}', true);

SELECT ok(
  private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[],"elements":[{"key":"portrait","type":"image","image_url":"https://cdn.example/portrait.jpg","description":"Retrato","x":60,"y":5,"width":30,"height":40,"rotation":0},{"key":"heading","type":"text","text":"Ficha","x":5,"y":5,"width":30,"height":15,"rotation":-5}]}]}'::jsonb
  ),
  'accepts positioned images and text'
);

SELECT ok(
  NOT private.is_valid_character_sheet_definition(
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[],"elements":[{"key":"portrait","type":"image","image_url":"http://cdn.example/portrait.jpg","x":80,"y":5,"width":30,"height":40,"rotation":0}]}]}'::jsonb
  ),
  'rejects unsafe image URLs and elements outside the page'
);

SELECT is(
  public.create_game_system_with_metadata(
    'Visual Sheet Test',
    NULL,
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[],"elements":[{"key":"portrait","type":"image","image_url":"https://cdn.example/portrait.jpg","description":"Retrato","x":60,"y":5,"width":30,"height":40,"rotation":0}]}]}'::jsonb,
    ARRAY['text']::TEXT[],
    ARRAY[]::TEXT[]
  )->>'status',
  'created',
  'creates a system whose sheet contains positioned visual elements'
);

SELECT ok(
  public.manage_character_sheet('save_draft',
    (SELECT id FROM public.game_systems WHERE name = 'Visual Sheet Test'),NULL,jsonb_build_object('expected_revision',1,'definition',
    '{"version":1,"steps":[{"key":"identity","label":"Identidade","position":0,"components":[],"elements":[{"key":"heading","type":"text","text":"Ficha atualizada","x":5,"y":5,"width":30,"height":15,"rotation":0}]}]}'::jsonb
  ))->'data'->'definition' @> '{"steps":[{"elements":[{"key":"heading","type":"text","text":"Ficha atualizada"}]}]}'::jsonb,
  'allows the system owner to draft positioned visual elements with a revision'
);

SELECT is(public.manage_character_sheet('publish',(SELECT id FROM public.game_systems WHERE name='Visual Sheet Test'),NULL,'{"expected_revision":2}')->>'status','ok','publishes the reviewed visual definition');
SELECT throws_ok($legacy$SELECT public.update_game_system_character_sheet((SELECT id FROM public.game_systems WHERE name='Visual Sheet Test'),'{}')$legacy$,'40001',NULL,'legacy revisionless update cannot bypass publication');
SELECT * FROM finish();
ROLLBACK;
