BEGIN;

CREATE TABLE private.entity_instances (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    encounter_id uuid NOT NULL REFERENCES private.room_encounters(id) ON DELETE CASCADE,
    template_id uuid NOT NULL REFERENCES private.entity_templates(id),
    template_revision integer NOT NULL,
    sheet_publication_id uuid NOT NULL REFERENCES private.sheet_publications(id),
    kind text NOT NULL CHECK (kind IN ('npc', 'creature')),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    description text NOT NULL,
    image_url text,
    private_notes text NOT NULL,
    visibility text NOT NULL CHECK (visibility IN ('master', 'members')),
    profile jsonb NOT NULL,
    state jsonb NOT NULL,
    initiative integer CHECK (initiative BETWEEN -9999 AND 9999),
    position bigint NOT NULL DEFAULT nextval(pg_get_serial_sequence('private.room_encounter_participants', 'position')::regclass),
    archived boolean NOT NULL DEFAULT false
);
CREATE INDEX entity_instances_encounter ON private.entity_instances(encounter_id, position);
CREATE INDEX entity_instances_template ON private.entity_instances(template_id);
ALTER TABLE private.entity_instances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.entity_instances FROM PUBLIC, anon, authenticated;

ALTER TABLE private.room_encounter_events DROP CONSTRAINT room_encounter_events_action_check;
ALTER TABLE private.room_encounter_events ADD CHECK (action IN (
    'start', 'pause', 'resume', 'end', 'add_participant', 'remove_participant', 'configure_combat',
    'set_initiative', 'move_participant', 'advance_combat', 'spawn_entities', 'duplicate_entity', 'update_entity', 'archive_entity'
));

