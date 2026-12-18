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
    mission_source UUID;
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"key":"rank","label":"Nível","type":"number","position":0,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"progression","reference":"progression_level"}},
            {"key":"total","label":"Total","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"progression","reference":"progression_xp"}},
            {"key":"ratio","label":"Razão","type":"number","position":2,"width":"full","show_on_card":false,"required":true,
             "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":10},
                "right":{"kind":"binary","operator":"-","left":{"kind":"progression","reference":"progression_xp"},
                    "right":{"kind":"number","value":170}}}}
        ]}],"resources":[
            {"key":"energy","label":"Energia","minimum":0,"initial":4,"maximum":10,"edit_mode":"player",
             "maximum_formula":{"kind":"binary","operator":"*","left":{"kind":"field","key":"rank"},"right":{"kind":"number","value":2}}}
        ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid progression formulas rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,formula,reference}', '"other"')), 'Unknown progression reference accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{steps,0,components,0,formula}', '{"kind":"progression","reference":"progression_level","value":9}')),
        'Forged progression value accepted');

    INSERT INTO auth.users(id, email) VALUES (owner_id, owner_id || '@example.invalid'), (player_id, player_id || '@example.invalid');
    INSERT INTO public.game_systems(id, slug, name, owner_user_id)
    VALUES (system_id, 'sheet-progression-refs-' || system_id, 'Progression references', owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES (system_id, definition);
    INSERT INTO public.characters(id, user_id, game_system_id, character_name, attributes)
    VALUES (hero, player_id, system_id, 'Hero', '{"rank":99,"total":900}');
    PERFORM pg_temp.verify((SELECT attributes @> '{"rank":1,"total":0}' FROM public.characters WHERE id = hero),
        'Creation did not use level one and zero XP');
    PERFORM pg_temp.verify((SELECT maximum = 2 AND current_value = 2 FROM private.character_resources WHERE character_id = hero),
        'Progression did not determine the starting capacity');

    PERFORM set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.system_progression('publish', system_id,
        '{"rule":{"mode":"custom","thresholds":[0,25,100,140]},"expected_revision":1,"application":"new_characters"}')->>'status' = 'ok',
        'Versioned progression publication failed');
    RESET ROLE;

    INSERT INTO public.characters(id, user_id, game_system_id, character_name)
    VALUES (newcomer, player_id, system_id, 'Newcomer');
    UPDATE public.game_system_xp_sources SET is_enabled = true, award_amount = 150
    WHERE game_system_id = system_id AND source_type = 'mission'
    RETURNING id INTO mission_source;
    PERFORM pg_temp.verify(private.grant_character_xp(hero, mission_source, 'hero-150') = 150, 'XP grant failed');
    PERFORM pg_temp.verify(private.grant_character_xp(hero, mission_source, 'hero-150') = 0, 'XP duplicate granted');
    PERFORM pg_temp.verify(private.grant_character_xp(newcomer, mission_source, 'newcomer-150') = 150, 'Newcomer XP grant failed');
    PERFORM pg_temp.verify((SELECT attributes @> '{"rank":2,"total":150}' FROM public.characters WHERE id = hero)
        AND (SELECT attributes @> '{"rank":4,"total":150}' FROM public.characters WHERE id = newcomer),
        'Published progression changed the old character or failed to set the new character curve');
    PERFORM pg_temp.verify((SELECT maximum = 4 AND current_value = 2 AND revision = 2
        FROM private.character_resources WHERE character_id = hero), 'XP did not update capacity, or refilled the resource');

    UPDATE public.game_system_xp_sources SET award_amount = 20 WHERE id = mission_source;
    BEGIN
        PERFORM private.grant_character_xp(hero, mission_source, 'invalid-xp');
        RAISE EXCEPTION 'Invalid formula did not reject the XP grant';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    PERFORM pg_temp.verify((SELECT sum(amount) FROM public.character_xp_ledger WHERE character_id = hero) = 150
        AND (SELECT attributes->>'total' FROM public.characters WHERE id = hero) = '150',
        'Failed XP grant changed the ledger or saved attribute');
    PERFORM pg_temp.verify((SELECT count(*) FROM private.character_resource_history WHERE character_id = hero) = 1,
        'Duplicate or failed credit wrote additional resource history');

    UPDATE public.game_systems SET daily_login_rewards_enabled = true WHERE id = system_id;
    INSERT INTO public.daily_login_rewards(game_system_id, weekday, item_id, quantity, currency_amount)
    SELECT system_id, weekday, NULL, 0, 5 FROM generate_series(1, 7) weekday;
    UPDATE public.game_system_xp_sources SET is_enabled = true, award_amount = 10
    WHERE game_system_id = system_id AND source_type = 'daily_login';
    PERFORM set_config('request.jwt.claim.sub', player_id::text, true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.claim_daily_login_reward(system_id, hero)->>'xp_awarded' = '10',
        'Daily reward did not credit XP');
    PERFORM pg_temp.verify(public.get_character_sheet_record(system_id,hero)#>>'{character,attributes,total}' = '160',
        'Daily reward left the saved XP formula stale');
    RESET ROLE;
END;
$$;

ROLLBACK;
