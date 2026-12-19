BEGIN;

CREATE FUNCTION pg_temp.verify(ok boolean, message text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Combat condition: %', message; END IF;
END;
$$;

CREATE FUNCTION pg_temp.advance(p_system uuid, p_room uuid, p_encounter uuid, p_revision integer,
    p_request uuid DEFAULT gen_random_uuid()) RETURNS jsonb LANGUAGE sql AS $$
    SELECT public.manage_room_encounter(p_system, p_room, 'advance_combat', jsonb_build_object(
        'encounter_id', p_encounter, 'expected_revision', p_revision, 'request_id', p_request
    ));
$$;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    player_id uuid := gen_random_uuid();
    system_id uuid := gen_random_uuid();
    room_id uuid := gen_random_uuid();
    other_room uuid := gen_random_uuid();
    hero uuid := gen_random_uuid();
    ally uuid := gen_random_uuid();
    encounter_id uuid;
    other_encounter uuid;
    advance_request uuid := gen_random_uuid();
    ref jsonb;
    other_ref jsonb;
    result jsonb;
    definition jsonb := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":true,"show_on_card":false},
        {"type":"number","key":"impact","label":"Impacto","position":1,"width":"full","required":true,"show_on_card":false,
          "formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}],
      "actions":[{"key":"mark","label":"Marcar"}],
      "effects":[
        {"key":"focus","label":"Foco","combat_duration":{"unit":"turn","count":2},"modifier":{"target_key":"strength","amount":-1}},
        {"key":"vigor","label":"Vigor","combat_duration":{"unit":"round","count":2},
         "activate_on":{"event":"action_used","action_key":"mark"},"modifier":{"target_key":"strength","amount":2}}
      ]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'valid turn and round options');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{effects,0,combat_duration,count}', '1.5')), 'fractional duration rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{effects,0,combat_duration,count}', '101')), 'out-of-range duration rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{effects,0,duration_minutes}', '1')), 'two simultaneous units rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(
        jsonb_set(definition, '{effects,0,combat_duration}', '{"count":2}')), 'missing combat unit rejected');
    PERFORM pg_temp.verify(NOT has_function_privilege('authenticated',
        'private.tick_combat_effect_durations(uuid,uuid,uuid[],uuid,boolean,uuid)', 'EXECUTE'), 'countdown cannot bypass room permissions');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES (system_id,'combat-duration-' || system_id,'Combat durations',owner_id,ARRAY['text']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role)
    VALUES (owner_id,system_id,'owner'),(player_id,system_id,'user')
    ON CONFLICT (user_id,game_system_id) DO UPDATE SET role = excluded.role;
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,status,attributes)
    VALUES (hero,owner_id,system_id,'Hero','active','{"strength":10}'),
           (ally,player_id,system_id,'Ally','active','{"strength":10}');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name)
    VALUES (room_id,system_id,owner_id,'Turn room'),(other_room,system_id,owner_id,'Other room');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES (room_id,'owner',true,true,true),(room_id,'user',true,true,true),(other_room,'owner',true,true,true);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.room_operation('join',room_id,ally,'{}')->>'status' = 'ok', 'admit ally in first room');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.room_operation('join',room_id,hero,'{}')->>'status' = 'ok', 'admit hero in first room');
    PERFORM pg_temp.verify(public.room_operation('join',other_room,hero,'{}')->>'status' = 'ok', 'admit hero in second room');
    result := public.character_effect_state(system_id,hero,'focus',true,0);
    PERFORM pg_temp.verify(result #>> '{data,effects,0,remaining_steps}' = '2' AND
        result #>> '{data,refresh_after_ms}' = '5000', 'manual activation initializes and advertises countdown');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'mark',gen_random_uuid())->>'status' = 'ok',
        'registered action activates the round condition');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,1,remaining_steps}' = '2', 'triggered activation initializes countdown');

    result := public.manage_room_encounter(system_id,room_id,'start','{"title":"Turn encounter"}');
    encounter_id := (result #>> '{data,encounter,id}')::uuid;
    ref := jsonb_build_object('encounter_id',encounter_id);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'configure_combat',ref ||
        '{"expected_revision":1,"mode":"turns","initiative":"none"}')->>'status' = 'ok', 'configure turns');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'add_participant',ref ||
        jsonb_build_object('expected_revision',2,'character_id',hero))->>'status' = 'ok', 'enroll hero');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'add_participant',ref ||
        jsonb_build_object('expected_revision',3,'character_id',ally))->>'status' = 'ok', 'enroll ally');

    result := public.manage_room_encounter(system_id,other_room,'start','{"title":"Other encounter"}');
    other_encounter := (result #>> '{data,encounter,id}')::uuid;
    other_ref := jsonb_build_object('encounter_id',other_encounter);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,other_room,'configure_combat',other_ref ||
        '{"expected_revision":1,"mode":"rounds","initiative":"none"}')->>'status' = 'ok', 'configure independent rounds');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,other_room,'add_participant',other_ref ||
        jsonb_build_object('expected_revision',2,'character_id',hero))->>'status' = 'ok', 'enroll hero in other room');

    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,4) #>> '{data,encounter,combat,active_character_id}' = hero::text,
        'first advance starts a turn without completing one');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,other_room,other_encounter,3) #>> '{data,encounter,combat,round}' = '1',
        'first advance in second room starts a round without completing one');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,0,remaining_steps}' = '2' AND result #>> '{data,effects,1,remaining_steps}' = '2',
        'starting a turn or round does not consume duration');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,5,advance_request)->>'status' = 'ok', 'finish hero turn');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,5,advance_request)->>'status' = 'ok', 'replay accepted');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,0,remaining_steps}' = '1' AND result #>> '{data,effects,1,remaining_steps}' = '2',
        'one own turn consumed despite a replay and mid-round advance');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'focus',false,1)->>'status' = 'conflict',
        'stale manual edit cannot overwrite a countdown');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,6)->>'status' = 'ok', 'finish ally turn and first round');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,other_room,other_encounter,4)->>'status' = 'ok', 'finish round in other room');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,0,remaining_steps}' = '1' AND result #>> '{data,effects,1,remaining_steps}' = '1',
        'another actor turn and a different encounter do not consume bound countdowns');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'pause',ref || '{"expected_revision":7}')->>'status' = 'ok', 'pause encounter');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,8)->>'status' = 'conflict', 'pause prevents an advance');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'resume',ref || '{"expected_revision":8}')->>'status' = 'ok', 'resume encounter');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,9)->>'status' = 'ok', 'finish second own turn');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,0,active}' = 'false' AND result #>> '{data,effects,0,remaining_steps}' IS NULL,
        'turn condition expires exactly at zero');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,10)->>'status' = 'ok', 'finish second round');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,1,active}' = 'false' AND result #>> '{data,refresh_after_ms}' IS NULL,
        'round effect expires and polling stops');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT (attributes->>'impact')::integer = 10 FROM public.characters WHERE id = hero),
        'both modifiers were removed from the computed character sheet');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'focus',true,3)->>'status' = 'ok', 'restart turn condition');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'mark',gen_random_uuid())->>'status' = 'ok',
        'restart round condition');
    RESET ROLE;
    UPDATE public.characters SET attributes = jsonb_set(attributes, '{strength}', '9007199254740990') WHERE id = hero;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,11)->>'status' = 'ok', 'consume the first reapplied turn');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,12)->>'status' = 'ok', 'consume the first reapplied round');
    advance_request := gen_random_uuid();
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,13,advance_request)->>'status' = 'formula_error',
        'expiration rejects the entire advance when computation would overflow');
    result := public.character_effect_state(system_id,hero);
    PERFORM pg_temp.verify(result #>> '{data,effects,0,remaining_steps}' = '1' AND result #>> '{data,effects,0,revision}' = '5',
        'a failed advance preserves the countdown revision');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'read','{}') #>> '{data,encounter,revision}' = '13',
        'a failed expiration preserves the encounter revision');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'vigor',false,5)->>'status' = 'ok',
        'remove the conflicting positive modifier');
    PERFORM pg_temp.verify(pg_temp.advance(system_id,room_id,encounter_id,13,advance_request)->>'status' = 'ok',
        'the failed advance has no receipt and the same command can complete after correction');
    RESET ROLE;
END;
$$;

ROLLBACK;
