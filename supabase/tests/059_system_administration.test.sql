BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(8);
CREATE FUNCTION pg_temp.require(p_value BOOLEAN,p_label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN IF p_value IS NOT TRUE THEN RAISE EXCEPTION 'System administration: %',p_label; END IF; END $$;
CREATE FUNCTION pg_temp.require_ok(p_result TEXT) RETURNS TEXT LANGUAGE plpgsql AS $$
BEGIN
 IF p_result LIKE 'not ok%' THEN RAISE EXCEPTION '%',p_result; END IF;
 RETURN p_result;
END $$;
CREATE FUNCTION pg_temp.actor(p_id INTEGER) RETURNS VOID LANGUAGE sql AS $$
 SELECT set_config('request.jwt.claim.sub','f2100000-0000-4000-8000-'||lpad(p_id::text,12,'0'),true);
$$;
CREATE FUNCTION pg_temp.admin(p_action TEXT,p_resource UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}') RETURNS JSONB LANGUAGE sql AS $$
 SELECT public.system_administration(p_action,'f2200000-0000-4000-8000-000000000001',p_resource,p_payload);
$$;
CREATE FUNCTION pg_temp.input(p_name TEXT,p_kind TEXT DEFAULT 'locality') RETURNS JSONB LANGUAGE sql AS $$
 SELECT jsonb_build_object('name',p_name,'description',NULL,'kind',p_kind,'featured',false,'sort_order',0,'is_visible',true,
 'image_path',NULL,'max_players',4,'roles','[{"role":"owner","view":true,"enter":true,"write":true},{"role":"mod","view":true,"enter":true,"write":true},{"role":"user","view":true,"enter":true,"write":true}]'::jsonb,'users','[]'::jsonb);
$$;
SELECT pg_temp.require(NOT has_function_privilege('anon','public.system_administration(text,uuid,uuid,jsonb)','EXECUTE'),'anonymous public RPC denied');
SELECT pg_temp.require(NOT has_function_privilege('anon','private.system_administration(text,uuid,uuid,jsonb)','EXECUTE'),'anonymous private RPC denied');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','private.system_administration_events','SELECT'),'global audit unavailable');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','private.lobby_room_settings','UPDATE'),'metadata direct write denied');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','public.game_system_memberships','UPDATE'),'membership direct write denied');
SELECT pg_temp.require((SELECT NOT public FROM storage.buckets WHERE id='system-locality-images'),'image bucket private');

-- Phase 2 fixture IDs use f2; these do not collide with Phase 1 or deployed data.
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('f2100000-0000-4000-8000-000000000001','f2-owner@test.invalid','{"display_name":"F2 Owner"}'),
 ('f2100000-0000-4000-8000-000000000002','f2-moderator@test.invalid','{"display_name":"F2 Mod"}'),
 ('f2100000-0000-4000-8000-000000000003','f2-player@test.invalid','{"display_name":"F2 Player"}'),
 ('f2100000-0000-4000-8000-000000000004','f2-admin@test.invalid','{"display_name":"F2 Global"}'),
 ('f2100000-0000-4000-8000-000000000005','f2-outsider@test.invalid','{"display_name":"F2 Outsider"}');
INSERT INTO private.platform_admins(user_id) VALUES('f2100000-0000-4000-8000-000000000004');
INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode,is_public) VALUES
 ('f2200000-0000-4000-8000-000000000001','f2-administration-a','F2 A','f2100000-0000-4000-8000-000000000001',ARRAY['text','voice'],true),
 ('f2200000-0000-4000-8000-000000000002','f2-administration-b','F2 B','f2100000-0000-4000-8000-000000000001',ARRAY['text'],true);
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
 ('f2100000-0000-4000-8000-000000000001','f2200000-0000-4000-8000-000000000001','owner'),
 ('f2100000-0000-4000-8000-000000000001','f2200000-0000-4000-8000-000000000002','owner'),
 ('f2100000-0000-4000-8000-000000000002','f2200000-0000-4000-8000-000000000001','mod'),
 ('f2100000-0000-4000-8000-000000000003','f2200000-0000-4000-8000-000000000001','user'),
 ('f2100000-0000-4000-8000-000000000003','f2200000-0000-4000-8000-000000000002','user'),
 ('f2100000-0000-4000-8000-000000000004','f2200000-0000-4000-8000-000000000001','user')
 ON CONFLICT(user_id,game_system_id) DO UPDATE SET role=excluded.role;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES
 ('f2300000-0000-4000-8000-000000000002','f2100000-0000-4000-8000-000000000002','f2200000-0000-4000-8000-000000000001','F2 Mod Character'),
 ('f2300000-0000-4000-8000-000000000003','f2100000-0000-4000-8000-000000000003','f2200000-0000-4000-8000-000000000001','F2 Searchable Hero'),
 ('f2300000-0000-4000-8000-000000000004','f2100000-0000-4000-8000-000000000004','f2200000-0000-4000-8000-000000000001','F2 Admin Hero'),
 ('f2300000-0000-4000-8000-000000000005','f2100000-0000-4000-8000-000000000003','f2200000-0000-4000-8000-000000000002','F2 Other World');
