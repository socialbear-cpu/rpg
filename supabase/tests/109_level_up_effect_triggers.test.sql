BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN, message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    newcomer UUID := gen_random_uuid();
    invalid_hero UUID := gen_random_uuid();
    mission_source UUID;
    deadline TIMESTAMPTZ;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"modifier","reference":"effective","key":"strength"}},
        {"key":"guard","label":"Defesa","type":"number","position":2,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"boon"},
          {"kind":"binary","operator":"/","left":{"kind":"number","value":10},"right":{"kind":"field","key":"strength"}},
          {"kind":"number","value":1}]}}
      ]}],"effects":[{"key":"boon","label":"Vigor","activate_on":"level_up","duration_minutes":5,
        "modifier":{"target_key":"strength","amount":2}},{"key":"manual","label":"Manual"}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":15,"maximum":20,"edit_mode":"player",
        "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid level-up condition rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on}', '"short_rest"')) AND NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on}', 'true')), 'Invalid trigger accepted');
    PERFORM pg_temp.verify(NOT has_function_privilege('authenticated','private.recalculate_sheet_after_xp_credit()','EXECUTE')
        AND NOT has_table_privilege('authenticated','public.character_xp_ledger','INSERT'),
        'Player can invoke or manufacture the trigger');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'level-effects-' || system_id,'Level up effects',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player_id,system_id,'Hero','{"strength":10}');
    UPDATE public.game_system_xp_sources SET is_enabled = true, award_amount = 50
    WHERE game_system_id = system_id AND source_type = 'mission' RETURNING id INTO mission_source;
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission_source,'below-threshold') = 50, 'Initial credit failed');
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission_source,'below-threshold') = 0, 'Duplicate credit granted');
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = hero),
        'Condition applied before a level was gained');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.system_progression('publish',system_id,
        '{"rule":{"mode":"linear","cost":200},"application":"new_characters","expected_revision":1}')->>'status' = 'ok',
        'Could not publish the new progression curve');
    RESET ROLE;
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (newcomer,player_id,system_id,'Newcomer','{"strength":10}'),
        (invalid_hero,player_id,system_id,'Invalid formula','{"strength":0}');

    INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,source_name_snapshot,event_key,amount)
    VALUES (system_id,hero,mission_source,'mission','Missão','hero-70',70),
        (system_id,newcomer,mission_source,'mission','Missão','newcomer-150',150),
        (system_id,hero,mission_source,'mission','Missão','hero-80',80);
    SELECT expires_at INTO STRICT deadline FROM private.character_effect_states
    WHERE character_id = hero AND effect_key = 'boon' AND active AND revision = 1 AND changed_by IS NULL;
    PERFORM pg_temp.verify(deadline > clock_timestamp()
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states
            WHERE character_id = newcomer OR (character_id = hero AND effect_key = 'manual'))
        AND (SELECT attributes @> '{"strength":10,"impact":12}' FROM public.characters WHERE id = hero)
        AND (SELECT maximum = 12 AND current_value = 10 FROM private.character_resources WHERE character_id = hero),
        'Batch did not apply the triggered condition once on the bound curve');

    UPDATE public.game_system_xp_sources SET award_amount = 100 WHERE id = mission_source;
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission_source,'while-active') = 100, 'Second level credit failed');
    PERFORM pg_temp.verify((SELECT expires_at = deadline AND revision = 1
        FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'boon'), 'Active condition was extended');
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'boon',false,1)->>'status' = 'ok',
        'Creator could not remove the triggered condition');
    RESET ROLE;
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission_source,'while-active') = 0, 'Duplicate XP credit granted');
    PERFORM pg_temp.verify((SELECT NOT active AND revision = 2
        FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'boon'),
        'A duplicate credit reapplied the condition');
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission_source,'reapply') = 100, 'Reactivation credit failed');
    PERFORM pg_temp.verify((SELECT active AND revision = 3
        FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'boon'), 'New level did not reapply');
    UPDATE private.character_effect_states SET expires_at = clock_timestamp() - interval '1 second'
    WHERE character_id = hero AND effect_key = 'boon';
    PERFORM pg_temp.verify(private.grant_character_xp(hero,mission_source,'reapply-expired') = 100, 'Expired effect credit failed');
    PERFORM pg_temp.verify((SELECT active AND revision = 4 AND expires_at > clock_timestamp()
        FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'boon'), 'Expired effect was not reapplied');

    UPDATE public.game_system_xp_sources SET award_amount = 200 WHERE id = mission_source;
    BEGIN
        PERFORM private.grant_character_xp(invalid_hero,mission_source,'invalid');
        RAISE EXCEPTION 'Invalid automatic condition granted XP';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM public.character_xp_ledger WHERE character_id = invalid_hero)
      AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = invalid_hero),
        'Failed calculation wrote part of the level-up transaction');

    UPDATE public.game_systems SET daily_login_rewards_enabled = true WHERE id = system_id;
    INSERT INTO public.daily_login_rewards(game_system_id,weekday,item_id,quantity,currency_amount)
    SELECT system_id, weekday, NULL, 0, 5 FROM generate_series(1,7) weekday;
    UPDATE public.game_system_xp_sources SET is_enabled = true, award_amount = 50
    WHERE game_system_id = system_id AND source_type = 'daily_login';
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.claim_daily_login_reward(system_id,newcomer)->>'xp_awarded' = '50',
        'Daily reward did not award the XP needed to reach level two');
    PERFORM pg_temp.verify(public.get_character_xp_summary(newcomer)->>'level' = '2'
        AND public.character_effect_state(system_id,newcomer)#>>'{data,effects,0,active}' = 'true',
        'Daily reward level-up did not activate the condition');
    RESET ROLE;
END;
$$;

ROLLBACK;