CREATE FUNCTION private.resolve_entity_instance_state(p_definition jsonb, p_profile jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    SELECT private.resolve_sheet_state(
        p_definition, COALESCE(p_profile->'attributes', '{}'), false,
        COALESCE(p_profile->'resources', '{}') || jsonb_build_object('@effects', COALESCE((
            SELECT jsonb_object_agg(key, true) FROM jsonb_array_elements_text(p_profile->'effects') key
        ), '{}'))
    );
$$;

CREATE FUNCTION private.entity_instance_json(p_instance private.entity_instances, p_master boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT jsonb_build_object(
        'id', p_instance.id, 'kind', p_instance.kind, 'name', p_instance.name,
        'description', p_instance.description, 'image_url', p_instance.image_url
    ) || CASE WHEN p_master THEN jsonb_build_object(
        'template_id', p_instance.template_id, 'template_revision', p_instance.template_revision,
        'sheet_publication_id', p_instance.sheet_publication_id, 'private_notes', p_instance.private_notes,
        'visibility', p_instance.visibility, 'profile', p_instance.profile, 'state', p_instance.state,
        'initiative', p_instance.initiative, 'archived', p_instance.archived
    ) ELSE '{}'::jsonb END;
$$;

CREATE FUNCTION private.change_room_entities(p_system uuid, p_encounter uuid, p_action text, p_payload jsonb)
RETURNS text LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    v_template private.entity_templates%ROWTYPE;
    v_instance private.entity_instances%ROWTYPE;
    v_source uuid;
    v_count integer := 1;
    v_name text;
    v_profile jsonb;
    v_state jsonb;
    v_definition jsonb;
    v_initiative integer;
BEGIN
    -- The caller holds the same room lock and checks the same revision as combat advances.
    IF p_action = 'spawn_entities' THEN
        IF p_payload - ARRAY['template_id', 'count'] <> '{}'::jsonb
            OR jsonb_typeof(p_payload->'template_id') IS DISTINCT FROM 'string'
            OR jsonb_typeof(p_payload->'count') IS DISTINCT FROM 'number'
            OR (p_payload->>'count') !~ '^([1-9]|10)$' THEN RETURN 'invalid_input'; END IF;
        v_source := (p_payload->>'template_id')::uuid;
        v_count := (p_payload->>'count')::integer;
        SELECT t.* INTO v_template FROM private.entity_templates t
        WHERE t.id = v_source AND t.game_system_id = p_system AND NOT t.archived FOR SHARE;
        IF NOT FOUND THEN RETURN 'entity_unavailable'; END IF;
        v_profile := v_template.profile;
        v_name := v_template.name;
    ELSE
        IF jsonb_typeof(p_payload->'entity_id') IS DISTINCT FROM 'string' THEN RETURN 'invalid_input'; END IF;
        v_source := (p_payload->>'entity_id')::uuid;
        SELECT i.* INTO v_instance FROM private.entity_instances i
        WHERE i.encounter_id = p_encounter AND i.id = v_source AND NOT i.archived;
        IF NOT FOUND THEN RETURN 'entity_unavailable'; END IF;

        IF p_action = 'update_entity' THEN
            v_name := btrim(p_payload->>'name');
            IF p_payload - ARRAY['entity_id', 'name', 'profile', 'initiative'] <> '{}'::jsonb
               OR jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR length(v_name) NOT BETWEEN 1 AND 80
               OR jsonb_typeof(p_payload->'profile') IS DISTINCT FROM 'object'
               OR NOT (p_payload ? 'initiative')
               OR (p_payload->'initiative' <> 'null'::jsonb AND (
                   jsonb_typeof(p_payload->'initiative') <> 'number' OR (p_payload->>'initiative') !~ '^-?[0-9]{1,4}$'
               )) THEN RETURN 'invalid_input'; END IF;
            v_initiative := (p_payload->>'initiative')::integer;
            IF v_initiative IS DISTINCT FROM v_instance.initiative AND EXISTS (
                SELECT 1 FROM private.room_encounters e WHERE e.id = p_encounter
                    AND e.initiative_mode = 'fixed' AND e.round_number > 0
            ) THEN RETURN 'conflict'; END IF;
            v_profile := p_payload->'profile';
        ELSIF p_payload - 'entity_id' <> '{}'::jsonb THEN
            RETURN 'invalid_input';
        ELSIF p_action = 'archive_entity' THEN
            UPDATE private.entity_instances i SET archived = true WHERE i.id = v_instance.id;
            RETURN 'ok';
        ELSE
            v_name := v_instance.name;
            v_profile := v_instance.profile;
            v_initiative := v_instance.initiative;
        END IF;
    END IF;

    IF p_action IN ('spawn_entities', 'duplicate_entity')
       AND (SELECT count(*) FROM private.entity_instances i WHERE i.encounter_id = p_encounter) + v_count > 60 THEN
        RETURN 'entity_unavailable';
    END IF;
    IF p_action = 'duplicate_entity' THEN
        v_state := v_instance.state;
    ELSE
        SELECT p.definition INTO v_definition FROM private.sheet_publications p
        WHERE p.game_system_id = p_system AND p.id = COALESCE(v_template.sheet_publication_id, v_instance.sheet_publication_id);
        IF NOT FOUND OR NOT private.valid_entity_profile(p_system, v_definition, v_profile) THEN RETURN 'entity_unavailable'; END IF;
        v_state := private.resolve_entity_instance_state(v_definition, v_profile);
        -- Pin the initial balances so descendants can be duplicated from the current state.
        v_profile := v_profile || jsonb_build_object('resources', COALESCE((
            SELECT jsonb_object_agg(resource.key, resource.value->'current') FROM jsonb_each(v_state->'resources') resource
        ), '{}'));
    END IF;

    IF p_action = 'update_entity' THEN
        UPDATE private.entity_instances i SET name = v_name, profile = v_profile, state = v_state, initiative = v_initiative
        WHERE i.id = v_instance.id;
    ELSE
        INSERT INTO private.entity_instances (
            encounter_id, template_id, template_revision, sheet_publication_id, kind, name,
            description, image_url, private_notes, visibility, profile, state, initiative
        )
        SELECT p_encounter, COALESCE(v_template.id, v_instance.template_id),
            COALESCE(v_template.revision, v_instance.template_revision),
            COALESCE(v_template.sheet_publication_id, v_instance.sheet_publication_id),
            COALESCE(v_template.kind, v_instance.kind), v_name,
            COALESCE(v_template.description, v_instance.description), COALESCE(v_template.image_url, v_instance.image_url),
            COALESCE(v_template.private_notes, v_instance.private_notes), COALESCE(v_template.visibility, v_instance.visibility),
            v_profile, v_state, v_initiative
        FROM generate_series(1, v_count);
    END IF;
    RETURN 'ok';
EXCEPTION WHEN invalid_text_representation THEN
    RETURN 'invalid_input';
END;
$$;

REVOKE ALL ON FUNCTION private.resolve_entity_instance_state(jsonb,jsonb),
    private.entity_instance_json(private.entity_instances,boolean),
    private.change_room_entities(uuid,uuid,text,jsonb) FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
    source text := pg_get_functiondef('public.manage_room_encounter(uuid,uuid,text,jsonb)'::regprocedure);
    declarations constant text := 'v_score integer;';
    actions constant text := $sql$'configure_combat', 'set_initiative', 'move_participant', 'advance_combat')$sql$;
    validation constant text := $sql$ELSIF p_action = 'configure_combat' THEN
                v_mode := p_payload->>'mode';$sql$;
    execution constant text := $sql$ELSIF p_action = 'configure_combat' THEN
                IF v_round > 0 THEN$sql$;
    roster constant text := $sql$FROM private.room_encounter_participants p
                JOIN private.room_encounter_candidates(p_system, p_room) c ON c.character_id = p.character_id
                WHERE p.encounter_id = v_encounter_id;$sql$;
    turn_actor constant text := $sql$v_character_id := v_order[v_turn];$sql$;
    state_marker constant text := $sql$'participants', COALESCE(($sql$;
    history_marker constant text := $sql$WHERE event.encounter_id = e.id ORDER BY$sql$;
    response constant text := $sql$'can_manage', v_can_manage, 'room_open', v_room_open, 'candidates', v_candidates, 'encounter', v_state
    ));$sql$;
BEGIN
    IF strpos(source, declarations) = 0 OR strpos(source, actions) = 0 OR strpos(source, validation) = 0
       OR strpos(source, execution) = 0 OR strpos(source, roster) = 0 OR strpos(source, turn_actor) = 0
       OR strpos(source, state_marker) = 0 OR strpos(source, history_marker) = 0 OR strpos(source, response) = 0 THEN
        RAISE EXCEPTION 'Unexpected encounter entity extension point';
    END IF;
    source := replace(source, declarations, declarations || $sql$
    v_entity_status text;
    v_entity_action boolean := p_action IN ('spawn_entities', 'duplicate_entity', 'update_entity', 'archive_entity');
    v_entity_master boolean;
    v_entity_models jsonb;
    $sql$);
    source := replace(source, 'v_can_manage := private.can_manage_chat(p_room);', $sql$
    v_can_manage := private.can_manage_chat(p_room);
    SELECT EXISTS (
        SELECT 1 FROM public.game_system_memberships m
        WHERE m.game_system_id = p_system AND m.user_id = v_actor AND m.status = 'active' AND m.role = 'owner'
    ) INTO v_entity_master;
    IF v_entity_action AND NOT v_entity_master THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;$sql$);
    source := replace(source, actions, $sql$'configure_combat', 'set_initiative', 'move_participant', 'advance_combat',
                                         'spawn_entities', 'duplicate_entity', 'update_entity', 'archive_entity')$sql$);
    source := replace(source, validation, $sql$ELSIF v_entity_action THEN
                NULL;
            $sql$ || validation);
    source := replace(source, execution, $sql$ELSIF v_entity_action THEN
                IF NOT v_room_open AND p_action <> 'archive_entity' THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM public.game_system_memberships m
                    WHERE m.game_system_id = p_system AND m.user_id = v_actor AND m.status = 'active' AND m.role = 'owner'
                ) THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
                v_entity_status := private.change_room_entities(p_system, v_encounter_id, p_action,
                    p_payload - ARRAY['encounter_id','expected_revision']);
                IF v_entity_status <> 'ok' THEN RETURN jsonb_build_object('status', v_entity_status); END IF;
            $sql$ || execution);
    source := replace(source, roster, $sql$FROM (
                    SELECT p.character_id, p.initiative, p.position
                    FROM private.room_encounter_participants p
                    JOIN private.room_encounter_candidates(p_system, p_room) c ON c.character_id = p.character_id
                    WHERE p.encounter_id = v_encounter_id
                    UNION ALL
                    SELECT i.id, i.initiative, i.position FROM private.entity_instances i
                    WHERE i.encounter_id = v_encounter_id AND NOT i.archived
                ) p;$sql$);
    source := replace(source, turn_actor, $sql$
                SELECT p.character_id INTO v_character_id FROM private.room_encounter_participants p
                WHERE p.encounter_id = v_encounter_id AND p.character_id = v_order[v_turn];
    $sql$);
    source := replace(source, state_marker, $sql$
        'entities', COALESCE((
            SELECT jsonb_agg(private.entity_instance_json(i, v_entity_master) ORDER BY i.position, i.id)
            FROM private.entity_instances i WHERE i.encounter_id = e.id
              AND (v_entity_master OR (NOT i.archived AND i.visibility = 'members'))
        ), '[]'::jsonb),
        'active_entity', (
            SELECT i.id FROM private.entity_instances i
            WHERE i.encounter_id = e.id AND i.id = e.turn_order[e.turn_number] AND NOT i.archived
              AND (v_entity_master OR i.visibility = 'members')
        ),
        $sql$ || state_marker);
    source := replace(source, history_marker, $sql$WHERE event.encounter_id = e.id
                  AND (v_entity_master OR event.action NOT IN ('spawn_entities', 'duplicate_entity', 'update_entity', 'archive_entity'))
                ORDER BY$sql$);
    source := replace(source, $sql$    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object(
        'can_manage', v_can_manage$sql$, $sql$
    IF v_entity_master AND (v_state->>'status') IN ('active','paused') THEN
        SELECT COALESCE(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'kind', t.kind) ORDER BY t.name, t.id), '[]')
        INTO v_entity_models FROM private.entity_templates t WHERE t.game_system_id = p_system AND NOT t.archived;
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object(
        'can_manage', v_can_manage$sql$);
    EXECUTE replace(source, response, $sql$
        'can_manage', v_can_manage, 'room_open', v_room_open, 'candidates', v_candidates, 'encounter', v_state
    ) || CASE WHEN v_entity_models IS NOT NULL AND jsonb_array_length(v_entity_models) > 0
        THEN jsonb_build_object('entity_models', v_entity_models) ELSE '{}'::jsonb END);
    $sql$);
END;
$migration$;

COMMIT;