INSERT INTO public.items(id,game_system_id,slug,name) VALUES('f2500000-0000-4000-8000-000000000001','f2200000-0000-4000-8000-000000000001','f2-token','F2 Token');
INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES('f2300000-0000-4000-8000-000000000003','f2500000-0000-4000-8000-000000000001',7);
INSERT INTO public.products(id,game_system_id,item_id)
VALUES ('f2700000-0000-4000-8000-000000000001','f2200000-0000-4000-8000-000000000001','f2500000-0000-4000-8000-000000000001');
INSERT INTO public.store_products(id,game_system_id,product_id,price,is_available,stock_remaining)
VALUES ('f2600000-0000-4000-8000-000000000001','f2200000-0000-4000-8000-000000000001','f2700000-0000-4000-8000-000000000001',10,true,3);
UPDATE public.character_wallets SET balance=25 WHERE character_id='f2300000-0000-4000-8000-000000000003';
INSERT INTO public.game_system_events(game_system_id,title,starts_at,ends_at) VALUES
 ('f2200000-0000-4000-8000-000000000001','F2 Upcoming',now()+interval '1 day',now()+interval '2 days'),
 ('f2200000-0000-4000-8000-000000000002','F2 Other secret',now()+interval '1 day',now()+interval '2 days');
