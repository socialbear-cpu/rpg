BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,message TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Mission rewards: %',message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    home UUID := gen_random_uuid();
    away UUID := gen_random_uuid();
    hero UUID := '78000000-0000-4000-8000-000000000001';
    ally UUID := '78000000-0000-4000-8000-000000000002';
    item_id UUID := gen_random_uuid();
    foreign_item UUID := gen_random_uuid();
    source_id UUID := gen_random_uuid();
    mission UUID;
    clean_mission UUID;
    attempt UUID;
    clean_run UUID;
    signal UUID := gen_random_uuid();
    completion_revision INTEGER;
    result JSONB;
    view_data JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "actions":[{"key":"mark","label":"Marcar"}],
      "abilities":[{"key":"ranger","label":"Patrulheiro","action_keys":["mark"]}],
      "rule_events":[{"key":"signal","label":"Sinal recebido"}]
    }';
    draft JSONB := '{
        "id":null,"expected_revision":0,"title":"Sinal da fronteira","description":"",
        "kind":"main","participation":"collective","visibility":"members","active":true,
        "deadline":null,"image_url":null,"location_id":null,"npc_id":null,"minimum_level":null,"dependencies":[],
        "objectives":[{"title":"Receba o sinal","source":"rule_event","key":"signal","required":1,"targeted":false}]
    }';
    plan JSONB;
