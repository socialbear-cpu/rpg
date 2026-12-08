BEGIN;
CREATE FUNCTION pg_temp.require(v BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN IF v IS NOT TRUE THEN RAISE EXCEPTION 'Progression: %',label; END IF; END $$;
CREATE FUNCTION pg_temp.actor(n INTEGER) RETURNS VOID LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub','e3100000-0000-4000-8000-'||lpad(n::text,12,'0'),true); $$;
CREATE FUNCTION pg_temp.progress(action TEXT,payload JSONB DEFAULT '{}') RETURNS JSONB LANGUAGE sql AS $$ SELECT public.system_progression(action,'e3200000-0000-4000-8000-000000000001',payload); $$;
SELECT pg_temp.require(NOT has_function_privilege('anon','public.system_progression(text,uuid,jsonb)','EXECUTE'),'anon cannot call');
SELECT pg_temp.require(NOT has_table_privilege('authenticated','private.progression_versions','UPDATE'),'versions not directly writable');
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 ('e3100000-0000-4000-8000-000000000001','p3-owner@test.invalid','{}'),('e3100000-0000-4000-8000-000000000002','p3-player@test.invalid','{}'),('e3100000-0000-4000-8000-000000000003','p3-mod@test.invalid','{}');
INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('e3200000-0000-4000-8000-000000000001','p3-progress','P3 Progress','e3100000-0000-4000-8000-000000000001');
INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
 ('e3100000-0000-4000-8000-000000000001','e3200000-0000-4000-8000-000000000001','owner'),('e3100000-0000-4000-8000-000000000002','e3200000-0000-4000-8000-000000000001','user'),('e3100000-0000-4000-8000-000000000003','e3200000-0000-4000-8000-000000000001','mod') ON CONFLICT(user_id,game_system_id) DO UPDATE SET role=excluded.role;
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('e3300000-0000-4000-8000-000000000001','e3100000-0000-4000-8000-000000000002','e3200000-0000-4000-8000-000000000001','P3 Legacy');
INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,source_name_snapshot,event_key,amount)
 SELECT 'e3200000-0000-4000-8000-000000000001','e3300000-0000-4000-8000-000000000001',id,'mission','Mission','p3-legacy',250 FROM public.game_system_xp_sources WHERE game_system_id='e3200000-0000-4000-8000-000000000001' AND source_type='mission';
SELECT pg_temp.actor(1);
SET LOCAL ROLE authenticated;
SELECT pg_temp.require(pg_temp.progress('settings')->'data'->'active_version'->'rule'='{"mode":"linear","cost":100}'::jsonb,'new system has legacy-compatible default');
SELECT pg_temp.require(pg_temp.progress('preview','{"rule":{"mode":"progressive","base":100,"increment":50},"sample_xp":450}')->'data'->'values'='{"level":4,"xp_in_level":0,"xp_to_next_level":250}'::jsonb,'SQL progressive agrees with model');
SELECT pg_temp.require(pg_temp.progress('preview','{"rule":{"mode":"custom","thresholds":[0,100,300]},"sample_xp":550}')->'data'->'values'->>'level'='4','custom extends last interval');
SELECT pg_temp.require(pg_temp.progress('settings')->'data'->'active_version'->>'revision'='1','preview never publishes');
SELECT pg_temp.require(pg_temp.progress('publish','{"rule":{"mode":"progressive","base":200,"increment":50},"expected_revision":1,"application":"all_characters"}')->>'status'='invalid_input','retroactive scope rejected');
SELECT pg_temp.require(pg_temp.progress('publish','{"rule":{"mode":"progressive","base":200,"increment":50},"expected_revision":1,"application":"new_characters"}')->'data'->'active_version'->>'revision'='2','owner publishes new version');
SELECT pg_temp.require(pg_temp.progress('publish','{"rule":{"mode":"linear","cost":1},"expected_revision":1,"application":"new_characters"}')->>'status'='conflict','stale publisher rejected');
SELECT pg_temp.require(pg_temp.progress('preview','{"rule":{"mode":"custom","thresholds":[0,2,2]},"sample_xp":0}')->>'status'='invalid_input','repeated thresholds rejected directly');
SELECT pg_temp.require(pg_temp.progress('preview','{"rule":{"mode":"linear","cost":1,"extra":true},"sample_xp":0}')->>'status'='invalid_input','unknown rule keys rejected');
SELECT pg_temp.require(pg_temp.progress('preview','{"rule":{"mode":"linear","cost":1},"sample_xp":9007199254740991}')->>'status'='invalid_input','unsafe XP rejected');
SELECT pg_temp.require(public.set_game_system_xp_settings('e3200000-0000-4000-8000-000000000001',jsonb_set(public.get_game_system_xp_settings('e3200000-0000-4000-8000-000000000001'),'{xp_per_level}','10')-'game_system_id')->>'status'='conflict','legacy PUT cannot change live progression');
SELECT pg_temp.actor(2);
SELECT pg_temp.require(public.get_character_xp_summary('e3300000-0000-4000-8000-000000000001')->>'level'='3','existing character retains level three');
SELECT pg_temp.require(public.get_character_xp_summary('e3300000-0000-4000-8000-000000000001')->>'total_xp'='250','ledger XP remains unchanged');
SELECT pg_temp.require(pg_temp.progress('settings')->>'status'='forbidden','player cannot read administration');
SELECT pg_temp.actor(3);
SELECT pg_temp.require(pg_temp.progress('publish','{"rule":{"mode":"linear","cost":1},"expected_revision":2,"application":"new_characters"}')->>'status'='forbidden','Mod cannot publish');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('e3300000-0000-4000-8000-000000000002','e3100000-0000-4000-8000-000000000002','e3200000-0000-4000-8000-000000000001','P3 New');
INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,source_name_snapshot,event_key,amount)
 SELECT 'e3200000-0000-4000-8000-000000000001','e3300000-0000-4000-8000-000000000002',id,'mission','Mission','p3-new',250 FROM public.game_system_xp_sources WHERE game_system_id='e3200000-0000-4000-8000-000000000001' AND source_type='mission';
SELECT pg_temp.require((SELECT count(DISTINCT progression_version_id) FROM public.characters WHERE game_system_id='e3200000-0000-4000-8000-000000000001')=2,'new character bound to latest version');
SELECT pg_temp.actor(2);SET LOCAL ROLE authenticated;
SELECT pg_temp.require(public.get_character_xp_summary('e3300000-0000-4000-8000-000000000002')->>'level'='2','new character uses new curve');
SELECT pg_temp.require(public.get_character_xp_summary('e3300000-0000-4000-8000-000000000001')->>'level'='3','legacy character still level three');
RESET ROLE;
ROLLBACK;
SELECT 'Versioned progression assertions passed; fixtures rolled back' AS verification;
