-- Retain existing narration in the feed. No session state may block chat writes.
DROP TRIGGER check_master_session ON public.messages;
DROP FUNCTION private.master_session_guard();
DROP FUNCTION public.master_lobby(uuid,jsonb);
DROP FUNCTION private.master_lobby(uuid,jsonb);

CREATE OR REPLACE FUNCTION public.room_operation(p_action text,p_chat uuid,p_character uuid DEFAULT NULL,p_payload jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_action='messages' THEN RETURN private.lobby_feed(p_chat,p_character); END IF;
 RETURN private.room_operation(p_action,p_chat,p_character,p_payload);
END $$;

CREATE FUNCTION private.owner_chat_tools(p_chat uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE action text:=p_input->>'action'; matches jsonb;
BEGIN
 -- Reuse the active system owner check and chat lock from command management.
 IF private.manage_chat_commands(p_chat,'{"action":"list"}')->>'status' IS DISTINCT FROM 'ok'
    OR NOT private.chat_permission(p_chat,'view')
    OR EXISTS(SELECT FROM private.lobby_room_settings WHERE chat_id=p_chat AND is_archived)
    OR EXISTS(SELECT FROM private.duel_arenas WHERE arena=p_chat)
    OR EXISTS(SELECT FROM private.team_arenas WHERE arena=p_chat)
 THEN RETURN '{"status":"forbidden"}'; END IF;
 IF action IS NULL OR action NOT IN ('read','presentation','arbitrate') THEN RETURN '{"status":"invalid_input"}'; END IF;
 IF action='presentation' THEN
  IF NOT private.chat_permission(p_chat,'write') THEN RETURN '{"status":"forbidden"}'; END IF;
  PERFORM private.system_lobby_consume_quota('mutations');
  INSERT INTO private.chat_presentation VALUES(p_chat,p_input->>'theme',btrim(p_input->>'rules'),btrim(p_input->>'notice'))
  ON CONFLICT(chat_id) DO UPDATE SET theme=excluded.theme,rules=excluded.rules,notice=excluded.notice;
 END IF;
 matches:=private.master_matches(p_chat,p_input);
 RETURN jsonb_build_object('status','ok','matches',matches,'presentation',
  coalesce((SELECT to_jsonb(p)-'chat_id' FROM private.chat_presentation p WHERE p.chat_id=p_chat),
   '{"theme":"night","rules":"","notice":""}'));
EXCEPTION
 WHEN no_data_found OR invalid_text_representation OR check_violation OR not_null_violation THEN RETURN '{"status":"invalid_input"}';
 WHEN raise_exception THEN RETURN jsonb_build_object('status',CASE SQLERRM WHEN 'match_closed' THEN 'match_closed' ELSE 'forbidden' END);
END $$;
CREATE FUNCTION public.owner_chat_tools(p_chat uuid,p_input jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.owner_chat_tools(p_chat,p_input) $$;
REVOKE ALL ON FUNCTION private.owner_chat_tools(uuid,jsonb),public.owner_chat_tools(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.owner_chat_tools(uuid,jsonb),public.owner_chat_tools(uuid,jsonb) TO authenticated;
