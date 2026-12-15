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
    owner_hero UUID := gen_random_uuid();
    player_hero UUID := gen_random_uuid();
    table_id UUID;
    other_system UUID := gen_random_uuid();
    foreign_table UUID := gen_random_uuid();
    command UUID := gen_random_uuid();
    free_command UUID := gen_random_uuid();
    sent_message UUID;
    roll JSONB;
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[{"key":"dash","label":"Investida","resource_key":"energy","roll":{"faces":6,"quantity":2,"modifier":-1,
        "reroll":{"direction":"at_or_below","threshold":6},"keep":{"mode":"highest","count":1},
        "critical":{"success_at_or_above":1},"difficulty":12}},
        {"key":"observe","label":"Observar"}]}';
BEGIN
    PERFORM pg_temp.verify(NOT has_function_privilege('anon','public.share_character_action_roll(uuid,uuid,uuid,uuid)','EXECUTE'),
        'Anonymous sharing was allowed');
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES (system_id,'action-voice-' || system_id,'Voice play',owner_id,ARRAY['voice']),
           (other_system,'action-other-' || other_system,'Another system',owner_id,ARRAY['voice']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role)
    VALUES (player_id,system_id,'user') ON CONFLICT DO NOTHING;
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (owner_hero,owner_id,system_id,'Owner','{}'), (player_hero,player_id,system_id,'Player','{}');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES (foreign_table,other_system,owner_id,'Foreign');
    INSERT INTO public.voice_tables(chat_id) VALUES (foreign_table);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    table_id := (public.voice_lobby('create',system_id,owner_hero,NULL,'{"name":"Mesa","max_players":4}')#>>'{table,chat,id}')::uuid;
    PERFORM pg_temp.verify(table_id IS NOT NULL, 'Voice table creation failed');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    roll := public.execute_character_sheet_action(system_id,player_hero,'dash',command)#>'{data,roll}';
    PERFORM pg_temp.verify(roll IS NOT NULL, 'The private roll was not recorded');
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,table_id,command)->>'status' = 'forbidden',
        'A spectator was allowed to publish');
    PERFORM pg_temp.verify(public.voice_lobby('join',system_id,player_hero,table_id)->>'status' = 'ok', 'Player could not join');
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,foreign_table,command)->>'status' = 'not_found',
        'The roll was shared across systems');
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,player_hero,'observe',free_command)->>'status' = 'ok',
        'The action without dice failed');
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,table_id,free_command)->>'status' = 'not_found',
        'An execution without dice was shared');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,table_id,command)->>'status' = 'not_found',
        'The system owner acted as another player');
    PERFORM pg_temp.verify(public.voice_lobby('configure',system_id,owner_hero,table_id,'{"phase":"closed"}')->>'status' = 'ok',
        'Could not close the table');
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,table_id,command)->>'status' = 'forbidden',
        'A closed table accepted the share');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.verify(public.voice_lobby('configure',system_id,owner_hero,table_id,'{"phase":"playing"}')->>'status' = 'ok',
        'Could not reopen the table');
    RESET ROLE;
    UPDATE public.chat_role_permissions SET can_write = false WHERE chat_id = table_id AND role = 'user';
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,table_id,command)->>'status' = 'forbidden',
        'A read-only member was allowed to publish');
    RESET ROLE;
    UPDATE public.chat_role_permissions SET can_write = true WHERE chat_id = table_id AND role = 'user';

    SET LOCAL ROLE authenticated;
    result := public.share_character_action_roll(system_id,player_hero,table_id,command);
    sent_message := (result#>>'{data,message_id}')::uuid;
    PERFORM pg_temp.verify(sent_message IS NOT NULL AND public.share_character_action_roll(system_id,player_hero,table_id,command) = result,
        'The share was rejected or produced duplicate message IDs');
    RESET ROLE;
    PERFORM pg_temp.verify(
        (SELECT count(*) = 1 AND bool_and(id = sent_message AND character_id = player_hero
             AND content LIKE '🎲 Investida% · Total ' || (roll->>'total') || ' · Falha (dificuldade 12) · Sucesso crítico'
             AND content LIKE '% → % · Mantidos %')
            FROM public.messages WHERE chat_id = table_id)
        AND (SELECT current_value = 2 FROM private.character_resources WHERE character_id = player_hero AND resource_key = 'energy')
        AND (SELECT roll_result = roll FROM private.character_sheet_action_executions
            WHERE character_id = player_hero AND request_id = command), 'Chat did not use the original roll and debit');

    DELETE FROM public.messages WHERE id = sent_message;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.share_character_action_roll(system_id,player_hero,table_id,command)->>'status' = 'removed',
        'A replay restored a removed share');
    RESET ROLE;
    PERFORM pg_temp.verify(NOT EXISTS (SELECT 1 FROM public.messages WHERE chat_id = table_id),
        'The removed message was recreated');
END;
$$;

ROLLBACK;
