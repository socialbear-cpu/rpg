BEGIN;

CREATE TABLE private.room_encounters (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
    title text NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    ended_at timestamptz,
    CHECK ((status = 'ended') = (ended_at IS NOT NULL))
);
CREATE UNIQUE INDEX room_encounters_one_open ON private.room_encounters(chat_id) WHERE status <> 'ended';
CREATE INDEX room_encounters_by_room ON private.room_encounters(chat_id, started_at DESC, id DESC);

CREATE TABLE private.room_encounter_participants (
    encounter_id uuid NOT NULL REFERENCES private.room_encounters(id) ON DELETE CASCADE,
    character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (encounter_id, character_id)
);
CREATE INDEX room_encounter_participants_by_character ON private.room_encounter_participants(character_id);

CREATE TABLE private.room_encounter_events (
    encounter_id uuid NOT NULL REFERENCES private.room_encounters(id) ON DELETE CASCADE,
    revision integer NOT NULL CHECK (revision > 0),
    action text NOT NULL CHECK (action IN ('start', 'pause', 'resume', 'end', 'add_participant', 'remove_participant')),
    character_id uuid REFERENCES public.characters(id) ON DELETE SET NULL,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (encounter_id, revision)
);

ALTER TABLE private.room_encounters ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.room_encounter_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.room_encounter_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.room_encounters, private.room_encounter_participants, private.room_encounter_events FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.room_encounter_candidates(p_system uuid, p_room uuid)
RETURNS TABLE (character_id uuid, character_name text)
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT c.id, c.character_name::text
    FROM public.chat_members m
    JOIN public.characters c ON c.id = m.character_id
    JOIN public.users u ON u.id = c.user_id AND u.is_active
    JOIN public.game_system_memberships sm ON sm.game_system_id = c.game_system_id
        AND sm.user_id = c.user_id AND sm.status = 'active'
    LEFT JOIN private.lobby_room_settings l ON l.chat_id = m.chat_id
    LEFT JOIN public.chat_role_permissions r ON r.chat_id = m.chat_id AND r.role = sm.role
    LEFT JOIN public.chat_user_permissions access ON access.chat_id = m.chat_id AND access.user_id = c.user_id
    WHERE m.chat_id = p_room AND c.game_system_id = p_system
      AND c.status = 'active' AND private.system_entry_allowed(p_system, c.user_id)
      AND (sm.role IN ('owner', 'mod') OR (COALESCE(l.is_visible, true) AND COALESCE(access.can_view, r.can_view, false)));
