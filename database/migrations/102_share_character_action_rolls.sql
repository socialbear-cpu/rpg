BEGIN;

CREATE TABLE private.character_action_roll_shares (
    table_id UUID NOT NULL REFERENCES public.voice_tables(chat_id) ON DELETE CASCADE,
    character_id UUID NOT NULL,
    request_id UUID NOT NULL,
    message_id UUID UNIQUE REFERENCES public.messages(id) ON DELETE SET NULL,
    PRIMARY KEY (table_id, character_id, request_id),
    FOREIGN KEY (character_id, request_id)
        REFERENCES private.character_sheet_action_executions(character_id, request_id) ON DELETE CASCADE
);
CREATE INDEX character_action_roll_shares_execution ON private.character_action_roll_shares(character_id, request_id);
ALTER TABLE private.character_action_roll_shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_action_roll_shares FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.share_character_action_roll(p_system UUID, p_character UUID, p_table UUID, p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.voice_lobby_user_id();
    table_phase TEXT;
    table_status TEXT;
    definition JSONB;
    action_key TEXT;
    action_label TEXT;
    roll JSONB;
    message_id UUID;
    dice_text TEXT;
    kept_text TEXT;
    critical_text TEXT;
    content TEXT;
    posted JSONB;
BEGIN
    IF actor IS NULL OR NOT private.voice_system_member(p_system) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    IF p_request IS NULL THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;

    SELECT publication.definition INTO definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system
      AND character.user_id = actor AND character.status = 'active';
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    -- Use the same room lock as voice membership changes, chat writes and session closure.
    SELECT voice.phase, room.status INTO table_phase, table_status
    FROM public.chats room JOIN public.voice_tables voice ON voice.chat_id = room.id
    WHERE room.id = p_table AND room.game_system_id = p_system
    FOR UPDATE OF room;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
    IF table_phase = 'closed' OR table_status <> 'active'
        OR NOT private.chat_permission(p_table, 'view')
        OR NOT private.chat_permission(p_table, 'write')
        OR NOT EXISTS (SELECT 1 FROM public.chat_members WHERE chat_id = p_table AND character_id = p_character) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;

    SELECT share.message_id INTO message_id FROM private.character_action_roll_shares share
    WHERE share.table_id = p_table AND share.character_id = p_character AND share.request_id = p_request;
    IF FOUND THEN
        IF message_id IS NULL THEN RETURN jsonb_build_object('status', 'removed'); END IF;
        RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('message_id', message_id));
    END IF;

    SELECT execution.action_key, execution.roll_result INTO action_key, roll
    FROM private.character_sheet_action_executions execution
    WHERE execution.character_id = p_character AND execution.request_id = p_request AND execution.roll_result IS NOT NULL;
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
    SELECT regexp_replace(btrim(action->>'label'), '[[:space:]]+', ' ', 'g') INTO action_label
    FROM jsonb_array_elements(definition->'actions') action WHERE action->>'key' = action_key;
    SELECT string_agg(
        CASE WHEN roll->'replacements'->>(position::integer - 1) IS NULL THEN value
            ELSE value || ' → ' || (roll->'replacements'->>(position::integer - 1)) END,
        ', ' ORDER BY position)
    INTO dice_text FROM jsonb_array_elements_text(roll->'rolls') WITH ORDINALITY die(value, position);
    SELECT string_agg(value, ', ' ORDER BY position) INTO kept_text
    FROM jsonb_array_elements_text(roll->'kept') WITH ORDINALITY die(value, position);
    critical_text := CASE roll->>'critical_result'
        WHEN 'success' THEN ' · Sucesso crítico'
        WHEN 'failure' THEN ' · Falha crítica'
        WHEN 'both' THEN ' · Sucesso crítico e falha crítica'
        ELSE '' END;
    content := format('🎲 %s · %sd%s · Dados %s%s%s%s · Total %s%s',
        COALESCE(action_label, action_key), roll->>'quantity', roll->>'faces', dice_text,
        CASE WHEN kept_text IS NOT NULL THEN ' · Mantidos ' || kept_text ELSE '' END,
        CASE WHEN (roll->>'modifier')::integer <> 0 THEN ' · Modificador ' || (roll->>'modifier') ELSE '' END,
        CASE WHEN roll ? 'attribute_modifier' THEN ' · Atributo ' || (roll->>'attribute_modifier') ELSE '' END,
        roll->>'total', critical_text);

    posted := public.room_operation('send', p_table, p_character, jsonb_build_object('content', content));
    IF posted->>'status' IS DISTINCT FROM 'ok' THEN
        RETURN jsonb_build_object('status', CASE posted->>'status'
            WHEN 'invalid_character' THEN 'not_found' WHEN 'not_found' THEN 'not_found'
            WHEN 'forbidden' THEN 'forbidden' ELSE 'invalid_input' END);
    END IF;
    message_id := (posted#>>'{message,id}')::uuid;
    INSERT INTO private.character_action_roll_shares(table_id, character_id, request_id, message_id)
    VALUES (p_table, p_character, p_request, message_id);
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('message_id', message_id));
END;
$$;

REVOKE ALL ON FUNCTION public.share_character_action_roll(UUID, UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.share_character_action_roll(UUID, UUID, UUID, UUID) TO authenticated;

COMMIT;
