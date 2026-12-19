BEGIN;

CREATE FUNCTION pg_temp.verify(ok boolean, message text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Encounter entity: %', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id uuid := gen_random_uuid();
    player_id uuid := gen_random_uuid();
    mod_id uuid := gen_random_uuid();
    system_id uuid := gen_random_uuid();
    room_id uuid := gen_random_uuid();
    other_room uuid := gen_random_uuid();
    hero uuid := gen_random_uuid();
    model uuid;
    hidden_model uuid;
    encounter_id uuid;
    other_encounter uuid;
    first_id uuid;
    second_id uuid;
    copy_id uuid;
    hidden_id uuid;
    ref jsonb;
    data jsonb;
    template_input jsonb := '{
      "kind":"creature","name":"Guardião","description":"Vigia a passagem.","private_notes":"Chave escondida",
      "image_url":null,"locality_id":null,"visibility":"members","archived":false,
      "profile":{"attributes":{"strength":5},"resources":{"energy":4},"effects":["focus"],"rewards":{"xp":8}}
    }';
    definition jsonb := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":false,"show_on_card":false,"default_value":5},
        {"type":"number","key":"impact","label":"Impacto","position":1,"width":"full","required":false,"show_on_card":false,
         "formula":{"kind":"modifier","reference":"effective","key":"strength"}}]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":4,"maximum":10,"edit_mode":"system_owner"}],
      "effects":[{"key":"focus","label":"Foco","modifier":{"target_key":"strength","amount":2}}]
    }';
