BEGIN;
CREATE FUNCTION pg_temp.require(p_value BOOLEAN, p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN IF p_value IS NOT TRUE THEN RAISE EXCEPTION 'Administrative localities: %', p_label; END IF; END; $$;
SELECT pg_temp.require(NOT has_function_privilege('anon','public.manage_system_localities(text,uuid,uuid,jsonb)','EXECUTE'),'anonymous RPC denied');
SELECT pg_temp.require(NOT has_function_privilege('anon','private.manage_system_localities(text,uuid,uuid,jsonb)','EXECUTE'),'anonymous private RPC denied');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','private.lobby_room_settings','UPDATE'),'direct metadata writes denied');
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('de100000-0000-4000-8000-000000000001','admin-localities-owner@test.invalid','{}'),
 ('de100000-0000-4000-8000-000000000002','admin-localities-mod@test.invalid','{}'),
 ('de100000-0000-4000-8000-000000000003','admin-localities-player@test.invalid','{}'),
 ('de100000-0000-4000-8000-000000000004','admin-localities-global@test.invalid','{}');
INSERT INTO private.platform_admins(user_id) VALUES ('de100000-0000-4000-8000-000000000004');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
 ('de200000-0000-4000-8000-000000000001','admin-localities-a','A','de100000-0000-4000-8000-000000000001',ARRAY['text']),
 ('de200000-0000-4000-8000-000000000002','admin-localities-b','B','de100000-0000-4000-8000-000000000001',ARRAY['text']),
 ('de200000-0000-4000-8000-000000000003','admin-localities-voice','Voice','de100000-0000-4000-8000-000000000001',ARRAY['voice']);
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
 ('de100000-0000-4000-8000-000000000001','de200000-0000-4000-8000-000000000001','owner'),
 ('de100000-0000-4000-8000-000000000001','de200000-0000-4000-8000-000000000002','owner'),
 ('de100000-0000-4000-8000-000000000001','de200000-0000-4000-8000-000000000003','owner'),
 ('de100000-0000-4000-8000-000000000002','de200000-0000-4000-8000-000000000001','mod'),
 ('de100000-0000-4000-8000-000000000003','de200000-0000-4000-8000-000000000001','user')
 ON CONFLICT(user_id,game_system_id) DO UPDATE SET role=excluded.role;
CREATE TEMP TABLE locality_test_room(id UUID);
GRANT ALL ON locality_test_room TO authenticated;
SELECT set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
SELECT set_config('request.jwt.claim.sub','de100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000001')->>'status'='ok','owner lists without character');
SELECT pg_temp.require(private.manage_system_localities('list','de200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='ok','private entry retains same owner checks');
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000003')->>'status'='forbidden','text administration cannot operate voice-only systems');
INSERT INTO locality_test_room SELECT (public.manage_system_localities('create','de200000-0000-4000-8000-000000000001',NULL,
 '{"name":"Bosque","description":"","kind":"locality","featured":true,"max_players":null,"open_to_members":false}')->'room'->'chat'->>'id')::uuid;
SELECT pg_temp.require((SELECT id IS NOT NULL FROM locality_test_room),'owner creates without character');
SELECT pg_temp.require(public.manage_system_localities('configure','de200000-0000-4000-8000-000000000001',(SELECT id FROM locality_test_room),'{"kind":"arena","featured":false}')->'room'->>'kind'='arena','owner organizes without character');
SELECT pg_temp.require(public.manage_system_localities('configure','de200000-0000-4000-8000-000000000002',(SELECT id FROM locality_test_room),'{"kind":"arena","featured":false}')->>'status'='not_found','cross-system ID denied');
SELECT pg_temp.require(public.system_lobby('lobby','de200000-0000-4000-8000-000000000001',NULL)->>'status'='invalid_character','participation still requires character');
SELECT pg_temp.require(public.manage_system_localities('send','de200000-0000-4000-8000-000000000001')->>'status'='invalid_input','admin endpoint cannot send messages');
SELECT set_config('request.jwt.claim.sub','de100000-0000-4000-8000-000000000002',true);
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000001')->>'status'='forbidden','moderator cannot organize');
SELECT pg_temp.require(public.manage_system_localities('create','de200000-0000-4000-8000-000000000001',NULL,'{"name":"Denied","description":"","kind":"locality","featured":false,"open_to_members":false}')->>'status'='forbidden','moderator cannot create');
SELECT pg_temp.require(public.manage_system_localities('configure','de200000-0000-4000-8000-000000000001',(SELECT id FROM locality_test_room),'{"kind":"arena","featured":false}')->>'status'='forbidden','moderator cannot configure metadata');
SELECT set_config('request.jwt.claim.sub','de100000-0000-4000-8000-000000000003',true);
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000001')->>'status'='forbidden','player cannot organize');
SELECT pg_temp.require(private.manage_system_localities('configure','de200000-0000-4000-8000-000000000001',(SELECT id FROM locality_test_room),'{"kind":"arena","featured":false}')->>'status'='forbidden','private RPC cannot bypass player authorization');
SELECT set_config('request.jwt.claim.sub','de100000-0000-4000-8000-000000000004',true);
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000001')->>'status'='forbidden','global admin is not automatically an owner');
RESET ROLE;
UPDATE public.game_systems SET is_active=false WHERE id='de200000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','de100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000001')->>'status'='forbidden','inactive system denied');
RESET ROLE;
UPDATE public.game_systems SET is_active=true WHERE id='de200000-0000-4000-8000-000000000001';
UPDATE public.users SET is_active=false WHERE id='de100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.manage_system_localities('list','de200000-0000-4000-8000-000000000001')->>'status'='forbidden','inactive owner denied');
RESET ROLE;
ROLLBACK;
SELECT 'Administrative localities assertions passed; fixtures rolled back' AS verification;
