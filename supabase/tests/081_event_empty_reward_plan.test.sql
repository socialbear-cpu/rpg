BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
RESET ROLE;INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,registration_enabled,capacity) VALUES('f4800000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','Sem recompensa','2050-03-01T19:00Z','2050-03-01T21:00Z',true,2);INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id,attendance) VALUES('f4800000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4300000-0000-4000-8000-000000000001','present');SET LOCAL ROLE authenticated;
SELECT public.manage_event_rewards('save','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{"expected_revision":1,"item_id":null,"quantity":0,"currency_amount":0,"xp_source_id":null}');
SELECT public.manage_system_event('start','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{"expected_revision":2}');
RESET ROLE;UPDATE public.characters SET status='archived' WHERE id='f4300000-0000-4000-8000-000000000001';SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_event('finish','f4200000-0000-4000-8000-000000000001','f4800000-0000-4000-8000-000000000001','{"expected_revision":3}')->>'status'='ok','empty reward plan does not require a payable character');
RESET ROLE;SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM private.system_event_reward_grants WHERE event_id='f4800000-0000-4000-8000-000000000001'),'empty reward plan creates no fictitious grants');ROLLBACK;SELECT 'EMPTY_REWARD_PLAN_PASSED_ROLLED_BACK' verification;