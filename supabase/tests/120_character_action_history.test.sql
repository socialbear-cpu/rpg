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
    player UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    neighbor UUID := gen_random_uuid();
    command UUID := gen_random_uuid();
    foreign_receipt UUID := gen_random_uuid();
    cursor_id UUID;
    executed JSONB;
    first_page JSONB;
    second_page JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[]}],
      "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":5,"maximum":10,"edit_mode":"player","spend_amount":3}],
      "actions":[
        {"key":"dash","label":"Investida","resource_key":"energy","roll":{"faces":6,"quantity":2,"modifier":0,
          "critical":{"success_at_or_above":1},"reroll":{"direction":"at_or_below","threshold":6}}},
        {"key":"observe","label":"Observar"}
      ]}';
BEGIN
    PERFORM pg_temp.verify(NOT has_function_privilege('anon','public.list_character_sheet_actions(uuid,uuid,uuid)','EXECUTE'),
        'Anonymous users can read history');
    PERFORM pg_temp.verify(NOT has_table_privilege('authenticated','private.character_sheet_action_executions','SELECT'),
        'Authenticated users can read receipts directly');
    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player,player || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES (system_id,'action-history-' || system_id,'Action history',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes)
    VALUES (hero,player,system_id,'Hero','{}'), (neighbor,player,system_id,'Neighbor','{}');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.list_character_sheet_actions(system_id,hero)->>'status' = 'not_found',
        'The system owner read another player character history');
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM pg_temp.verify(public.list_character_sheet_actions(system_id,hero)->'data'
        = '{"executions":[],"next_cursor":null}', 'The empty history has an invalid shape');
    executed := public.execute_character_sheet_action(system_id,hero,'dash',command)->'data';
    PERFORM pg_temp.verify(public.execute_character_sheet_action(system_id,hero,'dash',command)->'data' = executed,
        'A repeated execution changed its result');
    RESET ROLE;

    -- Seed older executions at the same instant to exercise the tie breaker across pages.
    INSERT INTO private.character_sheet_action_executions(character_id,request_id,action_key,cost,executed_at)
    SELECT hero, ('30000000-0000-4000-8000-0000000000' || lpad(value::text,2,'0'))::uuid, 'observe', 0, '2020-01-01 UTC'
    FROM generate_series(1,25) value;
    INSERT INTO private.character_sheet_action_executions(character_id,request_id,action_key,cost)
    VALUES (neighbor,foreign_receipt,'observe',0);

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.list_character_sheet_actions(system_id,hero,foreign_receipt)->>'status' = 'invalid_input',
        'Another character receipt was accepted as a cursor');
    first_page := public.list_character_sheet_actions(system_id,hero)->'data';
    cursor_id := (first_page->>'next_cursor')::uuid;
    PERFORM pg_temp.verify(jsonb_array_length(first_page->'executions') = 20
        AND first_page#>>'{executions,0,request_id}' = command::text
        AND first_page#>'{executions,0,roll}' = executed->'roll'
        AND cursor_id = '30000000-0000-4000-8000-000000000007',
        'History did not preserve the saved roll or stable page boundary');
    RESET ROLE;
    INSERT INTO private.character_sheet_action_executions(character_id,request_id,action_key,cost,executed_at)
    VALUES (hero,gen_random_uuid(),'observe',0,clock_timestamp() + interval '1 hour');

    SET LOCAL ROLE authenticated;
    second_page := public.list_character_sheet_actions(system_id,hero,cursor_id)->'data';
    PERFORM pg_temp.verify(second_page->'next_cursor' = 'null'::jsonb AND jsonb_array_length(second_page->'executions') = 6
        AND second_page#>>'{executions,0,request_id}' = '30000000-0000-4000-8000-000000000006'
        AND second_page#>>'{executions,5,request_id}' = '30000000-0000-4000-8000-000000000001'
        AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(first_page->'executions') first_entry
            JOIN jsonb_array_elements(second_page->'executions') second_entry
            ON first_entry->>'request_id' = second_entry->>'request_id'
        ), 'Loading a later page duplicated or skipped a tied execution after a new write');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT count(*) = 27 FROM private.character_sheet_action_executions WHERE character_id = hero),
        'Listing or retrying added an unexpected execution');
END;
$$;

ROLLBACK;
