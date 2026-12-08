BEGIN;
CREATE FUNCTION pg_temp.require(ok BOOLEAN,message TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Sheet expression: %',message;END IF;END $$;
SELECT pg_temp.require(private.sheet_expression_refs('{"kind":"binary","operator":"+","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":2}}')=ARRAY['strength'],'safe references');
SELECT pg_temp.require(private.evaluate_sheet_expression('{"kind":"call","name":"floor","args":[{"kind":"binary","operator":"/","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":2}}]}','{"strength":7}')=3,'safe arithmetic');
SELECT pg_temp.require(private.evaluate_sheet_expression('{"kind":"call","name":"floor","args":[{"kind":"binary","operator":"/","left":{"kind":"number","value":0.3},"right":{"kind":"number","value":0.1}}]}','{}')=2,'SQL and JavaScript use the same arithmetic');
DO $$ DECLARE expression JSONB;bad BOOLEAN; BEGIN
 FOREACH expression IN ARRAY ARRAY['{"kind":"call","args":[{"kind":"number","value":1}]}'::jsonb,'{"kind":"field"}'::jsonb,'{"kind":"number"}'::jsonb,'{"kind":"binary","left":{"kind":"number","value":1},"right":{"kind":"number","value":1}}'::jsonb,'{"kind":"call","name":"eval","args":[{"kind":"number","value":1}]}'::jsonb] LOOP
  bad:=false;BEGIN PERFORM private.sheet_expression_refs(expression);EXCEPTION WHEN SQLSTATE '22023' THEN bad:=true;END;PERFORM pg_temp.require(bad,'malformed AST rejected: '||expression::text);
 END LOOP;
END $$;
SELECT pg_temp.require(private.resolve_sheet_values('{"steps":[{"components":[{"key":"strength","type":"number","default_value":7},{"key":"bonus","type":"number","formula":{"kind":"binary","operator":"*","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":2}}}]}]}','{"bonus":999}')='{"strength":7,"bonus":14}'::jsonb,'defaults and server-owned formulas');
DO $$ DECLARE bad BOOLEAN:=false;BEGIN BEGIN PERFORM private.resolve_sheet_values('{"steps":[{"components":[{"key":"a","type":"number","formula":{"kind":"field","key":"a"}}]}]}','{}');EXCEPTION WHEN SQLSTATE '22023' THEN bad:=true;END;PERFORM pg_temp.require(bad,'cycle rejected');END $$;
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('e5100000-0000-4000-8000-000000000001','p3-store-owner@test.invalid','{}'),('e5100000-0000-4000-8000-000000000002','p3-store-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('e5200000-0000-4000-8000-000000000001','p3-store','P3 Store','e5100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('e5100000-0000-4000-8000-000000000001','e5200000-0000-4000-8000-000000000001','owner'),('e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES('e5200000-0000-4000-8000-000000000001','{"version":1,"layout_mode":"step_by_step","steps":[{"key":"main","label":"Main","position":0,"components":[{"key":"strength","label":"Strength","type":"number","required":false,"position":0,"width":"full","show_on_card":false}]}]}') ON CONFLICT(game_system_id) DO UPDATE SET definition=excluded.definition;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('e5300000-0000-4000-8000-000000000001','e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','P3 Buyer');


UPDATE public.characters SET attributes='{"strength":7}' WHERE id='e5300000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub','e5100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE expression_definition AS SELECT '{"version":1,"steps":[{"key":"main","label":"Main","position":0,"components":[{"key":"strength","label":"Strength","type":"number","required":false,"position":0,"width":"full","show_on_card":false,"default_value":7},{"key":"bonus","label":"Bonus","type":"number","required":false,"position":1,"width":"full","show_on_card":false,"formula":{"kind":"binary","operator":"*","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":2}}}]}]}'::jsonb definition;
SELECT pg_temp.require(public.manage_character_sheet('save_draft','e5200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('expected_revision',1,'definition',(SELECT definition FROM expression_definition)))->>'status'='ok','formula draft accepted');
SELECT pg_temp.require(public.manage_character_sheet('publish','e5200000-0000-4000-8000-000000000001',NULL,'{"expected_revision":2}')->>'status'='ok','formula publication accepted');
RESET ROLE;
INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES('e5300000-0000-4000-8000-000000000002','e5100000-0000-4000-8000-000000000002','e5200000-0000-4000-8000-000000000001','Calculated','{"bonus":999}');
SELECT pg_temp.require((SELECT attributes='{"strength":7,"bonus":14}'::jsonb FROM public.characters WHERE id='e5300000-0000-4000-8000-000000000002'),'new character authoritative values');
SELECT pg_temp.require((SELECT attributes='{"strength":7}'::jsonb FROM public.characters WHERE id='e5300000-0000-4000-8000-000000000001'),'old answers unchanged');
DO $$ DECLARE bad BOOLEAN:=false;BEGIN BEGIN UPDATE public.characters SET attributes=attributes||'{"unknown":1}' WHERE id='e5300000-0000-4000-8000-000000000002';EXCEPTION WHEN SQLSTATE '22023' THEN bad:=true;END;PERFORM pg_temp.require(bad,'unknown attribute rejected');END $$;

SELECT pg_temp.require(public.manage_character_sheet('restore_impact','e5200000-0000-4000-8000-000000000001',(SELECT id FROM private.sheet_publications WHERE game_system_id='e5200000-0000-4000-8000-000000000001' AND revision=1),'{}')->'data'->>'compatible'='false','restore exposes impact of removing new answered fields');
SELECT pg_temp.require(public.manage_character_sheet('restore','e5200000-0000-4000-8000-000000000001',(SELECT id FROM private.sheet_publications WHERE game_system_id='e5200000-0000-4000-8000-000000000001' AND revision=1),'{"expected_revision":3}')->>'status'='incompatible','incompatible restore never rewrites responses');
CREATE FUNCTION pg_temp.insert_sheet_answers(definition JSONB,answers JSONB,valid BOOLEAN) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE system UUID:=gen_random_uuid();hero UUID:=gen_random_uuid();result JSONB;
BEGIN
 BEGIN
 INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES(system,'conditional-'||system,'Conditional','e5100000-0000-4000-8000-000000000001');
 INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system,definition);
 INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES(hero,'e5100000-0000-4000-8000-000000000001',system,'Conditional',answers) RETURNING attributes INTO result;
 EXCEPTION WHEN SQLSTATE '22023' THEN IF valid THEN RAISE;ELSE RETURN NULL;END IF;END;
 IF NOT valid THEN RAISE EXCEPTION 'Invalid conditional answer accepted';END IF;
 IF definition#>>'{steps,0,components,0,type}'='single_select' AND NOT (definition#>'{steps,0,components,0}') ? 'selection_mode' THEN PERFORM pg_temp.require((private.sheet_publication_impact(system,jsonb_set(definition,'{steps,0,components,0,selection_mode}','"single"'))->>'compatible')::boolean,'implicit single and explicit single remain compatible');END IF;RETURN result;
END $$;
CREATE TEMP TABLE conditional_definition AS SELECT '{"version":1,"steps":[{"key":"main","label":"Main","position":0,"components":[{"key":"origin","label":"Origin","type":"single_select","presentation":"select","required":true,"position":0,"width":"full","show_on_card":false,"options":[{"label":"A","value":"a"},{"label":"B","value":"b"}]},{"key":"visual","label":"Visual","type":"visual_composition","composition_key":"composition_1","condition":{"logic":"all","rules":[{"component_key":"origin","operator":"equals","value":"a"}]},"required":false,"position":1,"width":"full","show_on_card":false},{"key":"detail","label":"Detail","type":"single_select","presentation":"canvas","composition_key":"composition_1","required":true,"position":2,"width":"full","show_on_card":false,"options":[{"label":"One","value":"one","condition":{"logic":"all","rules":[{"component_key":"origin","operator":"equals","value":"a"}]},"x":5,"y":5,"width":20,"height":20,"rotation":0}]}],"elements":[{"key":"title","type":"text","text":"Title","composition_key":"composition_1","x":0,"y":0,"width":20,"height":20,"rotation":0}]}]}'::jsonb definition;
SELECT pg_temp.require(pg_temp.insert_sheet_answers((SELECT definition FROM conditional_definition),'{"origin":"b"}',true)='{"origin":"b"}'::jsonb,'hidden required choice ignores its default');
SELECT pg_temp.require(pg_temp.insert_sheet_answers((SELECT jsonb_set(definition,'{steps,0,components,2,default_value}','"one"') FROM conditional_definition),'{"origin":"b"}',true)='{"origin":"b"}'::jsonb,'hidden defaults are not reintroduced');
SELECT pg_temp.insert_sheet_answers((SELECT definition FROM conditional_definition),'{"origin":"b","detail":"one"}',false);
SELECT pg_temp.require(pg_temp.insert_sheet_answers((SELECT jsonb_set(definition,'{steps,0,components}',jsonb_build_array(definition#>'{steps,0,components,0}',(definition#>'{steps,0,components,2}')-ARRAY['default_value','composition_key']||'{"presentation":"select"}')) FROM conditional_definition),'{"origin":"b"}',true)='{"origin":"b"}'::jsonb,'required select with no available options may be omitted');
ROLLBACK;
SELECT 'SHEET_EXPRESSIONS_PASSED_ROLLED_BACK' verification;
