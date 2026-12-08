BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;

CREATE TEMP TABLE post_input AS SELECT '{"kind":"mural","title":"Aviso","body":"Texto seguro <script>não executar</script>","event_id":null,"location_id":null,"occurred_at":null,"expected_revision":1}'::jsonb value;
CREATE TEMP TABLE post_saved AS SELECT public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,(SELECT value FROM post_input)) result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM post_saved),'owner creates separate draft');
CREATE TEMP TABLE post_id AS SELECT(result#>>'{data,post,id}')::uuid id FROM post_saved;
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_publications('list','f4200000-0000-4000-8000-000000000001',NULL,'{"kind":"mural","state":"published","page":1,"page_size":20}')#>>'{data,total}'='0','member never sees drafts');
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{"expected_revision":1}')->>'status'='forbidden','member cannot publish');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{"expected_revision":1}')->>'status'='ok','owner publishes');
SELECT pg_temp.require(public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),(SELECT value||'{"body":"Correção em rascunho","expected_revision":2}'::jsonb FROM post_input))->>'status'='ok','correction remains draft');
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{"expected_revision":2}')->>'status'='conflict','stale publication conflicts');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_publications('detail','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{}')#>>'{data,post,published,body}'='Texto seguro <script>não executar</script>','published text unchanged by draft');
SELECT pg_temp.require(public.manage_system_publications('detail','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{}')#>'{data,post,draft}'='null'::jsonb,'draft content omitted');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_publications('archive','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{"expected_revision":3}')->>'status'='ok','archive preserves revisions');
SELECT pg_temp.require(public.manage_system_publications('history','f4200000-0000-4000-8000-000000000001',(SELECT id FROM post_id),'{"page":1,"page_size":20}')#>>'{data,total}'='4','all revisions retained');

CREATE TEMP TABLE rules_first AS SELECT public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,'{"kind":"rules","title":"Regras um","body":"Versão anterior","event_id":null,"location_id":null,"occurred_at":null,"expected_revision":1}') result;
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM rules_first),'{"expected_revision":1}')->>'status'='ok','first rules publish');
CREATE TEMP TABLE rules_second AS SELECT public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,'{"kind":"rules","title":"Regras dois","body":"Versão vigente","event_id":null,"location_id":null,"occurred_at":null,"expected_revision":1}') result;
SELECT pg_temp.require(public.manage_system_publications('publish','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM rules_second),'{"expected_revision":1}')->>'status'='ok','new rules supersede previous current');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_publications('history','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,post,id}')::uuid FROM rules_second),'{"page":1,"page_size":20}')#>>'{data,total}'='2','members can inspect former published rules without drafts');
RESET ROLE;ROLLBACK;SELECT 'COMMUNITY_PUBLICATIONS_PASSED_ROLLED_BACK' verification;
