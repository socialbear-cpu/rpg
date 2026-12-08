BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid='public.game_systems'::regclass AND attname='access_mode') THEN EXECUTE 'UPDATE public.game_systems SET access_mode=''approval'' WHERE id=''f4200000-0000-4000-8000-000000000001''';END IF;END $$;
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
RESET ROLE;DELETE FROM public.game_system_memberships WHERE game_system_id='f4200000-0000-4000-8000-000000000001' AND user_id='f4100000-0000-4000-8000-000000000002';SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
CREATE TEMP TABLE pending_entry AS SELECT public.manage_system_admission('request','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('message',NULL,'idempotency_key',gen_random_uuid())) result;
RESET ROLE;SELECT pg_temp.require(private.admit_system_user('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002'),'trusted authorized admission succeeds');
SELECT pg_temp.require((SELECT status='approved' FROM private.system_admission_requests WHERE id=(SELECT(result#>>'{data,request,id}')::uuid FROM pending_entry)),'membership from another authorized path closes pending request');
RESET ROLE;ROLLBACK;SELECT 'ADMISSION_OTHER_ENTRY_PASSED_ROLLED_BACK' verification;
