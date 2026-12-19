BEGIN;

ALTER TABLE private.character_effect_states
    ADD COLUMN combat_unit text CHECK (combat_unit IN ('turn', 'round')),
    ADD COLUMN remaining_steps smallint CHECK (remaining_steps BETWEEN 1 AND 100),
    ADD COLUMN combat_encounter_id uuid REFERENCES private.room_encounters(id) ON DELETE SET NULL,
    ADD CHECK ((combat_unit IS NULL) = (remaining_steps IS NULL)
        AND (combat_unit IS NULL OR (active AND expires_at IS NULL))
        AND (combat_encounter_id IS NULL OR combat_unit IS NOT NULL));
CREATE INDEX character_combat_effects_by_encounter
    ON private.character_effect_states(combat_encounter_id) WHERE combat_encounter_id IS NOT NULL;

CREATE FUNCTION private.valid_combat_effect_duration(p_effect jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    SELECT CASE
        WHEN NOT (p_effect ? 'combat_duration') THEN true
        WHEN p_effect ?| ARRAY['duration_minutes', 'expires_on_event'] THEN false
        WHEN jsonb_typeof(p_effect->'combat_duration') IS DISTINCT FROM 'object'
            OR jsonb_typeof(p_effect#>'{combat_duration,count}') IS DISTINCT FROM 'number'
            OR p_effect#>>'{combat_duration,unit}' IS NULL THEN false
        ELSE p_effect#>>'{combat_duration,unit}' IN ('turn', 'round')
            AND (p_effect->'combat_duration') - ARRAY['unit', 'count'] = '{}'::jsonb
            AND (p_effect#>>'{combat_duration,count}')::numeric BETWEEN 1 AND 100
            AND trunc((p_effect#>>'{combat_duration,count}')::numeric) = (p_effect#>>'{combat_duration,count}')::numeric
    END;
$$;

CREATE FUNCTION private.initialize_combat_effect_duration()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    duration jsonb;
BEGIN
    IF NOT NEW.active THEN
        NEW.combat_unit := NULL;
        NEW.remaining_steps := NULL;
        NEW.combat_encounter_id := NULL;
    ELSIF TG_OP = 'INSERT' OR NOT OLD.active THEN
        SELECT effect->'combat_duration' INTO duration
        FROM public.characters c
        JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
        CROSS JOIN LATERAL jsonb_array_elements(p.definition->'effects') effect
        WHERE c.id = NEW.character_id AND effect->>'key' = NEW.effect_key;
        NEW.combat_unit := duration->>'unit';
        NEW.remaining_steps := (duration->>'count')::numeric::smallint;
        NEW.combat_encounter_id := NULL;
        IF NEW.revision > 9007199254740991 - NEW.remaining_steps THEN
            RAISE EXCEPTION 'Condition revision cannot cover the configured combat duration' USING ERRCODE = '22023';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER initialize_combat_effect_duration
    BEFORE INSERT OR UPDATE OF active ON private.character_effect_states
    FOR EACH ROW EXECUTE FUNCTION private.initialize_combat_effect_duration();

CREATE FUNCTION private.tick_combat_effect_durations(
    p_system uuid, p_encounter uuid, p_eligible uuid[], p_ending_turn uuid,
    p_ending_round boolean, p_actor uuid
) RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    expired uuid[];
BEGIN
    -- The caller owns the room lock and the affected character locks. Claim an
    -- unbound countdown at its first eligible boundary and keep it in that encounter.
    WITH ticked AS (
        UPDATE private.character_effect_states s
        SET remaining_steps = NULLIF(s.remaining_steps - 1, 0),
            combat_encounter_id = p_encounter,
            active = s.remaining_steps > 1,
            revision = s.revision + 1, changed_at = clock_timestamp(), changed_by = p_actor
        WHERE s.active AND s.character_id = ANY(p_eligible) AND (
            (s.combat_unit = 'turn' AND s.character_id = p_ending_turn) OR (s.combat_unit = 'round' AND p_ending_round)
        ) AND (
            s.combat_encounter_id IS NULL OR s.combat_encounter_id = p_encounter OR NOT EXISTS (
                SELECT 1 FROM private.room_encounters prior
                JOIN public.chats room ON room.id = prior.chat_id AND room.status = 'active'
                JOIN private.room_encounter_participants seat ON seat.encounter_id = prior.id AND seat.character_id = s.character_id
                WHERE prior.id = s.combat_encounter_id AND prior.status <> 'ended'
                  AND EXISTS (
                      SELECT 1 FROM private.room_encounter_candidates(p_system, prior.chat_id) candidate
                      WHERE candidate.character_id = s.character_id
                  )
            )
        )
        RETURNING s.character_id, s.active
    )
    SELECT array_agg(DISTINCT character_id) INTO expired FROM ticked WHERE NOT active;
    IF expired IS NOT NULL THEN
        UPDATE public.characters c SET attributes = c.attributes WHERE c.id = ANY(expired);
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.valid_combat_effect_duration(jsonb),
    private.initialize_combat_effect_duration(),
    private.tick_combat_effect_durations(uuid, uuid, uuid[], uuid, boolean, uuid)
    FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
    effects text := pg_get_functiondef('private.sheet_effect_values(jsonb,jsonb,jsonb)'::regprocedure);
    response text := pg_get_functiondef('public.character_effect_state(uuid,uuid,text,boolean,bigint)'::regprocedure);
    encounter text := pg_get_functiondef('public.manage_room_encounter(uuid,uuid,text,jsonb)'::regprocedure);
    effect_keys constant text := $$ARRAY['key','label','description','modifier','duration_minutes','activate_on','expires_on_event']$$;
    effect_marker constant text := $$active := p_active ? effect_key;$$;
    projection constant text := $$'expires_at', state.expires_at$$;
    response_marker constant text := $$'refresh_after_ms', CASE WHEN next_expiry IS NOT NULL
            THEN greatest(50, ceil(extract(epoch FROM next_expiry - checked_at) * 1000))::integer END$$;
    lock_marker constant text := $$AND (v_round <> v_encounter.round_number OR c.id = v_character_id)$$;
    tick_marker constant text := $$ORDER BY c.id FOR NO KEY UPDATE;
                IF v_round <> v_encounter.round_number THEN$$;
BEGIN
    IF strpos(effects, effect_keys) = 0 OR strpos(effects, effect_marker) = 0
       OR strpos(response, projection) = 0 OR strpos(response, response_marker) = 0
       OR strpos(encounter, lock_marker) = 0 OR strpos(encounter, tick_marker) = 0 THEN
        RAISE EXCEPTION 'Unexpected combat duration extension point';
    END IF;
    effects := replace(effects, effect_keys, $$ARRAY['key','label','description','modifier','duration_minutes','activate_on','expires_on_event','combat_duration']$$);
    EXECUTE replace(effects, effect_marker, $patch$
        IF NOT private.valid_combat_effect_duration(entry) THEN
            RAISE EXCEPTION 'Invalid combat effect duration' USING ERRCODE = '22023';
        END IF;
        $patch$ || effect_marker);
    response := replace(response, projection, projection || $$, 'remaining_steps', state.remaining_steps$$);
    EXECUTE replace(response, response_marker, $patch$
        'refresh_after_ms', least(
            CASE WHEN next_expiry IS NOT NULL
                THEN greatest(50, ceil(extract(epoch FROM next_expiry - checked_at) * 1000))::integer END,
            CASE WHEN EXISTS (
                SELECT 1 FROM private.character_effect_states s
                WHERE s.character_id = p_character AND s.remaining_steps IS NOT NULL
            ) THEN 5000 END
        )
    $patch$);
    encounter := replace(encounter, lock_marker, $patch$
        AND (v_round <> v_encounter.round_number OR c.id IN (v_character_id, v_encounter.turn_order[v_encounter.turn_number]))
    $patch$);
    EXECUTE replace(encounter, tick_marker, $patch$ORDER BY c.id FOR NO KEY UPDATE;
                PERFORM private.tick_combat_effect_durations(
                    p_system, v_encounter_id, v_eligible, v_encounter.turn_order[v_encounter.turn_number],
                    v_encounter.round_number > 0 AND v_round <> v_encounter.round_number, v_actor
                );
                IF v_round <> v_encounter.round_number THEN$patch$);
END;
$migration$;

COMMIT;