CREATE TEMP TABLE f2_rooms(label TEXT PRIMARY KEY,id UUID NOT NULL,payload JSONB NOT NULL);
GRANT ALL ON f2_rooms TO authenticated;
SELECT set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
SELECT pg_temp.actor(1);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(pg_temp.admin('overview')->'data'->'counts'->>'members'='4','overview real active member count');
SELECT pg_temp.require(pg_temp.admin('overview')->'data'->'counts'->>'characters'='3','overview real character count');
SELECT pg_temp.require(jsonb_array_length(pg_temp.admin('overview')->'data'->'upcoming_events')=1,'agenda scoped by system');
SELECT pg_temp.require(pg_temp.admin('overview')->'data'->'pending_configuration' ? 'locations','pending configuration real state');
SELECT pg_temp.require(pg_temp.admin('members',NULL,'{"query":"searchable"}')->'data'->>'total'='1','member search by character');
SELECT pg_temp.require(pg_temp.admin('members',NULL,'{"query":"F2 Player"}')->'data'->>'total'='1','member search by display name');
SELECT pg_temp.require(jsonb_array_length(pg_temp.admin('members',NULL,'{"page":2,"page_size":2}')->'data'->'members')=2,'member pagination');
SELECT pg_temp.require(pg_temp.admin('members',NULL,'{"role":"mod"}')->'data'->>'total'='1','member role filter');
SELECT pg_temp.require(pg_temp.admin('members',NULL,'{"page":0}')->>'status'='invalid_input','pagination rejects zero');
INSERT INTO f2_rooms SELECT 'text',(r->'data'->>'location_id')::uuid,pg_temp.input('F2 Text') FROM (SELECT pg_temp.admin('save_location',NULL,pg_temp.input('F2 Text')) r) s;
INSERT INTO f2_rooms SELECT 'voice',(r->'data'->>'location_id')::uuid,pg_temp.input('F2 Voice','voice') FROM (SELECT pg_temp.admin('save_location',NULL,pg_temp.input('F2 Voice','voice')) r) s;
INSERT INTO f2_rooms SELECT 'empty',(r->'data'->>'location_id')::uuid,pg_temp.input('F2 Empty','arena') FROM (SELECT pg_temp.admin('save_location',NULL,pg_temp.input('F2 Empty','arena')) r) s;
SELECT pg_temp.require((SELECT count(*) FROM f2_rooms)=3,'owner creates text voice and arena without character');
SELECT pg_temp.require(pg_temp.admin('locations',NULL,'{"kind":"voice"}')->'data'->>'total'='1','unified voice directory');
SELECT pg_temp.require(pg_temp.admin('locations',NULL,'{"query":"Empty"}')->'data'->>'total'='1','location name filter');
SELECT pg_temp.require(pg_temp.admin('locations',NULL,'{"availability":"available"}')->'data'->>'total'='3','availability filter');
SELECT pg_temp.require(jsonb_array_length(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='voice'))->'data'->'members')=4,'voice editor eligible members');
SELECT pg_temp.require(jsonb_array_length(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='text'))->'data'->'settings'->'roles')=3,'full roles persisted');
SELECT pg_temp.require(public.system_administration('location','f2200000-0000-4000-8000-000000000002',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='not_found','room scope cannot cross system');
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),(SELECT payload||'{"name":"Partial forbidden","roles":[{"role":"user","view":true,"enter":"invalid","write":true}]}' FROM f2_rooms WHERE label='text'))->>'status'='invalid_input','invalid nested rule rejected');
SELECT pg_temp.require(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='text'))->'data'->'location'->>'name'='F2 Text','invalid save leaves identity unchanged');
SELECT pg_temp.require(jsonb_array_length(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='text'))->'data'->'settings'->'roles')=3,'invalid save leaves access unchanged');
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),(SELECT payload||'{"name":"Partial duplicate","roles":[{"role":"owner","view":true,"enter":true,"write":true},{"role":"owner","view":true,"enter":true,"write":true}]}' FROM f2_rooms WHERE label='text'))->>'status'='invalid_input','duplicate rules atomic rejection');
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),(SELECT payload||jsonb_build_object('users',jsonb_build_array(jsonb_build_object('user_id','f2100000-0000-4000-8000-000000000005','view',true,'enter',true,'write',true))) FROM f2_rooms WHERE label='text'))->>'status'='invalid_input','outsider override rejected');
SELECT pg_temp.require(pg_temp.admin('reorder_locations',NULL,jsonb_build_object('ids',jsonb_build_array((SELECT id FROM f2_rooms WHERE label='text'))))->>'status'='invalid_input','partial order rejected');
SELECT pg_temp.require(pg_temp.admin('reorder_locations',NULL,jsonb_build_object('ids',(SELECT jsonb_agg(id ORDER BY label DESC) FROM f2_rooms)))->>'status'='ok','complete order accepted');
SELECT pg_temp.require(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='voice'))->'data'->'location'->>'sort_order'='0','reorder persisted first item');
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000001','{"status":"suspended"}')->>'status'='forbidden','owner status protected');
SELECT pg_temp.require(pg_temp.admin('set_member_role','f2100000-0000-4000-8000-000000000001','{"role":"mod"}')->>'status'='forbidden','owner role protected');
SELECT pg_temp.require(pg_temp.admin('set_member_role','f2100000-0000-4000-8000-000000000003','{"role":"mod"}')->>'status'='ok','owner can promote');
SELECT pg_temp.require(pg_temp.admin('set_member_role','f2100000-0000-4000-8000-000000000003','{"role":"user"}')->>'status'='ok','owner can demote');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='voice'))->>'status'='ok','mod reads voice editor');
SELECT pg_temp.require(pg_temp.admin('save_location',NULL,pg_temp.input('F2 Mod denied'))->>'status'='forbidden','mod cannot create');
SELECT pg_temp.require(public.voice_lobby('create','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000002',NULL,'{"name":"Bypass","max_players":4}')->>'status'='forbidden','legacy voice create cannot bypass mod restriction');
SELECT pg_temp.require(pg_temp.admin('archive_location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='forbidden','mod cannot archive');
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000003','{"status":"suspended"}')->>'status'='forbidden','mod cannot sanction');
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='voice'),(SELECT payload||'{"name":"Mod renamed"}' FROM f2_rooms WHERE label='voice'))->>'status'='forbidden','mod cannot rename');
SAVEPOINT delegation;
SELECT pg_temp.require(pg_temp.admin('save_moderation',NULL,'{"permissions":["archive"],"revision":0}')->>'status'='forbidden','mod cannot grant permissions');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('save_moderation',NULL,'{"permissions":["delete"],"revision":0}')->>'status'='invalid_input','no destructive grant');
SELECT pg_temp.require(pg_temp.admin('save_moderation',NULL,'{"permissions":["edit","order","archive","remove"],"revision":0}')->>'status'='ok','owner grants shared permissions');
SELECT pg_temp.require(pg_temp.admin('save_moderation',NULL,'{"permissions":[],"revision":0}')->>'status'='conflict','stale revision rejected');
SELECT pg_temp.require(public.system_administration('members','f2200000-0000-4000-8000-000000000002')->'data'->'moderation'->'permissions'='[]'::jsonb,'no cross-system grants');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(pg_temp.admin('locations')->'data'->'moderation'->'permissions' ? 'edit','mod sees effective permissions');
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='voice'),(SELECT payload||'{"name":"Mod renamed"}' FROM f2_rooms WHERE label='voice'))->>'status'='ok','mod edits name');
SELECT pg_temp.require(pg_temp.admin('archive_location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='ok','delegated archive');
SELECT pg_temp.require(pg_temp.admin('restore_location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='ok','delegated restore');
SELECT pg_temp.require(pg_temp.admin('delete_location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='forbidden','no hard deletion');
SELECT pg_temp.require(pg_temp.admin('remove_participant',(SELECT id FROM f2_rooms WHERE label='text'),'{"user_id":"f2100000-0000-4000-8000-000000000001"}')->>'status'='forbidden','mod cannot remove owner');
SELECT pg_temp.require(pg_temp.admin('remove_participant',(SELECT id FROM f2_rooms WHERE label='voice'),'{"user_id":"f2100000-0000-4000-8000-000000000003"}')->>'status'='ok','delegated removal');
SELECT pg_temp.require(pg_temp.admin('reorder_locations',NULL,jsonb_build_object('ids',(SELECT jsonb_agg(id ORDER BY label DESC) FROM f2_rooms)))->>'status'='ok','delegated order');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('set_member_role','f2100000-0000-4000-8000-000000000003','{"role":"mod"}')->>'status'='ok','promote second moderator');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(pg_temp.admin('locations')->'data'->'moderation'->'permissions' ? 'archive','new moderator inherits this system policy');
SELECT pg_temp.require(pg_temp.admin('remove_participant',(SELECT id FROM f2_rooms WHERE label='text'),'{"user_id":"f2100000-0000-4000-8000-000000000002"}')->>'status'='forbidden','mod cannot remove another mod');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('save_moderation',NULL,'{"permissions":[],"revision":1}')->>'status'='ok','owner revokes');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(pg_temp.admin('archive_location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='forbidden','revocation effective immediately');
ROLLBACK TO delegation;
-- Voice currently has order 0, matching the input; mod changes access only.
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='voice'),(SELECT payload||'{"max_players":5}' FROM f2_rooms WHERE label='voice'))->>'status'='ok','mod can atomically configure access');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(pg_temp.admin('overview')->>'status'='forbidden','player cannot access administration');
SELECT pg_temp.require(private.system_administration('locations','f2200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','private RPC enforces same authorization');
SELECT pg_temp.require(public.room_operation('join',(SELECT id FROM f2_rooms WHERE label='text'),'f2300000-0000-4000-8000-000000000003')->>'status'='ok','active player joins text');
SELECT pg_temp.require(public.room_operation('send',(SELECT id FROM f2_rooms WHERE label='text'),'f2300000-0000-4000-8000-000000000003','{"content":"F2 History preserved"}')->>'status'='ok','active player writes message');
SELECT pg_temp.require(public.voice_lobby('join','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000003',(SELECT id FROM f2_rooms WHERE label='voice'))->>'status'='ok','active player joins voice');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('delete_location',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='conflict','cannot delete message or participant history');
SELECT pg_temp.require(pg_temp.admin('remove_participant',(SELECT id FROM f2_rooms WHERE label='voice'),'{"user_id":"f2100000-0000-4000-8000-000000000003"}')->>'status'='ok','remove voice participant');
SELECT pg_temp.require(jsonb_array_length(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='voice'))->'data'->'participants')=0,'participant removed from directory');
SELECT pg_temp.require(pg_temp.admin('remove_participant',(SELECT id FROM f2_rooms WHERE label='text'),'{"user_id":"f2100000-0000-4000-8000-000000000001"}')->>'status'='forbidden','cannot remove owner participant');
SELECT pg_temp.require(pg_temp.admin('archive_location',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='ok','owner archives history');
SELECT pg_temp.require(pg_temp.admin('locations',NULL,'{"location_status":"archived"}')->'data'->>'total'='1','archive filter');
SELECT pg_temp.require(pg_temp.admin('restore_location',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='ok','owner restores history');
SELECT pg_temp.require(pg_temp.admin('delete_location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='ok','empty room deletable');
SELECT pg_temp.require(pg_temp.admin('location',(SELECT id FROM f2_rooms WHERE label='empty'))->>'status'='not_found','deleted room absent');
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000003','{"status":"suspended"}')->>'status'='ok','owner suspends');
SELECT pg_temp.require(pg_temp.admin('members',NULL,'{"member_status":"suspended"}')->'data'->>'total'='1','sanction status filter');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(NOT private.can_access_game_system('f2200000-0000-4000-8000-000000000001'),'public system sanction overrides public access');
SELECT pg_temp.require(private.can_access_game_system('f2200000-0000-4000-8000-000000000002'),'other system unaffected');
SELECT pg_temp.require(public.join_game_system_with_password('f2200000-0000-4000-8000-000000000001','')->>'status'='forbidden','password join cannot reactivate sanction');
SELECT pg_temp.require(public.system_lobby('send','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000003',NULL,'{"content":"Forbidden"}')->>'status'='forbidden','text lobby RPC sanction enforced');
SELECT pg_temp.require(public.voice_lobby('lobby','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000003')->>'status'='forbidden','voice RPC sanction enforced');
SELECT pg_temp.require(public.room_operation('send',(SELECT id FROM f2_rooms WHERE label='text'),'f2300000-0000-4000-8000-000000000003','{"content":"Forbidden"}')->>'status'<>'ok','room RPC sanction enforced');
SELECT pg_temp.require(public.claim_daily_login_reward('f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000003')->>'status'='forbidden','reward RPC sanction enforced');
SELECT pg_temp.require_ok(is(public.purchase_store_product(
 'f2300000-0000-4000-8000-000000000003','f2600000-0000-4000-8000-000000000002',1
)->>'status','system_unavailable','sanction takes precedence over a missing offer in the legacy purchase RPC'));
SELECT pg_temp.require_ok(is(public.purchase_store_product(
 'f2300000-0000-4000-8000-000000000003','f2600000-0000-4000-8000-000000000001',1,
 'f2800000-0000-4000-8000-000000000001',10
)->>'status','system_unavailable','sanction blocks a funded purchase of an available offer'));
SELECT pg_temp.require(public.get_trade_inventory('f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000003')->>'status'='forbidden','trade inventory RPC sanction enforced');
SELECT pg_temp.require(public.create_trade_offer('f2300000-0000-4000-8000-000000000003','f2300000-0000-4000-8000-000000000002','[]','[]')->>'status'='forbidden','trade creation RPC sanction enforced');
SELECT pg_temp.require((SELECT count(*) FROM public.characters WHERE game_system_id='f2200000-0000-4000-8000-000000000001')=0,'REST characters hidden by restrictive policy');
SELECT pg_temp.require((SELECT count(*) FROM public.messages WHERE chat_id=(SELECT id FROM f2_rooms WHERE label='text'))=0,'REST messages hidden by restrictive policy');
SELECT pg_temp.require((SELECT count(*) FROM public.character_inventory WHERE character_id='f2300000-0000-4000-8000-000000000003')=0,'REST inventory hidden by restrictive policy');
DO $$ BEGIN
 BEGIN
  INSERT INTO public.characters(user_id,game_system_id,character_name) VALUES('f2100000-0000-4000-8000-000000000003','f2200000-0000-4000-8000-000000000001','F2 Re-entry');
  RAISE EXCEPTION 'Sanction bypass: direct new character accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000003','{"status":"removed"}')->>'status'='ok','owner removes without deleting data');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(public.join_game_system_with_password('f2200000-0000-4000-8000-000000000001','')->>'status'='forbidden','removed member cannot rejoin');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000003','{"status":"active"}')->>'status'='ok','owner reactivates');
SELECT pg_temp.actor(3);
SELECT pg_temp.require((SELECT count(*) FROM public.characters WHERE id='f2300000-0000-4000-8000-000000000003')=1,'reactivation preserves character');
SELECT pg_temp.require_ok(is(public.purchase_store_product(
 'f2300000-0000-4000-8000-000000000003','f2600000-0000-4000-8000-000000000002',1
)->>'status','offer_unavailable','active member reaches the offer check for the same missing offer'));
SELECT pg_temp.require((SELECT quantity FROM public.character_inventory WHERE character_id='f2300000-0000-4000-8000-000000000003')=7,'reactivation preserves inventory');
SELECT pg_temp.require((SELECT count(*) FROM public.messages WHERE chat_id=(SELECT id FROM f2_rooms WHERE label='text'))=1,'reactivation preserves messages');
SELECT pg_temp.actor(4);
SELECT pg_temp.require(pg_temp.admin('overview')->>'status'='ok','global Admin reads overview');
SELECT pg_temp.require(pg_temp.admin('members')->>'status'='ok','global Admin reads members');
SELECT pg_temp.require(pg_temp.admin('locations')->>'status'='forbidden','global Admin has no locality powers');
SELECT pg_temp.require(pg_temp.admin('save_location',NULL,pg_temp.input('Admin denied'))->>'status'='forbidden','global Admin cannot create locality');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000004','{"status":"suspended"}')->>'status'='ok','system can sanction admin participation');
SELECT pg_temp.actor(4);
SELECT pg_temp.require(pg_temp.admin('overview')->>'status'='ok','sanction preserves global Admin rights');
SELECT pg_temp.require(public.system_lobby('lobby','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000004')->>'status'='forbidden','sanctioned Admin cannot participate');
SELECT pg_temp.actor(5);
SELECT pg_temp.require(pg_temp.admin('members')->>'status'='forbidden','outsider directory denied');
SELECT pg_temp.require(pg_temp.admin('image',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='forbidden','outsider image reference denied');
SELECT pg_temp.actor(1);
-- The audit trigger consolidates updates to the same membership within this transaction.
SELECT pg_temp.require(
 (pg_temp.admin('activity','f2100000-0000-4000-8000-000000000003')->'data'->'activities')
 @> '[{"action":"member_update","resource_id":"f2100000-0000-4000-8000-000000000003"}]'::jsonb,
 'member history retains the consolidated update for the requested member'
);
SELECT pg_temp.require(pg_temp.admin('activity','f2100000-0000-4000-8000-000000000005')->>'status'='not_found','history cannot target outsider');
SELECT pg_temp.require(NOT (pg_temp.admin('activity')::text ~* 'password|token|access_password_hash'),'audit exposes no secrets');
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),(SELECT payload||'{"sort_order":1,"is_visible":false}' FROM f2_rooms WHERE label='text'))->>'status'='ok','owner can hide locality');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(public.room_operation('messages',(SELECT id FROM f2_rooms WHERE label='text'),'f2300000-0000-4000-8000-000000000003')->>'status'='not_found','hidden locality not readable');
SELECT pg_temp.require(pg_temp.admin('image',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='forbidden','hidden image reference denied');
SELECT pg_temp.require((SELECT count(*) FROM public.chats WHERE id=(SELECT id FROM f2_rooms WHERE label='text'))=0,'hidden locality not leaked by REST');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('image',(SELECT id FROM f2_rooms WHERE label='text'))->>'status'='ok','owner can read hidden image');
SELECT pg_temp.require(private.locality_image_access('f2200000-0000-4000-8000-000000000001/'||(SELECT id::text FROM f2_rooms WHERE label='text')||'/f2700000-0000-4000-8000-000000000001.png',true),'owner image upload authorized');
SELECT pg_temp.require(NOT private.locality_image_access('f2200000-0000-4000-8000-000000000002/'||(SELECT id::text FROM f2_rooms WHERE label='text')||'/f2700000-0000-4000-8000-000000000001.png',true),'image scope mismatch denied');
SELECT pg_temp.require(NOT private.locality_image_access('../escape.png',true),'image traversal denied');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(NOT private.locality_image_access('f2200000-0000-4000-8000-000000000001/'||(SELECT id::text FROM f2_rooms WHERE label='text')||'/f2700000-0000-4000-8000-000000000001.png',true),'mod image upload denied');
SELECT pg_temp.actor(1);
-- Exercise actual Storage REST policies, not only their helper predicates.
INSERT INTO storage.objects(bucket_id,name) SELECT 'system-locality-images',
 'f2200000-0000-4000-8000-000000000001/'||id::text||'/f2700000-0000-4000-8000-000000000001.png' FROM f2_rooms WHERE label='text';
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),
 (SELECT payload||jsonb_build_object('sort_order',1,'image_path','f2200000-0000-4000-8000-000000000001/'||id::text||'/f2700000-0000-4000-8000-000000000001.png') FROM f2_rooms WHERE label='text'))->>'status'='ok','owner publishes private image reference');
