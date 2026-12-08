BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;


SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{}')->>'status'='ok','Owner reads scoped audit');
RESET ROLE;INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id,format_version,changes) VALUES('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001','legacy_fixture','f4200000-0000-4000-8000-000000000001',0,NULL);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"action":"legacy_fixture"}')#>'{data,entries,0,changes}'='null'::jsonb,'legacy entry has no invented details');
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"password","password":"SECRET_AUDIT_MARKER_123","expected_revision":1,"confirm_cancel_pending":false}')->>'status'='ok','password policy saved');
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"action":"save_access"}')#>>'{data,total}'='1','one audit success per access operation');
SELECT pg_temp.require(public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"password","expected_revision":2,"confirm_cancel_pending":false}')->>'status'='ok','no-op replay succeeds');
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"action":"save_access"}')#>>'{data,total}'='1','no-op replay does not duplicate audit success');
SELECT pg_temp.require(public.manage_system_publications('save','f4200000-0000-4000-8000-000000000001',NULL,'{"kind":"mural","title":"SECRET_BODY_MARKER","body":"SECRET_BODY_MARKER","event_id":null,"location_id":null,"occurred_at":null,"expected_revision":1}')->>'status'='ok','draft saved without copying its text into audit');
DO $$ BEGIN BEGIN PERFORM public.manage_system_settings('access_save','f4200000-0000-4000-8000-000000000001',NULL,'{"access_mode":"public","expected_revision":2,"confirm_cancel_pending":false}');RAISE EXCEPTION 'Injected failure' USING ERRCODE='P0002';EXCEPTION WHEN no_data_found THEN NULL;END;END $$;
SELECT pg_temp.require(public.manage_system_settings('access_read','f4200000-0000-4000-8000-000000000001',NULL,'{}')#>>'{data,access_mode}'='password','operation rollback retains policy');
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"action":"save_access"}')#>>'{data,total}'='1','rollback leaves no successful audit entry');
RESET ROLE;INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_type,resource_id,changes) VALUES('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001','test_sanitizer','system','f4200000-0000-4000-8000-000000000001','{"before":{"access_mode":"SECRET_AUDIT_MARKER","password_hash":"SECRET_AUDIT_MARKER"},"after":{"access_mode":"approval","token":"SECRET_AUDIT_MARKER"},"fields_changed":["access_mode","token"]}');SET LOCAL ROLE authenticated;
SELECT pg_temp.require(position('SECRET_' IN public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{}')::text)=0,'audit contains no password, token or editorial text markers');
RESET ROLE;SELECT pg_temp.require(position((SELECT access_password_hash FROM public.game_systems WHERE id='f4200000-0000-4000-8000-000000000001') IN public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{}')::text)=0,'audit contains no stored password hash');
DO $$ BEGIN FOR i IN 1..22 LOOP INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_type,resource_id,occurred_at) VALUES('f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001','page_entry','administration',gen_random_uuid(),'2050-01-01T00:00Z');END LOOP;END $$;SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"action":"page_entry","page":2,"page_size":20}')#>>'{data,total}'='22','filtered pagination total');
SELECT pg_temp.require(jsonb_array_length(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"action":"page_entry","page":2,"page_size":20}')#>'{data,entries}')=2,'second page contains remainder');
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{"page_size":101}')->>'status'='invalid_input','bounded page size');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{}')->>'status'='forbidden','member cannot read administrative audit');
RESET ROLE;UPDATE public.game_system_memberships SET role='mod' WHERE game_system_id='f4200000-0000-4000-8000-000000000001' AND user_id='f4100000-0000-4000-8000-000000000002';SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_audit('f4200000-0000-4000-8000-000000000001','{}')->>'status'='forbidden','Mod cannot read sensitive audit');
RESET ROLE;ROLLBACK;SELECT 'SYSTEM_AUDIT_PASSED_ROLLED_BACK' verification;
