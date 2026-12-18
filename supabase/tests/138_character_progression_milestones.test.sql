BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN,message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%',message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player UUID := gen_random_uuid();
    stranger UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    old_hero UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    source UUID := gen_random_uuid();
    receipt UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","required":true,"position":0,"width":"full","show_on_card":false,
          "default_value":2,"access":{"read":"player","write":"evolution"}},
        {"key":"safe","label":"Limite","type":"number","required":false,"position":1,"width":"full","show_on_card":false,
          "formula":{"kind":"binary","operator":"/","left":{"kind":"number","value":1},
            "right":{"kind":"binary","operator":"-","left":{"kind":"number","value":10},"right":{"kind":"field","key":"strength"}}}}
      ]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":1,"maximum":5,"edit_mode":"player"}],
      "actions":[{"key":"track","label":"Rastrear"}],
      "abilities":[{"key":"tracker","label":"Rastreador","action_keys":["track"]}],
      "milestones":[
        {"key":"path","label":"Trilha","level":2,"choices":[
          {"key":"scout","label":"Batedor","attributes":{"strength":2},"resources":{"energy":3},"ability_keys":["tracker"]},
          {"key":"mage","label":"Mago"}]},
        {"key":"specialty","label":"Especialização narrativa","after":{"milestone_key":"path","choice_key":"scout"},
          "choices":[{"key":"expert","label":"Especialista","attributes":{"strength":1}}]},
        {"key":"danger","label":"Limite de fórmula","level":2,
          "choices":[{"key":"risk","label":"Arriscar","attributes":{"strength":6},"resources":{"energy":1}}]}
      ]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition-'milestones'),'The base sheet fixture is invalid');
    PERFORM pg_temp.verify(private.valid_sheet_milestones(definition),'Milestone metadata was rejected');
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition),'A valid tree was rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{milestones,1,after,milestone_key}','"danger"')),'A forward tree dependency was accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{milestones,0,choices,0,attributes}','{"safe":2}')),'A calculated field accepted a reward');
    PERFORM pg_temp.verify(private.progression_values('{"mode":"custom","thresholds":[0,20,40]}',100)->>'level'='6'
        AND private.progression_values('{"mode":"custom","thresholds":[0,20,40],"extrapolate":false}',100)
            @> '{"level":3,"xp_to_next_level":0}'
        AND private.progression_values('{"mode":"progressive","base":20,"increment":5,"max_level":1}',100)
            @> '{"level":1,"xp_to_next_level":0}', 'Level cap or legacy extrapolation changed');

    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner_id,player,stranger]) id;
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES(system_id,'milestone-'||system_id,'Milestones',owner_id);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player,system_id,'user'),(stranger,system_id,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(old_hero,player,system_id,'Legacy');
    INSERT INTO public.game_system_xp_sources(id,game_system_id,name,source_type,award_amount,is_enabled)
    VALUES(source,system_id,'Pontos de campanha','custom',50,true);
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    result := public.system_progression('preview',system_id,'{"rule":{"mode":"linear","cost":50,"max_level":2},"sample_xp":150}');
    PERFORM pg_temp.verify(result#>'{data,values}' @> '{"level":2,"xp_to_next_level":0}'
        AND jsonb_array_length(result#>'{data,levels}')=2,'Capped preview lists nonexistent levels');
    PERFORM pg_temp.verify(public.system_progression('publish',system_id,
        '{"rule":{"mode":"linear","cost":50,"max_level":2},"expected_revision":1,"application":"new_characters"}')->>'status'='ok',
        'Could not publish level cap');
    RESET ROLE;
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(hero,player,system_id,'Hero');
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'credit',
        jsonb_build_object('request_id',receipt,'source_id',source))#>'{data}'='{"amount":50}', 'Manual points were rejected');
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'credit',
        jsonb_build_object('request_id',receipt,'source_id',source))#>'{data}'='{"amount":50}', 'Credit replay changed the receipt');
    PERFORM pg_temp.verify(public.character_progression_events(system_id,old_hero,'credit',
        jsonb_build_object('request_id',receipt,'source_id',source))->>'status'='ok', 'Legacy credit failed');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'credit',
        jsonb_build_object('request_id',gen_random_uuid(),'source_id',source))->>'status'='forbidden', 'Player credited their own points');
    PERFORM pg_temp.verify(public.get_character_xp_summary(hero) @> '{"total_xp":50,"level":2,"xp_to_next_level":0}'
        AND public.get_character_xp_summary(old_hero) @> '{"total_xp":50,"level":1,"xp_to_next_level":50}', 'XP replay or version binding failed');
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'status','{}')#>'{data,entries}'
        @> '[{"key":"path","status":"available"},{"key":"specialty","status":"locked"}]', 'Initial branch availability was incorrect');
    result := public.character_progression_events(system_id,hero,'claim','{"milestone_key":"path","choice_key":"scout"}');
    PERFORM pg_temp.verify(result#>>'{data,status}'='granted'
        AND public.character_progression_events(system_id,hero,'claim','{"milestone_key":"path","choice_key":"scout"}')=result
        AND public.character_progression_events(system_id,hero,'claim','{"milestone_key":"path","choice_key":"mage"}')->>'status'='conflict',
        'An alternative was accepted after closing a branch');
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'claim',
        '{"milestone_key":"danger","choice_key":"risk"}')->>'status'='formula_error', 'An invalid reward did not roll back');
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'claim',
        '{"milestone_key":"specialty","choice_key":"expert"}')#>>'{data,status}'='pending', 'Narrative request bypassed the review queue');
    PERFORM set_config('request.jwt.claim.sub',stranger::text,true);
    PERFORM pg_temp.verify(public.character_progression_events(system_id,hero,'status','{}')->>'status'='not_found',
        'Another player could read the character choices');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.character_progression_events(system_id,NULL,'queue','{}')#>'{data,entries}'
        @> '[{"milestone_key":"specialty","choice_label":"Especialista"}]', 'Pending request was missing');
    result := public.character_progression_events(system_id,hero,'review','{"milestone_key":"specialty","decision":"granted"}');
    PERFORM pg_temp.verify(result#>>'{data,status}'='granted'
        AND public.character_progression_events(system_id,hero,'review','{"milestone_key":"specialty","decision":"granted"}')=result,
        'Approval replay failed');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT attributes->>'strength'='5' FROM public.characters WHERE id=hero)
        AND (SELECT current_value=4 FROM private.character_resources WHERE character_id=hero AND resource_key='energy')
        AND (SELECT count(*)=1 FROM private.character_sheet_ability_grants grant_entry
             WHERE grant_entry.character_id=hero AND grant_entry.source='progression')
        AND NOT EXISTS(SELECT 1 FROM private.character_milestone_choices WHERE character_id=hero AND milestone_key='danger'),
        'Replay or formula failure changed rewards');
END;
$$;

ROLLBACK;
SELECT 'Versioned caps, points, branched milestones, rollback and review passed' AS verification;