SELECT pg_temp.actor(3);
SELECT pg_temp.require((SELECT count(*) FROM storage.objects WHERE bucket_id='system-locality-images' AND name LIKE 'f2200000-0000-4000-8000-000000000001/%')=1,'authorized player reads private image');
SELECT pg_temp.require(pg_temp.admin('image',(SELECT id FROM f2_rooms WHERE label='text'))->'data'->>'image_path' IS NOT NULL,'authorized player receives image reference');
DO $$ BEGIN
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) SELECT 'system-locality-images',
   'f2200000-0000-4000-8000-000000000001/'||id::text||'/f2700000-0000-4000-8000-000000000002.png' FROM f2_rooms WHERE label='text';
  RAISE EXCEPTION 'Image bypass: player upload accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),
 (SELECT payload||jsonb_build_object('sort_order',1,'is_visible',false,'image_path','f2200000-0000-4000-8000-000000000001/'||id::text||'/f2700000-0000-4000-8000-000000000001.png') FROM f2_rooms WHERE label='text'))->>'status'='ok','owner hides published image');
SELECT pg_temp.actor(3);
SELECT pg_temp.require((SELECT count(*) FROM storage.objects WHERE bucket_id='system-locality-images' AND name LIKE 'f2200000-0000-4000-8000-000000000001/%')=0,'hidden room denies Storage object reads');
SELECT pg_temp.actor(1);
INSERT INTO f2_rooms SELECT 'invited',(r->'data'->>'location_id')::uuid,pg_temp.input('F2 Invitation history')
 FROM (SELECT pg_temp.admin('save_location',NULL,pg_temp.input('F2 Invitation history')) r) s;
