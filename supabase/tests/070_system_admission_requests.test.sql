BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000003','p4-requester@test.invalid','{}'),('f4100000-0000-4000-8000-000000000004','p4-sanctioned@test.invalid','{}'),('f4100000-0000-4000-8000-000000000005','p4-quota@test.invalid','{}');
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid='public.game_systems'::regclass AND attname='access_mode') THEN EXECUTE 'UPDATE public.game_systems SET access_mode=''approval'' WHERE id=''f4200000-0000-4000-8000-000000000001''';END IF;END $$;
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000003',true);SET LOCAL ROLE authenticated;

CREATE TEMP TABLE admission AS SELECT public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,'{"message":"Quero participar","idempotency_key":"f4400000-0000-4000-8000-000000000001"}') result;
SELECT pg_temp.require((SELECT result->>'status'='ok' FROM admission),'outsider can request admission');
CREATE TEMP TABLE admission_id AS SELECT(result#>>'{data,request,id}')::uuid id FROM admission;
SELECT pg_temp.require(public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,'{"message":"Quero participar","idempotency_key":"f4400000-0000-4000-8000-000000000001"}')#>>'{data,request,id}'=(SELECT id::text FROM admission_id),'creation retry idempotent');
SELECT pg_temp.require(public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,'{"message":"Duplicado","idempotency_key":"f4400000-0000-4000-8000-000000000002"}')->>'status'='conflict','one pending per system and user');
SELECT pg_temp.require(public.manage_system_admission('decide','f4200000-0000-4000-8000-000000000001',(SELECT id FROM admission_id),'{"expected_revision":1,"decision":"approve","response":null,"idempotency_key":"f4400000-0000-4000-8000-000000000003"}')->>'status'='forbidden','requester cannot approve self');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_admission('decide','f4200000-0000-4000-8000-000000000001',(SELECT id FROM admission_id),'{"expected_revision":1,"decision":"approve","response":null,"idempotency_key":"f4400000-0000-4000-8000-000000000003"}')->>'status'='ok','owner approves User membership');
SELECT pg_temp.require(public.manage_system_admission('decide','f4200000-0000-4000-8000-000000000001',(SELECT id FROM admission_id),'{"expected_revision":1,"decision":"approve","response":null,"idempotency_key":"f4400000-0000-4000-8000-000000000003"}')->>'status'='ok','decision retry idempotent');
RESET ROLE;
SELECT pg_temp.require((SELECT role='user' AND status='active' FROM public.game_system_memberships WHERE game_system_id='f4200000-0000-4000-8000-000000000001' AND user_id='f4100000-0000-4000-8000-000000000003'),'never elevates role');
SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000004',true);
CREATE TEMP TABLE blocked_admission AS SELECT public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,'{"message":null,"idempotency_key":"f4400000-0000-4000-8000-000000000004"}') result;
RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO public.game_system_memberships(game_system_id,user_id,role,status) VALUES('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000004','user','removed');
SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);
SELECT pg_temp.require(public.manage_system_admission('decide','f4200000-0000-4000-8000-000000000001',(SELECT(result#>>'{data,request,id}')::uuid FROM blocked_admission),'{"expected_revision":1,"decision":"approve","response":null,"idempotency_key":"f4400000-0000-4000-8000-000000000005"}')->>'status'='forbidden','approval cannot restore sanctioned membership');
RESET ROLE;SELECT pg_temp.require((SELECT status='removed' FROM public.game_system_memberships WHERE game_system_id='f4200000-0000-4000-8000-000000000001' AND user_id='f4100000-0000-4000-8000-000000000004'),'sanction retained');
SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000005',true);
DO $$ DECLARE result JSONB;i INTEGER;BEGIN FOR i IN 1..3 LOOP result:=public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('message',NULL,'idempotency_key',gen_random_uuid()));PERFORM pg_temp.require(result->>'status'='ok','quota permits three requests');PERFORM pg_temp.require(public.manage_system_admission('cancel','f4200000-0000-4000-8000-000000000001',(result#>>'{data,request,id}')::uuid,'{"expected_revision":1}')->>'status'='ok','requester can cancel own pending');END LOOP;PERFORM pg_temp.require(public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('message',NULL,'idempotency_key',gen_random_uuid()))->>'status'='quota_exceeded','fourth request limited in rolling day');END $$;
RESET ROLE;
ROLLBACK;SELECT 'SYSTEM_ADMISSION_PASSED_ROLLED_BACK' verification;
