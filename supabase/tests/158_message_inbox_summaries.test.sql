BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(4);
-- Authorized RPG fixtures exercise AAL2; dedicated security tests cover AAL1.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);

INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('ab100000-0000-4000-8000-000000000001','room-owner@test.invalid','{}'),
 ('ab100000-0000-4000-8000-000000000002','room-mod@test.invalid','{}'),
 ('ab100000-0000-4000-8000-000000000003','room-player@test.invalid','{}'),
 ('ab100000-0000-4000-8000-000000000004','room-other@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES
 ('ab200000-0000-4000-8000-000000000001','permission-test','Permission test','ab100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
 ('ab100000-0000-4000-8000-000000000001','ab200000-0000-4000-8000-000000000001','owner'),
 ('ab100000-0000-4000-8000-000000000002','ab200000-0000-4000-8000-000000000001','mod'),
 ('ab100000-0000-4000-8000-000000000003','ab200000-0000-4000-8000-000000000001','user')
 ON CONFLICT(user_id,game_system_id) DO UPDATE SET role=excluded.role;
INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES
 ('ab300000-0000-4000-8000-000000000001','ab100000-0000-4000-8000-000000000003','ab200000-0000-4000-8000-000000000001','One','active'),
 ('ab300000-0000-4000-8000-000000000002','ab100000-0000-4000-8000-000000000003','ab200000-0000-4000-8000-000000000001','Two','active'),
 ('ab300000-0000-4000-8000-000000000003','ab100000-0000-4000-8000-000000000002','ab200000-0000-4000-8000-000000000001','Moderator','active');
INSERT INTO public.social_groups(name,owner_user_id)
 SELECT 'Grupo '||i,'ab100000-0000-4000-8000-000000000003' FROM generate_series(1,100) i;
INSERT INTO public.social_group_members(group_id,user_id)
 SELECT id,owner_user_id FROM public.social_groups WHERE owner_user_id='ab100000-0000-4000-8000-000000000003';
INSERT INTO public.social_group_messages(group_id,sender_user_id,content,created_at)
 SELECT g.id,g.owner_user_id,repeat('a',400),now() - i * interval '1 second' FROM public.social_groups g CROSS JOIN generate_series(1,100) i
 WHERE g.owner_user_id='ab100000-0000-4000-8000-000000000003';
INSERT INTO public.chats(game_system_id,owner_user_id,name)
 SELECT 'ab200000-0000-4000-8000-000000000001','ab100000-0000-4000-8000-000000000001','Sala '||i FROM generate_series(1,200) i;
INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
 SELECT id,'user',true,true,true FROM public.chats WHERE game_system_id='ab200000-0000-4000-8000-000000000001' AND name LIKE 'Sala %';
INSERT INTO private.master_notes(chat_id,author,content)
 SELECT id,owner_user_id,'Nota '||i FROM public.chats CROSS JOIN generate_series(1,50) i WHERE game_system_id='ab200000-0000-4000-8000-000000000001' AND name LIKE 'Sala %';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ab100000-0000-4000-8000-000000000003',true);
SELECT is(jsonb_array_length(public.message_inbox_summaries('group')->'entries'),100,'100 groups');
SELECT is(jsonb_array_length(public.message_inbox_summaries('system')->'entries'),200,'200 rooms');
SELECT is((SELECT max(length(e->>'preview')) FROM jsonb_array_elements(public.message_inbox_summaries('group')->'entries') e),240,'bounded previews');
SELECT is((SELECT count(*)::integer FROM jsonb_array_elements(public.message_inbox_summaries('system')->'entries') e WHERE e->>'preview' LIKE 'Nota %'),200,'narration visible');
SELECT * FROM finish();
ROLLBACK;
