BEGIN;

CREATE FUNCTION pg_temp.verify(ok boolean, message text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Entity library: %', message; END IF;
END;
$$;

DO $$
DECLARE
    master_id uuid := gen_random_uuid();
    player_id uuid := gen_random_uuid();
    mod_id uuid := gen_random_uuid();
    outsider_id uuid := gen_random_uuid();
    system_id uuid := gen_random_uuid();
    other_system uuid := gen_random_uuid();
    item_id uuid := gen_random_uuid();
    other_item uuid := gen_random_uuid();
    locality uuid := gen_random_uuid();
    other_locality uuid := gen_random_uuid();
    public_id uuid;
    master_only uuid;
    published uuid;
    later_publication uuid;
    data jsonb;
    input jsonb;
    definition jsonb := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"type":"number","key":"strength","label":"Força","position":0,"width":"full","required":false,"show_on_card":false,"default_value":5}]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":4,"maximum":10,"edit_mode":"system_owner"}],
      "actions":[{"key":"inspect","label":"Inspecionar"}],
      "abilities":[{"key":"tracking","label":"Rastrear","action_keys":["inspect"],"grant_on_creation":false}],
      "effects":[{"key":"focus","label":"Foco"}]}';
BEGIN
    INSERT INTO auth.users(id,email) VALUES
      (master_id,master_id||'@example.invalid'),(player_id,player_id||'@example.invalid'),
      (mod_id,mod_id||'@example.invalid'),(outsider_id,outsider_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
      (system_id,'library-'||system_id,'Library',master_id,ARRAY['text']),
      (other_system,'library-'||other_system,'Other library',outsider_id,ARRAY['text']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES
      (master_id,system_id,'owner'),(player_id,system_id,'user'),(mod_id,system_id,'mod'),(outsider_id,other_system,'owner')
      ON CONFLICT (user_id,game_system_id) DO UPDATE SET role=excluded.role;
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition), (other_system,definition);
    SELECT published_id INTO published FROM private.sheet_editorial_state WHERE game_system_id=system_id;
    INSERT INTO public.items(id,game_system_id,slug,name) VALUES (item_id,system_id,'kit','Kit'),(other_item,other_system,'other-kit','Other kit');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES
      (locality,system_id,master_id,'Hidden locality'),(other_locality,other_system,outsider_id,'Other locality');
    INSERT INTO private.lobby_room_settings(chat_id,kind) VALUES (locality,'locality'),(other_locality,'locality');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES (locality,'user',true,true,true);
    UPDATE private.lobby_room_settings SET is_visible=false WHERE chat_id=locality;
    input := jsonb_build_object(
      'kind','npc','name',' Guide ','description','Public description','private_notes','Private agenda',
      'image_url','https://example.invalid/entity.png','locality_id',locality,'visibility','members','archived',false,
      'profile', jsonb_build_object(
        'attributes','{"strength":6}'::jsonb,'resources','{"energy":7}'::jsonb,'abilities','["tracking"]'::jsonb,'effects','["focus"]'::jsonb,
        'inventory',jsonb_build_array(jsonb_build_object('item_id',item_id,'quantity',2)),
        'rewards',jsonb_build_object('xp',20,'currency',3,'items',jsonb_build_array(jsonb_build_object('item_id',item_id,'quantity',1)))
      )
    );
    PERFORM pg_temp.verify(NOT has_function_privilege('anon','public.manage_entity_library(uuid,text,uuid,jsonb)','EXECUTE'), 'anonymous RPC denied');
    PERFORM pg_temp.verify(NOT has_table_privilege('authenticated','private.entity_templates','SELECT,UPDATE,INSERT,DELETE'), 'direct reads and writes denied');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',master_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'create',NULL,input || jsonb_build_object('locality_id',other_locality))->>'status'
      = 'invalid_reference', 'foreign locality rejected');
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'create',NULL,
      jsonb_set(input,'{profile,inventory,0,item_id}',to_jsonb(other_item)))->>'status' = 'invalid_reference', 'foreign item rejected');
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'create',NULL,
      jsonb_set(input,'{profile,rewards,items,0,item_id}',to_jsonb(other_item)))->>'status' = 'invalid_reference', 'foreign reward rejected');
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'create',NULL,
      jsonb_set(input,'{profile,resources,energy}','11'))->>'status' = 'invalid_reference', 'balance above capacity rejected');
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'create',NULL,
      jsonb_set(input,'{profile,abilities}','["missing"]'))->>'status' = 'invalid_reference', 'unknown ability rejected');
    data := public.manage_entity_library(system_id,'create',NULL,input);
    PERFORM pg_temp.verify(data->>'status' = 'ok' AND data #>> '{data,name}' = 'Guide'
      AND data #>> '{data,sheet_publication_id}' = published::text AND data #> '{data,profile}' = input->'profile',
      'NPC pinned to the published character sheet with reusable configuration');
    public_id := (data #>> '{data,id}')::uuid;
    data := public.manage_entity_library(system_id,'create',NULL,input || '{"kind":"creature","name":"Wolf","visibility":"master"}');
    master_only := (data #>> '{data,id}')::uuid;
    PERFORM pg_temp.verify(data->>'status' = 'ok' AND data #>> '{data,kind}' = 'creature', 'master creates creature');
    data := public.configure_system_storefront(system_id,'store',jsonb_build_object('id',null,'name','Feira','description','',
      'location_id',locality,'access','members','active',true,'expected_revision',0,'merchant','Guide'));
    PERFORM pg_temp.verify(data->>'status'='ok' AND public.read_system_storefronts(system_id)#>>'{stores,0,merchant}'='Guide','public merchant at this chat '||data::text);
    data := public.configure_system_storefront(system_id,'store',jsonb_build_object('id',null,'name','Outra','description','',
      'location_id',locality,'access','members','active',true,'expected_revision',0,'merchant','Wolf'));
    PERFORM pg_temp.verify(data->>'status'='invalid_input','a private creature cannot appear as a merchant');
    data := public.manage_entity_library(system_id,'list',NULL,'{}');
    PERFORM pg_temp.verify(jsonb_array_length(data #> '{data,entries}') = 2
      AND data #>> '{data,entries,0,private_notes}' = 'Private agenda'
      AND data #>> '{data,entries,0,locality_id}' = locality::text, 'master projection includes notes and hidden locality');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    data := public.manage_entity_library(system_id,'list',NULL,'{}');
    PERFORM pg_temp.verify(data #> '{data,entries}' = jsonb_build_array(jsonb_build_object(
      'id',public_id,'kind','npc','name','Guide','description','Public description','image_url','https://example.invalid/entity.png','locality_id',NULL
    )) AND data #>> '{data,can_manage}' = 'false' AND NOT (data->'data' ? 'localities'),
      'member receives only the public projection without hidden location, sheet or private notes');
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'update',master_only,input||'{"expected_revision":1}')->>'status'
      = 'forbidden', 'player cannot edit even when supplying a valid revision');
    PERFORM set_config('request.jwt.claim.sub',mod_id::text,true);
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'create',NULL,input)->>'status' = 'forbidden', 'room moderator cannot edit the library');
    PERFORM set_config('request.jwt.claim.sub',outsider_id::text,true);
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'list',NULL,'{}')->>'status' = 'forbidden', 'other system owner cannot read entries');
    PERFORM pg_temp.verify(public.manage_entity_library(other_system,'update',public_id,
      input||'{"expected_revision":1,"locality_id":null}')->>'status' = 'not_found', 'foreign entry cannot be changed using another system');

    RESET ROLE;
    INSERT INTO private.sheet_publications(game_system_id, revision, definition)
    VALUES (system_id, 2, definition) RETURNING id INTO later_publication;
    UPDATE private.sheet_editorial_state SET published_id = later_publication WHERE game_system_id = system_id;
    PERFORM set_config('request.jwt.claim.sub',master_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'update',public_id,input||'{"expected_revision":2}')->>'status'
      = 'conflict', 'stale model revision rejected');
    data := public.manage_entity_library(system_id,'update',public_id,input||'{"expected_revision":1,"archived":true}');
    PERFORM pg_temp.verify(data #>> '{data,revision}' = '2' AND data #>> '{data,sheet_publication_id}' = published::text,
      'authorized archival advances the revision and preserves its original publication');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.manage_entity_library(system_id,'list',NULL,'{}') #> '{data,entries}' = '[]', 'archived model hidden');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*) = 3 FROM private.system_administration_events e
      WHERE e.resource_id IN (public_id,master_only) AND e.action IN ('create_entity_template','update_entity_template')),
      'creation and changes are audited');
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM private.system_administration_events e
      WHERE e.resource_id IN (public_id,master_only) AND e.changes::text LIKE '%Private agenda%'), 'audit does not record private content');
END;
$$;

ROLLBACK;