SELECT pg_temp.require(pg_temp.admin('reorder_locations',NULL,jsonb_build_object('ids',jsonb_build_array(
 (SELECT id FROM f2_rooms WHERE label='text'),(SELECT id FROM f2_rooms WHERE label='text'),(SELECT id FROM f2_rooms WHERE label='voice'))))->>'status'='invalid_input','duplicate full order rejected');
RESET ROLE;
INSERT INTO public.rpg_invitations(inviter_user_id,invitee_user_id,game_system_id,chat_id,status)
 SELECT 'f2100000-0000-4000-8000-000000000001','f2100000-0000-4000-8000-000000000003',
 'f2200000-0000-4000-8000-000000000001',id,'declined' FROM f2_rooms WHERE label='invited';
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(pg_temp.admin('delete_location',(SELECT id FROM f2_rooms WHERE label='invited'))->>'status'='conflict','even declined invitation history prevents destructive delete');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(pg_temp.admin('overview')->>'status'='forbidden','Mod cannot read overview');
SELECT pg_temp.require(pg_temp.admin('members')->>'status'='forbidden','Mod cannot enumerate directory');
SELECT pg_temp.require(pg_temp.admin('activity')->>'status'='forbidden','Mod cannot read administrative history');
SELECT pg_temp.require(pg_temp.admin('remove_participant',(SELECT id FROM f2_rooms WHERE label='text'),'{"user_id":"f2100000-0000-4000-8000-000000000003"}') ->>'status'='forbidden','Mod cannot remove participants');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('save_location',(SELECT id FROM f2_rooms WHERE label='text'),(SELECT payload||'{"max_players":31}' FROM f2_rooms WHERE label='text'))->>'status'='ok','existing capacity above thirty remains valid');
SELECT pg_temp.require(pg_temp.admin('set_member_role','f2100000-0000-4000-8000-000000000003','{"role":"mod","status":"user"}')->>'status'='invalid_input','ambiguous role audit payload rejected');
SELECT pg_temp.require(pg_temp.admin('archive_location',(SELECT id FROM f2_rooms WHERE label='voice'))->>'status'='ok','Owner archives voice');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(public.voice_lobby('configure','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000002',(SELECT id FROM f2_rooms WHERE label='voice'),'{"phase":"playing"}')->>'status'='forbidden','Mod cannot reopen archived voice');
SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.voice_lobby('lobby','f2200000-0000-4000-8000-000000000001','f2300000-0000-4000-8000-000000000002')->'tables') t WHERE t->'chat'->>'id'=(SELECT id::text FROM f2_rooms WHERE label='voice')),'archived voice absent from lobby');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('restore_location',(SELECT id FROM f2_rooms WHERE label='voice'))->>'status'='ok','Owner restores voice');
SELECT pg_temp.require(private.locality_image_cleanup('f2200000-0000-4000-8000-000000000001/'||(SELECT id::text FROM f2_rooms WHERE label='empty')||'/f2700000-0000-4000-8000-000000000001.png'),'Owner can clean image after room deletion');
SELECT pg_temp.require(public.set_system_moderator('f2200000-0000-4000-8000-000000000001','f2100000-0000-4000-8000-000000000003',true)->>'status'='updated','legacy role path remains available');
SELECT pg_temp.require(pg_temp.admin('activity','f2100000-0000-4000-8000-000000000003')::text LIKE '%set_member_role:mod%','legacy role path creates audit');
SELECT pg_temp.require(pg_temp.admin('set_member_role','f2100000-0000-4000-8000-000000000003','{"role":"user"}')->>'status'='ok','new role path returns User');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(EXISTS(SELECT 1 FROM public.notifications WHERE type='system_role_changed' AND game_system_id='f2200000-0000-4000-8000-000000000001'),'new role path preserves notification');
RESET ROLE;
INSERT INTO public.rpg_invitations(inviter_user_id,invitee_user_id,game_system_id,chat_id,status)
VALUES('f2100000-0000-4000-8000-000000000001','f2100000-0000-4000-8000-000000000003','f2200000-0000-4000-8000-000000000001',(SELECT id FROM f2_rooms WHERE label='text'),'pending_recipient');
INSERT INTO public.trade_offers(game_system_id,sender_user_id,recipient_user_id,sender_character_id,recipient_character_id,created_at,expires_at)
VALUES('f2200000-0000-4000-8000-000000000001','f2100000-0000-4000-8000-000000000003','f2100000-0000-4000-8000-000000000002','f2300000-0000-4000-8000-000000000003','f2300000-0000-4000-8000-000000000002',now()-interval '2 days',now()-interval '1 day');
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000003','{"status":"suspended"}')->>'status'='ok','suspend for presence regression');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(public.get_trade_offers('incoming',20,0)->>'status'='ok','sanctioned counterparty cannot abort offer inbox expiry');
SELECT pg_temp.require(jsonb_array_length(public.get_trade_offers('incoming',20,0)->'offers')=0,'sanctioned counterparty offers hidden without mutation');
SELECT pg_temp.actor(3);
DO $$ BEGIN
 BEGIN
  PERFORM public.heartbeat_game_system_lobby_presence('f2200000-0000-4000-8000-000000000001');
  RAISE EXCEPTION 'Sanction bypass: heartbeat accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT pg_temp.require(NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.list_my_social_invitations()->'recipient_invitations') i WHERE i->>'game_system_id'='f2200000-0000-4000-8000-000000000001'),'sanctioned invitation details hidden');
