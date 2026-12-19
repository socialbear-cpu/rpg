BEGIN;

CREATE FUNCTION pg_temp.verify(ok boolean, message text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Room combat: %', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    player_id uuid := gen_random_uuid();
    system_id uuid := gen_random_uuid();
    room_id uuid := gen_random_uuid();
    hero uuid := gen_random_uuid();
    ally uuid := gen_random_uuid();
    overflow_hero uuid := gen_random_uuid();
    encounter_id uuid;
    first_advance uuid := gen_random_uuid();
    action_request uuid := gen_random_uuid();
    ref jsonb;
    state jsonb;
    definition jsonb := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":true,"show_on_card":false},
        {"type":"number","key":"impact","label":"Impacto","position":1,"width":"full","required":true,"show_on_card":false,
          "formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}],
      "actions":[{"key":"mark","label":"Marcar","requires_target":true}],
      "rule_events":[{"key":"round_started","label":"Rodada iniciada"},{"key":"turn_started","label":"Turno iniciado"}],
      "effects":[
        {"key":"focused","label":"Foco","activate_on":{"event":"custom_event","event_key":"turn_started"},
         "expires_on_event":"round_started","modifier":{"target_key":"strength","amount":2}}
      ]
    }';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'valid combat rule definitions');
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES (system_id,'combat-' || system_id,'Combat rules',owner_id,ARRAY['text','voice']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role)
    VALUES (owner_id,system_id,'owner'),(player_id,system_id,'user')
    ON CONFLICT (user_id,game_system_id) DO UPDATE SET role=excluded.role;
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,status,attributes)
    VALUES (hero,owner_id,system_id,'Hero', 'active','{"strength":10}'),
        (ally,player_id,system_id,'Ally','active','{"strength":10}'),
        (overflow_hero,owner_id,system_id,'Overflow','active','{"strength":9007199254740990}');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES (room_id,system_id,owner_id,'Combat table');
    INSERT INTO public.voice_tables(chat_id,phase) VALUES (room_id,'playing');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES (room_id,'owner',true,true,true), (room_id,'user',true,true,true);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.room_operation('join',room_id,ally,'{}')->>'status' = 'ok', 'player joins the table');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.room_operation('join',room_id,hero,'{}')->>'status' = 'ok', 'owner joins the table');
    state := public.manage_room_encounter(system_id,room_id,'start','{"title":"Turns"}');
    encounter_id := (state #>> '{data,encounter,id}')::uuid;
    PERFORM pg_temp.verify(state #>> '{data,encounter,combat,mode}' = 'free', 'legacy default remains free');
    ref := jsonb_build_object('encounter_id',encounter_id);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'configure_combat',ref ||
        '{"expected_revision":1,"mode":"turns","initiative":"variable"}')->>'status' = 'ok', 'configure turn initiative');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',2,'request_id',gen_random_uuid()))->>'status' = 'participant_unavailable', 'turns need a roster');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'add_participant',ref ||
        jsonb_build_object('expected_revision',2,'character_id',hero))->>'status' = 'ok', 'enroll hero');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'add_participant',ref ||
        jsonb_build_object('expected_revision',3,'character_id',ally))->>'status' = 'ok', 'enroll ally');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'set_initiative',ref ||
        jsonb_build_object('expected_revision',4,'character_id',ally,'score',12))->>'status' = 'ok', 'assign initiative score');
    state := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',5,'request_id',first_advance));
    PERFORM pg_temp.verify(state #> '{data,encounter,combat}' = jsonb_build_object(
        'mode','turns','initiative','variable','round',1,'turn',1,'active_character_id',ally), 'highest initiative starts round');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',5,'request_id',first_advance)) = state, 'replay does not create an extra turn');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'mark',action_request,room_id,ally)->>'status'
        = 'turn_unavailable', 'targeted action is blocked on another character turn');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',6,'request_id',gen_random_uuid()))->>'status' = 'forbidden', 'player cannot advance');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,ally,'mark',action_request,room_id,hero)->>'status'
        = 'ok', 'current participant can execute a targeted action');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'set_initiative',ref ||
        jsonb_build_object('expected_revision',6,'character_id',hero,'score',20))->>'status' = 'ok', 'variable initiative schedules a change');
    state := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',7,'request_id',gen_random_uuid()));
    PERFORM pg_temp.verify(state #>> '{data,encounter,combat,active_character_id}' = hero::text AND
        state #>> '{data,encounter,combat,turn}' = '2', 'mid-round initiative edit preserves the snapshot');
    state := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',8,'request_id',gen_random_uuid()));
    PERFORM pg_temp.verify(state #>> '{data,encounter,combat,active_character_id}' = hero::text AND
        state #>> '{data,encounter,combat,round}' = '2' AND state #>> '{data,encounter,combat,turn}' = '1',
        'round wraps and applies the revised order');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,ally,'mark',action_request,room_id,hero)->>'status'
        = 'ok', 'action replay succeeds after its turn');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'pause',ref || '{"expected_revision":9}')->>'status' = 'ok', 'pause');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',10,'request_id',gen_random_uuid()))->>'status' = 'conflict', 'paused encounter cannot advance');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'end',ref || '{"expected_revision":10}')->>'status' = 'ok', 'end turn encounter');
    state := public.manage_room_encounter(system_id,room_id,'start','{"title":"Rounds"}');
    ref := jsonb_build_object('encounter_id',state #>> '{data,encounter,id}');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'configure_combat',ref ||
        '{"expected_revision":1,"mode":"rounds","initiative":"none"}')->>'status' = 'ok', 'round-only mode');
    state := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',2,'request_id',gen_random_uuid()));
    PERFORM pg_temp.verify(state #> '{data,encounter,combat}' =
        '{"mode":"rounds","initiative":"none","round":1,"turn":0,"active_character_id":null}', 'round-only mode does not assign a turn');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'end',ref || '{"expected_revision":3}')->>'status' = 'ok', 'end round encounter');
    state := public.manage_room_encounter(system_id,room_id,'start','{"title":"Manual turns"}');
    ref := jsonb_build_object('encounter_id',state #>> '{data,encounter,id}');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'configure_combat',ref ||
        '{"expected_revision":1,"mode":"turns","initiative":"none"}')->>'status' = 'ok', 'manual turns');
    PERFORM pg_temp.verify(public.room_operation('join',room_id,overflow_hero,'{}')->>'status' = 'ok', 'admit a second player character');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'add_participant',ref ||
        jsonb_build_object('expected_revision',2,'character_id',hero))->>'status' = 'ok', 'enroll hero in manual turns');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'add_participant',ref ||
        jsonb_build_object('expected_revision',3,'character_id',overflow_hero))->>'status' = 'ok', 'enroll second character');
    state := public.manage_room_encounter(system_id,room_id,'move_participant',ref ||
        jsonb_build_object('expected_revision',4,'character_id',overflow_hero,'direction','up'));
    PERFORM pg_temp.verify(state #>> '{data,encounter,participants,0,character_id}' = overflow_hero::text, 'manual reorder swaps roster positions');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',5,'request_id',gen_random_uuid()))->>'status' = 'formula_error',
        'invalid character calculation rolls back the advance');
    state := public.manage_room_encounter(system_id,room_id,'read','{}');
    PERFORM pg_temp.verify(state #>> '{data,encounter,combat,round}' = '0' AND
        state #>> '{data,encounter,revision}' = '5', 'failed calculation leaves round and revision unchanged');
    RESET ROLE;
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM private.character_rule_events WHERE character_id = overflow_hero),
        'failed turn rolls back the earlier round event');
    PERFORM pg_temp.verify((SELECT count(*) = 2 FROM private.character_rule_events
        WHERE character_id = ally AND event_key = 'round_started'), 'one rule event per round and participant');
    PERFORM pg_temp.verify((SELECT count(*) = 1 FROM private.character_rule_events
        WHERE character_id = ally AND event_key = 'turn_started'), 'turn replay does not apply rules twice');
    PERFORM pg_temp.verify((SELECT NOT active FROM private.character_effect_states WHERE character_id = ally AND effect_key = 'focused'),
        'the next round expires the configured condition');
    PERFORM pg_temp.verify((SELECT active FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'focused'),
        'turn start reactivates the configured condition');
END;
$$;

ROLLBACK;
