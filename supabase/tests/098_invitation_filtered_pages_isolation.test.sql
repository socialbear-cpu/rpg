BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Phase 4: %',label;END IF;END $$;

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f4100000-0000-4000-8000-000000000001','p4-agenda-owner@test.invalid','{}'),('f4100000-0000-4000-8000-000000000002','p4-agenda-player@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000001','p4-agenda','P4 Agenda','f4100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000001','f4200000-0000-4000-8000-000000000001','owner'),('f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','user') ON CONFLICT DO NOTHING;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('f4300000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000002','f4200000-0000-4000-8000-000000000001','P3 Buyer');

SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;





RESET ROLE;SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO auth.users(id,email,raw_user_meta_data) SELECT ('f4100000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'page-'||n||'@test.invalid','{}' FROM generate_series(3,7)n;
UPDATE public.user_profiles SET display_name=CASE WHEN user_id::text LIKE '%000007' THEN 'Other owner' WHEN user_id::text LIKE '%000006' THEN 'Unrelated' ELSE 'Match recipient' END WHERE user_id IN(SELECT ('f4100000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(3,7)n);
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('f4200000-0000-4000-8000-000000000002','p5-other','Other','f4100000-0000-4000-8000-000000000007');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('f4100000-0000-4000-8000-000000000007','f4200000-0000-4000-8000-000000000002','owner') ON CONFLICT DO NOTHING;
INSERT INTO public.rpg_invitations(id,game_system_id,inviter_user_id,invitee_user_id,status,created_at) SELECT
('f4900000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'f4200000-0000-4000-8000-000000000001','f4100000-0000-4000-8000-000000000001',('f4100000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,CASE WHEN n=5 THEN 'declined' ELSE 'pending_recipient' END,now()+n*interval '1 minute' FROM generate_series(3,6)n;
INSERT INTO public.rpg_invitations(id,game_system_id,inviter_user_id,invitee_user_id,status) VALUES('f4900000-0000-4000-8000-000000000007','f4200000-0000-4000-8000-000000000002','f4100000-0000-4000-8000-000000000007','f4100000-0000-4000-8000-000000000003','pending_recipient');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000001',true);SET LOCAL ROLE authenticated;
CREATE TEMP TABLE pages AS SELECT n,public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,jsonb_build_object('search',' MATCH ','status','pending_recipient','page',n,'page_size',1)) result FROM generate_series(1,3)n;
SELECT pg_temp.require((SELECT bool_and(result#>>'{data,total}'='2') FROM pages),'filtered total unchanged on every page');
SELECT pg_temp.require((SELECT result#>>'{data,invitations,0,id}'='f4900000-0000-4000-8000-000000000004' FROM pages WHERE n=1),'filter precedes limit and sorts newest matching invite');
SELECT pg_temp.require((SELECT result#>>'{data,invitations,0,id}'='f4900000-0000-4000-8000-000000000003' FROM pages WHERE n=2),'second page has distinct matching invite');
SELECT pg_temp.require((SELECT jsonb_array_length(result#>'{data,invitations}')=0 FROM pages WHERE n=3),'past final page empty with total');
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":"Match","user_id":"f4100000-0000-4000-8000-000000000005","status":"declined"}')#>>'{data,total}'='1','user status search filters intersect');
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000002',NULL,'{"search":"Match"}')->>'status'='forbidden','owner of first cannot list second');
SELECT pg_temp.require(public.manage_system_settings('access_read','f4200000-0000-4000-8000-000000000002',NULL,'{}')->>'status'='forbidden','owner of first cannot read second settings');
SELECT pg_temp.require(public.manage_system_settings('revoke_invite','f4200000-0000-4000-8000-000000000001','f4900000-0000-4000-8000-000000000007','{"expected_revision":1}')->>'status'='not_found','foreign invite cannot be revoked through authorized system');
SELECT set_config('request.jwt.claim.sub','f4100000-0000-4000-8000-000000000007',true);
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000002',NULL,'{"search":"Match"}')#>>'{data,total}'='1','second owner sees only own system matching invite');
SELECT pg_temp.require(public.manage_system_settings('access_read','f4200000-0000-4000-8000-000000000001',NULL,'{}')->>'status'='forbidden','second owner cannot read first settings');
SELECT pg_temp.require(public.manage_system_settings('invites','f4200000-0000-4000-8000-000000000001',NULL,'{"search":"Match"}')->>'status'='forbidden','second owner cannot search first invites');
RESET ROLE;
SELECT pg_temp.require((SELECT status='pending_recipient' FROM public.rpg_invitations WHERE id='f4900000-0000-4000-8000-000000000007'),'denied mutation preserves foreign invite');
ROLLBACK;