$$;
REVOKE ALL ON FUNCTION private.room_encounter_candidates(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.manage_room_encounter(p_system uuid, p_room uuid, p_action text, p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_actor uuid := private.system_lobby_user_id();
    v_room_status text;
    v_can_manage boolean;
    v_room_open boolean;
    v_encounter private.room_encounters%ROWTYPE;
    v_encounter_id uuid;
    v_character_id uuid;
    v_revision integer;
    v_next_status text;
    v_title text;
    v_state jsonb;
    v_candidates jsonb := '[]'::jsonb;
    v_uuid_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
BEGIN
    IF v_actor IS NULL OR NOT private.system_entry_allowed(p_system, v_actor)
       OR NOT EXISTS (
           SELECT 1 FROM public.game_system_memberships m
           WHERE m.game_system_id = p_system AND m.user_id = v_actor AND m.status = 'active'
       ) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;

    SELECT c.status INTO v_room_status FROM public.chats c WHERE c.id = p_room AND c.game_system_id = p_system;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('status', 'not_found');
    END IF;

    v_can_manage := private.can_manage_chat(p_room);
    IF NOT v_can_manage AND (p_action IS DISTINCT FROM 'read'
       OR NOT private.chat_permission(p_room, 'view')
       OR NOT EXISTS (
           SELECT 1 FROM public.chat_members m
           JOIN public.characters c ON c.id = m.character_id
           WHERE m.chat_id = p_room AND c.game_system_id = p_system
             AND c.user_id = v_actor AND c.status = 'active'
       )) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;

    IF p_action IS NULL OR p_action NOT IN ('read', 'start', 'pause', 'resume', 'end', 'add_participant', 'remove_participant')
       OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF p_action = 'read' AND p_payload <> '{}'::jsonb THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF p_action <> 'read' THEN
        -- Use the same room lock as admission, room configuration and voice-table changes.
        SELECT c.status INTO v_room_status FROM public.chats c
        WHERE c.id = p_room AND c.game_system_id = p_system FOR UPDATE;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('status', 'not_found');
        END IF;
        IF NOT private.can_manage_chat(p_room) THEN
            RETURN jsonb_build_object('status', 'forbidden');
        END IF;
    END IF;
    v_room_open := v_room_status = 'active'
        AND NOT EXISTS (SELECT 1 FROM public.voice_tables v WHERE v.chat_id = p_room AND v.phase = 'closed')
        AND NOT EXISTS (SELECT 1 FROM private.lobby_room_settings l WHERE l.chat_id = p_room AND l.is_archived);

    IF p_action <> 'read' THEN
        IF p_action = 'start' THEN
            v_title := regexp_replace(p_payload->>'title', '^[[:space:]]+|[[:space:]]+$', '', 'g');
            IF p_payload - 'title' <> '{}'::jsonb
               OR jsonb_typeof(p_payload->'title') IS DISTINCT FROM 'string'
               OR length(v_title) NOT BETWEEN 1 AND 80 THEN
                RETURN jsonb_build_object('status', 'invalid_input');
            END IF;
            IF NOT v_room_open THEN
                RETURN jsonb_build_object('status', 'conflict');
            END IF;
            INSERT INTO private.room_encounters (chat_id, title)
            VALUES (p_room, v_title)
            ON CONFLICT (chat_id) WHERE status <> 'ended' DO NOTHING
            RETURNING id INTO v_encounter_id;
            IF NOT FOUND THEN
                RETURN jsonb_build_object('status', 'conflict');
            END IF;
            v_revision := 1;
        ELSE
            IF jsonb_typeof(p_payload->'encounter_id') IS DISTINCT FROM 'string'
               OR (p_payload->>'encounter_id') !~* v_uuid_pattern
               OR jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number'
               OR (p_payload->>'expected_revision') !~ '^[0-9]{1,10}$' THEN
                RETURN jsonb_build_object('status', 'invalid_input');
            END IF;
            IF (p_payload->>'expected_revision')::numeric NOT BETWEEN 1 AND 2147483647 THEN
                RETURN jsonb_build_object('status', 'invalid_input');
            END IF;
            v_encounter_id := (p_payload->>'encounter_id')::uuid;
            v_revision := (p_payload->>'expected_revision')::integer;
            IF p_action IN ('add_participant', 'remove_participant') THEN
                IF p_payload - ARRAY['encounter_id', 'expected_revision', 'character_id'] <> '{}'::jsonb
                   OR jsonb_typeof(p_payload->'character_id') IS DISTINCT FROM 'string'
                   OR (p_payload->>'character_id') !~* v_uuid_pattern THEN
                    RETURN jsonb_build_object('status', 'invalid_input');
                END IF;
                v_character_id := (p_payload->>'character_id')::uuid;
            ELSIF p_payload - ARRAY['encounter_id', 'expected_revision'] <> '{}'::jsonb THEN
                RETURN jsonb_build_object('status', 'invalid_input');
            END IF;

            SELECT e.* INTO v_encounter FROM private.room_encounters e
            WHERE e.id = v_encounter_id AND e.chat_id = p_room;
            IF NOT FOUND THEN
                RETURN jsonb_build_object('status', 'not_found');
            END IF;
            IF v_encounter.revision <> v_revision OR v_encounter.status = 'ended'
               OR (p_action IN ('resume', 'add_participant') AND NOT v_room_open) THEN
                RETURN jsonb_build_object('status', 'conflict');
            END IF;

            v_next_status := v_encounter.status;
            IF p_action = 'add_participant' THEN
                PERFORM 1 FROM public.chat_members m
                JOIN public.characters c ON c.id = m.character_id
                WHERE m.chat_id = p_room AND c.id = v_character_id
                FOR SHARE OF m, c;
                IF NOT FOUND OR NOT EXISTS (
                    SELECT 1 FROM private.room_encounter_candidates(p_system, p_room) c WHERE c.character_id = v_character_id
                ) THEN
                    RETURN jsonb_build_object('status', 'participant_unavailable');
                END IF;
                INSERT INTO private.room_encounter_participants (encounter_id, character_id)
                VALUES (v_encounter_id, v_character_id) ON CONFLICT DO NOTHING;
                IF NOT FOUND THEN
                    RETURN jsonb_build_object('status', 'conflict');
                END IF;
            ELSIF p_action = 'remove_participant' THEN
                DELETE FROM private.room_encounter_participants p
                WHERE p.encounter_id = v_encounter_id AND p.character_id = v_character_id;
                IF NOT FOUND THEN
                    RETURN jsonb_build_object('status', 'participant_unavailable');
                END IF;
            ELSIF p_action = 'end' THEN
                v_next_status := 'ended';
            ELSIF p_action = 'pause' AND v_encounter.status = 'active' THEN
                v_next_status := 'paused';
            ELSIF p_action = 'resume' AND v_encounter.status = 'paused' THEN
                v_next_status := 'active';
            ELSE
                RETURN jsonb_build_object('status', 'conflict');
            END IF;
            UPDATE private.room_encounters e
            SET status = v_next_status, revision = e.revision + 1,
                ended_at = CASE WHEN v_next_status = 'ended' THEN clock_timestamp() END
            WHERE e.id = v_encounter_id RETURNING e.revision INTO v_revision;
        END IF;
        INSERT INTO private.room_encounter_events (encounter_id, revision, action, character_id)
        VALUES (v_encounter_id, v_revision, p_action, v_character_id);
    END IF;

    -- One query reads both the revision and its roster from the same SQL snapshot.
    SELECT jsonb_build_object(
        'id', e.id, 'title', e.title, 'status', e.status, 'revision', e.revision,
        'started_at', e.started_at, 'ended_at', e.ended_at,
        'participants', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'character_id', c.id, 'character_name', c.character_name, 'joined_at', p.joined_at
            ) ORDER BY p.joined_at, c.id)
            FROM private.room_encounter_participants p JOIN public.characters c ON c.id = p.character_id
            WHERE p.encounter_id = e.id
        ), '[]'::jsonb),
        'history', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'revision', h.revision, 'action', h.action, 'recorded_at', h.recorded_at,
                'character_name', c.character_name
            ) ORDER BY h.revision DESC)
            FROM (
                SELECT event.revision, event.action, event.recorded_at, event.character_id
                FROM private.room_encounter_events event
                WHERE event.encounter_id = e.id ORDER BY event.revision DESC LIMIT 50
            ) h LEFT JOIN public.characters c ON c.id = h.character_id
        ), '[]'::jsonb)
    ) INTO v_state
    FROM private.room_encounters e
    WHERE e.chat_id = p_room AND (v_encounter_id IS NULL OR e.id = v_encounter_id)
    ORDER BY (e.status <> 'ended') DESC, e.started_at DESC, e.id DESC
    LIMIT 1;
    IF v_can_manage AND v_room_open AND (v_state->>'status') IN ('active', 'paused') THEN
        SELECT COALESCE(jsonb_agg(to_jsonb(c) ORDER BY c.character_name, c.character_id), '[]'::jsonb)
        INTO v_candidates
        FROM private.room_encounter_candidates(p_system, p_room) c
        WHERE NOT EXISTS (
            SELECT 1 FROM private.room_encounter_participants p
            WHERE p.encounter_id = (v_state->>'id')::uuid AND p.character_id = c.character_id
        );
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object(
        'can_manage', v_can_manage, 'room_open', v_room_open, 'candidates', v_candidates, 'encounter', v_state
    ));
END;
$$;

REVOKE ALL ON FUNCTION public.manage_room_encounter(uuid, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_room_encounter(uuid, uuid, text, jsonb) TO authenticated;

COMMIT;