BEGIN
    INSERT INTO auth.users(id,email) VALUES
      (owner_id,owner_id||'@example.invalid'),(player_id,player_id||'@example.invalid'),(mod_id,mod_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
      (system_id,'instances-'||system_id,'Instances',owner_id,ARRAY['text']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
      (owner_id,system_id,'owner'),(player_id,system_id,'user'),(mod_id,system_id,'mod')
      ON CONFLICT (user_id,game_system_id) DO UPDATE SET role=excluded.role;
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,status,attributes)
    VALUES (hero,player_id,system_id,'Hero','active','{"strength":5}');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES
      (room_id,system_id,owner_id,'Room'),(other_room,system_id,owner_id,'Other room');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES (room_id,'user',true,true,true);

    PERFORM pg_temp.verify(NOT has_table_privilege('authenticated','private.entity_instances','SELECT,INSERT,UPDATE,DELETE'),
        'direct state access denied');
    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.room_operation('join',room_id,hero,'{}')->>'status' = 'ok', 'player can enter room');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);

    model := (public.manage_entity_library(system_id,'create',NULL,template_input) #>> '{data,id}')::uuid;
    hidden_model := (public.manage_entity_library(system_id,'create',NULL,
        template_input || '{"name":"Sombra privada","visibility":"master"}') #>> '{data,id}')::uuid;
    encounter_id := (public.manage_room_encounter(system_id,room_id,'start','{"title":"Passagem"}') #>> '{data,encounter,id}')::uuid;
    other_encounter := (public.manage_room_encounter(system_id,other_room,'start','{"title":"Outra sala"}') #>> '{data,encounter,id}')::uuid;
    ref := jsonb_build_object('encounter_id',encounter_id);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'configure_combat',ref ||
        '{"expected_revision":1,"mode":"turns","initiative":"none"}')->>'status' = 'ok', 'configure its combat');
    data := public.manage_room_encounter(system_id,room_id,'spawn_entities',ref ||
        jsonb_build_object('expected_revision',2,'template_id',model,'count',2));
    PERFORM pg_temp.verify(data->>'status' = 'ok' AND jsonb_array_length(data #> '{data,encounter,entities}') = 2
        AND data #>> '{data,encounter,entities,0,state,attributes,impact}' = '7', 'two copies use the sheet and active-condition engine');
    first_id := (data #>> '{data,encounter,entities,0,id}')::uuid;
    second_id := (data #>> '{data,encounter,entities,1,id}')::uuid;
    PERFORM pg_temp.verify(first_id <> second_id, 'two identities from one template');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'spawn_entities',ref ||
        jsonb_build_object('expected_revision',2,'template_id',model,'count',2))->>'status' = 'conflict', 'stale batch cannot create duplicates');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,other_room,'archive_entity',
        jsonb_build_object('encounter_id',other_encounter,'entity_id',first_id,'expected_revision',1))->>'status' = 'entity_unavailable',
        'entity from another encounter cannot be edited');

    data := public.manage_room_encounter(system_id,room_id,'update_entity',ref || jsonb_build_object(
        'expected_revision',3,'entity_id',first_id,'name','Guardião cansado','initiative',NULL,
        'profile',jsonb_set(jsonb_set(template_input->'profile','{resources,energy}','1'),'{effects}','[]')
    ));
    PERFORM pg_temp.verify(data #>> '{data,encounter,revision}' = '4'
        AND data #>> '{data,encounter,entities,0,state,resources,energy,current}' = '1'
        AND data #>> '{data,encounter,entities,0,state,attributes,impact}' = '5'
        AND data #>> '{data,encounter,entities,1,state,resources,energy,current}' = '4'
        AND data #>> '{data,encounter,entities,1,state,attributes,impact}' = '7',
        'changing one instance leaves the other resources and effects intact');
    data := public.manage_room_encounter(system_id,room_id,'duplicate_entity',ref ||
        jsonb_build_object('expected_revision',4,'entity_id',first_id));
    copy_id := (data #>> '{data,encounter,entities,2,id}')::uuid;
    PERFORM pg_temp.verify(copy_id <> first_id AND data #>> '{data,encounter,entities,2,state,resources,energy,current}' = '1',
        'duplicate starts with its source state under its own identity');
    data := public.manage_room_encounter(system_id,room_id,'spawn_entities',ref ||
        jsonb_build_object('expected_revision',5,'template_id',hidden_model,'count',1));
    hidden_id := (data #>> '{data,encounter,entities,3,id}')::uuid;
    PERFORM pg_temp.verify(data #>> '{data,encounter,entities,3,name}' = 'Sombra privada', 'master sees private entity');
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'update',model,
        template_input||'{"name":"Novo modelo","expected_revision":1,"archived":true}')->>'status' = 'ok',
        'template can be revised after instantiation');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'spawn_entities',ref ||
        jsonb_build_object('expected_revision',6,'template_id',model,'count',1))->>'status' = 'entity_unavailable',
        'archived template cannot spawn');
    PERFORM set_config('request.jwt.claim.sub',mod_id::text,true);
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'archive_entity',ref ||
        jsonb_build_object('expected_revision',6,'entity_id',first_id))->>'status' = 'forbidden',
        'room moderation does not grant access to template and instance management');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    data := public.manage_room_encounter(system_id,room_id,'read','{}');
    PERFORM pg_temp.verify(jsonb_array_length(data #> '{data,encounter,entities}') = 3
        AND data #>> '{data,encounter,entities,1,name}' = 'Guardião'
        AND data::text NOT LIKE '%Sombra privada%' AND data::text NOT LIKE '%Chave escondida%'
        AND NOT (data #> '{data,encounter,entities,0}' ?| ARRAY['profile','state','template_id'])
        AND NOT (data->'data' ? 'entity_models') AND data::text NOT LIKE '%spawn_entities%',
        'player projection hides private actors, state, model IDs and management history');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    data := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',6,'request_id',gen_random_uuid()));
    PERFORM pg_temp.verify(data #>> '{data,encounter,active_entity}' = first_id::text, 'first instance can act in the combat order');
    PERFORM pg_temp.verify(public.manage_room_encounter(system_id,room_id,'archive_entity',ref ||
        jsonb_build_object('expected_revision',7,'entity_id',copy_id)) #>> '{data,encounter,revision}' = '8', 'archive the future turn');
    data := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',8,'request_id',gen_random_uuid()));
    PERFORM pg_temp.verify(data #>> '{data,encounter,active_entity}' = second_id::text, 'next available instance receives its own turn');
    data := public.manage_room_encounter(system_id,room_id,'advance_combat',ref ||
        jsonb_build_object('expected_revision',9,'request_id',gen_random_uuid()));
    PERFORM pg_temp.verify(data #>> '{data,encounter,active_entity}' = hidden_id::text, 'archived instance is skipped');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    data := public.manage_room_encounter(system_id,room_id,'read','{}');
    PERFORM pg_temp.verify(data #>> '{data,encounter,active_entity}' IS NULL AND jsonb_array_length(data #> '{data,encounter,entities}') = 2,
        'private active identity and archived instance remain hidden');
    RESET ROLE;
END;
$$;

ROLLBACK;