BEGIN
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id||'@example.invalid'),(player_id,player_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,currency_name)
    VALUES(home,'mission-prize-'||home,'Mission home',owner_id,'Marks'),
          (away,'mission-prize-'||away,'Foreign system',owner_id,'Coins');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(home,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name)
    VALUES(hero,owner_id,home,'Hero'),(ally,player_id,home,'Ally');
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role)
    VALUES(player_id,home,'user') ON CONFLICT (user_id,game_system_id) DO NOTHING;
    INSERT INTO public.items(id,game_system_id,slug,name)
    VALUES(item_id,home,'medal','Medal'),(foreign_item,away,'foreign-medal','Foreign Medal');
    INSERT INTO public.game_system_xp_sources(id,game_system_id,source_type,name,award_amount,is_enabled)
    VALUES(source_id,home,'custom','Expedition XP',42,true);
    UPDATE public.character_wallets SET balance=99999999999999.99 WHERE character_id=ally;
    plan := jsonb_build_object('item_id',item_id,'quantity',2,'currency_amount',3.25,'xp_source_id',source_id,'ability_key','ranger');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    result := public.save_system_mission(home,draft);
    mission := (result->>'id')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok','owner creates mission');
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,mission,jsonb_build_object('completion_mode','automatic',
        'expected_revision',1,'plan',plan||jsonb_build_object('item_id',foreign_item)))->>'status'='not_found','foreign reward item rejected');
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,mission,jsonb_build_object('completion_mode','automatic',
        'expected_revision',1,'plan',plan||'{"currency_amount":3.251}'))->>'status'='invalid_input','money precision enforced');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,mission,jsonb_build_object('completion_mode','automatic',
        'expected_revision',1,'plan',plan))->>'status'='forbidden','player cannot set mission rewards');
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,mission,jsonb_build_object('completion_mode','automatic',
        'expected_revision',1,'plan',plan))->>'revision'='2','reward settings use the mission revision');
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,mission,jsonb_build_object('completion_mode','approval',
        'expected_revision',1,'plan',plan))->>'status'='conflict','stale plan fails');
    PERFORM pg_temp.expect(public.read_system_missions(home)#>>'{options,reward_abilities,0,key}'='ranger','published ability is selectable');
    result := public.transition_system_mission(home,'assign',mission,hero);
    attempt := (result->>'run_id')::UUID;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'assign',mission,ally)->>'run_id'=attempt::TEXT,'each member joins the same run');
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,mission,jsonb_build_object('completion_mode','approval',
        'expected_revision',2,'plan',plan||'{"currency_amount":7}'))->>'status'='ok','later participants use the edited plan');

    RESET ROLE;
    UPDATE public.game_system_xp_sources SET award_amount=99,name='Changed XP' WHERE id=source_id;
    UPDATE public.items SET name='Changed medal' WHERE id=item_id;
    UPDATE public.game_systems SET currency_name='Changed marks' WHERE id=home;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.emit_character_rule_event(home,hero,'signal',signal)->>'status'='ok','upstream event survives blocked payout');
    view_data := public.read_system_missions(home,hero);
    PERFORM pg_temp.expect(view_data#>>'{runs,0,state}'='awaiting_review' AND (view_data#>>'{runs,0,reward_blocked}')::BOOLEAN
        AND view_data#>>'{runs,0,objectives,0,progress}'='1','automatic failure retains the completed objective');
    PERFORM pg_temp.expect(view_data#>>'{runs,0,completion_mode}'='automatic'
        AND view_data#>>'{runs,0,reward_snapshot,item_name}'='Medal'
        AND view_data#>>'{runs,0,reward_snapshot,currency_name}'='Marks'
        AND view_data#>>'{runs,0,reward_snapshot,currency_amount}'='3.25'
        AND view_data#>>'{runs,0,reward_snapshot,xp_amount}'='42','plan and labels remain frozen');
    completion_revision := (view_data#>>'{runs,0,revision}')::INTEGER;
    PERFORM pg_temp.expect(public.transition_system_mission(home,'complete',mission,NULL,attempt,completion_revision)->>'status'='reward_blocked',
        'manual retry reports the same blocked wallet');
    RESET ROLE;
    PERFORM pg_temp.expect(NOT EXISTS(SELECT FROM private.mission_reward_grants WHERE run_id=attempt),'no receipts survive the group rollback');
    PERFORM pg_temp.expect((SELECT balance=0 FROM public.character_wallets WHERE character_id=hero),'first participant balance rolled back');
    PERFORM pg_temp.expect(NOT EXISTS(SELECT FROM public.character_inventory WHERE character_id IN (hero,ally)),'items rolled back for both');
    PERFORM pg_temp.expect(NOT EXISTS(SELECT FROM public.character_xp_ledger WHERE character_id IN (hero,ally)),'XP rolled back for both');
    PERFORM pg_temp.expect(NOT EXISTS(SELECT FROM private.character_sheet_ability_grants WHERE character_id IN (hero,ally)),'ability grant rolled back');
    UPDATE public.character_wallets SET balance=0 WHERE character_id=ally;
    SET LOCAL ROLE authenticated;
    result := public.transition_system_mission(home,'complete',mission,NULL,attempt,completion_revision);
    PERFORM pg_temp.expect(result->>'state'='completed','owner can retry the atomic group reward');
    PERFORM pg_temp.expect(public.transition_system_mission(home,'complete',mission,NULL,attempt,completion_revision)=result,
        'approval replay returns the same state and revision');
    PERFORM pg_temp.expect(public.emit_character_rule_event(home,hero,'signal',signal)->>'status'='ok','source replay does not reopen the mission');
    PERFORM pg_temp.expect(jsonb_array_length(public.read_system_missions(home)#>'{runs,0,reward_grants}')=2,'management shows both receipts');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    view_data := public.read_system_missions(home,ally);
    PERFORM pg_temp.expect(jsonb_array_length(view_data#>'{runs,0,reward_grants}')=1
        AND view_data#>>'{runs,0,reward_grants,0,character_id}'=ally::TEXT,'player receives only their own receipt');
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    RESET ROLE;
    PERFORM pg_temp.expect((SELECT count(*)=2 FROM public.character_wallets WHERE character_id IN (hero,ally) AND balance=3.25),
        'each wallet has exactly the original reward');
    PERFORM pg_temp.expect((SELECT count(*)=2 FROM public.character_inventory i WHERE i.character_id IN (hero,ally) AND i.quantity=2),
        'exactly two items per participant');
    PERFORM pg_temp.expect((SELECT count(*)=2 FROM public.character_xp_ledger WHERE character_id IN (hero,ally)
        AND amount=42 AND source_name_snapshot='Expedition XP'),'XP amount and name remain frozen');
    PERFORM pg_temp.expect((SELECT count(*)=2 FROM private.character_sheet_ability_grants WHERE character_id IN (hero,ally)
        AND source='reward' AND source_key='mission:'||attempt),'ability uses a stable mission origin');
    PERFORM pg_temp.expect((SELECT count(*)=2 FROM public.character_currency_ledger
        WHERE character_id IN (hero,ally) AND source_type='mission_reward' AND currency_name_snapshot='Marks'),'wallet history records mission origin');
    SET LOCAL ROLE authenticated;
    result := public.save_system_mission(home,draft||'{"title":"Sinal solitário","participation":"individual"}');
    clean_mission := (result->>'id')::UUID;
    PERFORM pg_temp.expect(public.configure_mission_rewards(home,clean_mission,jsonb_build_object('completion_mode','automatic',
        'expected_revision',1,'plan',jsonb_build_object('item_id',NULL,'quantity',0,'currency_amount',1,'xp_source_id',NULL,
        'ability_key',NULL)))->>'status'='ok','set a second automatic plan');
    clean_run := (public.transition_system_mission(home,'accept',clean_mission,hero)->>'run_id')::UUID;
    PERFORM public.emit_character_rule_event(home,hero,'signal',gen_random_uuid());
    PERFORM pg_temp.expect(public.read_system_missions(home,hero)->'runs' @> jsonb_build_array(jsonb_build_object('id',clean_run,
        'state','completed','reward_blocked',false)),'automatic completion delivers without approval');
    PERFORM pg_temp.expect(public.manage_system_modules('preview',home,jsonb_build_object('modules',
        '{"inventory":true,"economy":false,"store":false,"trading":true,"experience":true,"daily_rewards":true,"events":true,"community":true}'::JSONB,
        'expected_revision',(public.manage_system_modules('read',home,'{}')#>>'{data,revision}')::INTEGER))
        #>'{data,reasons}' @> '["As recompensas de missões exigem Economia."]','module preview accounts for configured rewards');
    RESET ROLE;
END;
$$;
ROLLBACK;
SELECT 'Mission rewards, frozen plan, group rollback, role isolation, history, replay and automatic completion passed' AS verification;
