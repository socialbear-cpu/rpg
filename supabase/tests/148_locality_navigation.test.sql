BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Locality navigation: %',label; END IF;
END;
$$;

CREATE FUNCTION pg_temp.make_room(world UUID,label TEXT) RETURNS UUID LANGUAGE sql AS $$
    SELECT (public.system_administration('save_location',world,NULL,jsonb_build_object(
        'name',label,'description',null,'kind','locality','max_players',4,
        'sort_order',0,'featured',false,'is_visible',true,'image_path',null,'users','[]'::jsonb,
        'roles','[{"role":"owner","view":true,"enter":true,"write":true},{"role":"mod","view":true,"enter":true,"write":true},{"role":"user","view":true,"enter":true,"write":true}]'::jsonb
    )) #>> '{data,location_id}')::uuid;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    world UUID := gen_random_uuid();
    other_world UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    owner_hero UUID := gen_random_uuid();
    square UUID;
    pass UUID;
    refuge UUID;
    foreign_room UUID;
    invitation UUID;
    map JSONB;
    draft JSONB := '{"parent_id":null,"secret":false,"minimum_level":null,"entry_mode":"free",
        "map_x":20,"map_y":50,"connections":[],"expected_revision":0}';
    pass_draft JSONB;
BEGIN
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id||'@example.invalid'),(player_id,player_id||'@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
        (world,'navigation-'||world,'Navigation world',owner_id,ARRAY['text']),
        (other_world,'navigation-'||other_world,'Other world',owner_id,ARRAY['text']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES (player_id,world,'user');
    INSERT INTO public.characters(id,user_id,game_system_id,character_name)
    VALUES(hero,player_id,world,'Scout'),(owner_hero,owner_id,world,'Guide');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    square := pg_temp.make_room(world,'Square');
    pass := pg_temp.make_room(world,'Mountain pass');
    refuge := pg_temp.make_room(world,'Secret refuge');
    foreign_room := pg_temp.make_room(other_world,'Foreign room');
    PERFORM pg_temp.expect(square IS NOT NULL AND pass IS NOT NULL AND refuge IS NOT NULL AND foreign_room IS NOT NULL,
        'existing room administration creates all fixtures');
    pass_draft := draft||jsonb_build_object('parent_id',square,'entry_mode','connected','minimum_level',2,'map_x',80);
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft||jsonb_build_object('parent_id',foreign_room))->>'status'='not_found',
        'parent cannot cross systems');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft||jsonb_build_object('connections',jsonb_build_array(foreign_room)))->>'status'='not_found',
        'route cannot cross systems');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft||jsonb_build_object('connections',jsonb_build_array(square)))->>'status'='invalid_input',
        'self-loop rejected');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft||jsonb_build_object('connections',jsonb_build_array(pass,pass,refuge)))->>'revision'='1',
        'owner sets map point and directed routes');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,pass,pass_draft)->>'status'='ok','owner configures sublocality');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,refuge,draft||jsonb_build_object('parent_id',square,'secret',true))->>'status'='ok',
        'owner configures secret sublocality');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft||jsonb_build_object('parent_id',pass,'expected_revision',1))->>'status'='cycle',
        'ancestry cycle rejected');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft)->>'status'='conflict','stale save rejected');
    map := public.read_locality_navigation(world);
    PERFORM pg_temp.expect(jsonb_array_length(map->'rooms')=3 AND EXISTS(
        SELECT FROM jsonb_array_elements(map->'rooms') room WHERE room->>'id'=square::TEXT AND room->>'map_x'='20'
        AND jsonb_array_length(room->'connections')=2
    ),'owner map includes the secret and deduplicates outgoing routes');

    RESET ROLE;
    INSERT INTO public.rpg_invitations(inviter_user_id,invitee_user_id,game_system_id,chat_id,status)
    VALUES(owner_id,player_id,world,refuge,'pending_recipient') RETURNING id INTO invitation;
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_locality_navigation(world)->>'status'='forbidden','player cannot read owner map');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft)->>'status'='forbidden','player cannot edit graph');
    PERFORM pg_temp.expect(public.move_character_locality(world,owner_hero,square)->>'status'='not_found','player cannot move another character');
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,foreign_room)->>'status'='not_found','no movement across systems');
    map := public.read_locality_navigation(world,hero);
    PERFORM pg_temp.expect(jsonb_array_length(map->'rooms')=2 AND map::TEXT NOT LIKE '%'||refuge::TEXT||'%'
        AND map::TEXT NOT LIKE '%Secret refuge%' AND EXISTS (
            SELECT FROM jsonb_array_elements(map->'rooms') room WHERE room->>'id'=pass::TEXT AND room->>'parent_id'=square::TEXT
        ),'player sees visible hierarchy and no secret names, IDs or routes');
    PERFORM pg_temp.expect(NOT EXISTS(SELECT FROM public.chats WHERE id=refuge)
        AND public.system_lobby('lobby',world,hero)::TEXT NOT LIKE '%'||refuge::TEXT||'%',
        'raw chat and unified lobby hide secret rooms');
    PERFORM pg_temp.expect(NOT EXISTS(SELECT FROM public.rpg_invitations WHERE id=invitation)
        AND public.list_my_social_invitations()::TEXT NOT LIKE '%'||refuge::TEXT||'%'
        AND public.respond_rpg_invitation(invitation,'accept',hero)->>'status'='not_found',
        'old invitation cannot disclose or grant a secret locality');
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,refuge)->>'status'='not_found','secret move hides existence');
    PERFORM pg_temp.expect(public.room_operation('join',pass,hero)->>'status'='forbidden'
        AND public.move_character_locality(world,hero,pass)->>'status'='level_required','level applies to legacy and map entry');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.save_locality_navigation(world,pass,pass_draft||'{"minimum_level":1,"expected_revision":1}')->>'status'='ok',
        'owner adjusts minimum level');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,pass)->>'status'='route_required'
        AND public.room_operation('join',pass,hero)->>'status'='forbidden','connected room requires a starting route from either entry point');
    PERFORM pg_temp.expect(public.room_operation('join',square,hero)->>'status'='ok','ordinary join succeeds');
    PERFORM pg_temp.expect(public.read_locality_navigation(world,hero)->>'current_room_id'=square::TEXT,'ordinary join saves position');
    PERFORM pg_temp.expect(public.move_character_locality(world,hero,pass)->>'status'='ok','directed route permits map travel');
    PERFORM pg_temp.expect(public.read_locality_navigation(world,hero)->>'current_room_id'=pass::TEXT,'map travel saves arrival');
    PERFORM pg_temp.expect(public.room_operation('join',square,hero)->>'status'='ok','ordinary repeat entry succeeds');
    PERFORM pg_temp.expect(public.read_locality_navigation(world,hero)->>'current_room_id'=square::TEXT,'ordinary repeat entry also updates position');

    RESET ROLE;
    INSERT INTO public.chat_user_permissions(chat_id,user_id,can_view,can_enter) VALUES(refuge,player_id,true,false);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.read_locality_navigation(world,hero)::TEXT LIKE '%Secret refuge%'
        AND public.list_my_social_invitations()::TEXT LIKE '%Secret refuge%'
        AND public.move_character_locality(world,hero,refuge)->>'status'='forbidden',
        'explicit viewer can discover a secret room while entry still requires permission');
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.system_administration('archive_location',world,square)->>'status'='ok',
        'room can be archived with navigation history');
    PERFORM pg_temp.expect(public.save_locality_navigation(world,square,draft||'{"expected_revision":1}'::jsonb)->>'status'='archived',
        'a pending map edit cannot change a room archived without changing its revision');
    PERFORM pg_temp.expect(public.read_locality_navigation(world,NULL)->'rooms' @>
        jsonb_build_array(jsonb_build_object('id',square,'archived',true,'revision',1,'connections',jsonb_build_array(pass))),
        'archive rejection leaves the navigation revision unchanged');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    map := public.read_locality_navigation(world,hero);
    PERFORM pg_temp.expect(map->>'current_room_id' IS NULL AND map::TEXT NOT LIKE '%'||square::TEXT||'%'
        AND public.move_character_locality(world,hero,pass)->>'status'='route_required','archive hides position and disables outgoing routes');
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.system_administration('restore_location',world,square)->>'status'='ok','room can be restored');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_locality_navigation(world,hero)->>'current_room_id'=square::TEXT
        AND public.move_character_locality(world,hero,pass)->>'status'='ok','restoration recovers position and routes');
END;
$$;

ROLLBACK;
SELECT 'Locality navigation assertions passed; fixtures rolled back' AS verification;