SELECT pg_temp.actor(1);
SELECT pg_temp.require(pg_temp.admin('set_member_status','f2100000-0000-4000-8000-000000000003','{"status":"active"}')->>'status'='ok','restore after presence regression');
RESET ROLE;
-- Trusted inspection proves history and accounts were preserved, not merely hidden.
SELECT pg_temp.require_ok(is((SELECT balance FROM public.character_wallets WHERE character_id='f2300000-0000-4000-8000-000000000003'),25::numeric,'blocked purchase preserves wallet balance'));
SELECT pg_temp.require_ok(is((SELECT stock_remaining FROM public.store_products WHERE id='f2600000-0000-4000-8000-000000000001'),3,'blocked purchase preserves finite stock'));
SELECT pg_temp.require_ok(ok(NOT EXISTS(SELECT 1 FROM public.purchases WHERE character_id='f2300000-0000-4000-8000-000000000003'),'blocked purchase leaves no purchase record'));
SELECT pg_temp.require_ok(ok(NOT EXISTS(SELECT 1 FROM public.character_currency_ledger WHERE character_id='f2300000-0000-4000-8000-000000000003' AND source_type='purchase'),'blocked purchase leaves no currency debit'));
SELECT pg_temp.require_ok(ok(NOT EXISTS(SELECT 1 FROM private.store_purchase_requests WHERE actor_user_id='f2100000-0000-4000-8000-000000000003' AND request_key='f2800000-0000-4000-8000-000000000001'),'blocked purchase leaves no idempotency record'));
SELECT pg_temp.require((SELECT is_active FROM public.users WHERE id='f2100000-0000-4000-8000-000000000003'),'global account remains active');
SELECT pg_temp.require((SELECT count(*) FROM public.voice_table_tokens WHERE chat_id=(SELECT id FROM f2_rooms WHERE label='voice'))=0,'participant removal clears voice tokens');
SELECT pg_temp.require((SELECT count(*) FROM public.messages WHERE chat_id=(SELECT id FROM f2_rooms WHERE label='text'))=1,'legacy message retained');
SELECT pg_temp.require((SELECT count(*) FROM public.characters WHERE id='f2300000-0000-4000-8000-000000000003')=1,'legacy character retained');
SELECT pg_temp.require((SELECT quantity FROM public.character_inventory WHERE character_id='f2300000-0000-4000-8000-000000000003')=7,'legacy inventory retained');
SELECT * FROM finish();
ROLLBACK;
SELECT 'System administration assertions passed; fixtures rolled back' AS verification;

