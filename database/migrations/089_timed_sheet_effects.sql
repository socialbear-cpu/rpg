BEGIN;

ALTER TABLE private.character_effect_states
    ADD COLUMN expires_at TIMESTAMPTZ,
    ADD CONSTRAINT character_effect_active_expiry CHECK (expires_at IS NULL OR active);

CREATE OR REPLACE FUNCTION private.sheet_effect_values(p_effects JSONB, p_fields JSONB, p_active JSONB,
    OUT states JSONB, OUT totals JSONB)
RETURNS RECORD LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    entry JSONB;
    effect_key TEXT;
    modifier JSONB;
    active BOOLEAN;
    modifiers JSONB := '[]';
    active_modifiers JSONB := '[]';
BEGIN
    states := '{}';
    IF jsonb_typeof(p_effects) IS DISTINCT FROM 'array' OR jsonb_array_length(p_effects) > 20 THEN
        RAISE EXCEPTION 'Invalid sheet effects' USING ERRCODE = '22023';
    END IF;
    FOR entry IN SELECT value FROM jsonb_array_elements(p_effects) LOOP
        effect_key := entry->>'key';
        IF jsonb_typeof(entry) IS DISTINCT FROM 'object'
            OR jsonb_typeof(entry->'key') IS DISTINCT FROM 'string' OR effect_key !~ '^[a-z][a-z0-9_]{0,39}$'
            OR states ? effect_key
            OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string' OR length(btrim(entry->>'label')) NOT BETWEEN 1 AND 80
            OR (entry ? 'description' AND (jsonb_typeof(entry->'description') IS DISTINCT FROM 'string'
                OR length(btrim(entry->>'description')) > 500))
            OR (entry ? 'duration_minutes' AND jsonb_typeof(entry->'duration_minutes') IS DISTINCT FROM 'number')
            OR entry - ARRAY['key','label','description','modifier','duration_minutes'] <> '{}'::jsonb THEN
            RAISE EXCEPTION 'Invalid sheet effect' USING ERRCODE = '22023';
        END IF;
        IF entry ? 'duration_minutes' AND (
            (entry->'duration_minutes')::numeric NOT BETWEEN 1 AND 1440
            OR trunc((entry->'duration_minutes')::numeric) <> (entry->'duration_minutes')::numeric
        ) THEN
            RAISE EXCEPTION 'Invalid effect duration' USING ERRCODE = '22023';
        END IF;
        active := p_active ? effect_key;
        states := states || jsonb_build_object(effect_key, active);
        IF entry ? 'modifier' THEN
            modifier := entry->'modifier';
            IF jsonb_typeof(modifier) IS DISTINCT FROM 'object' OR modifier - ARRAY['target_key','amount'] <> '{}'::jsonb THEN
                RAISE EXCEPTION 'Invalid effect modifier' USING ERRCODE = '22023';
            END IF;
            modifier := jsonb_build_array(modifier || jsonb_build_object('key', effect_key, 'label', entry->'label'));
            modifiers := modifiers || modifier;
            IF active THEN active_modifiers := active_modifiers || modifier; END IF;
        END IF;
    END LOOP;
    PERFORM private.sheet_modifier_values(modifiers, p_fields);
    SELECT validated.totals INTO totals FROM private.sheet_modifier_values(active_modifiers, p_fields) validated;
END;
$$;

CREATE OR REPLACE FUNCTION private.validate_character_sheet_answers() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE definition JSONB;field JSONB;v_answer JSONB;answer RECORD;available JSONB;required BOOLEAN;empty_answer BOOLEAN;expiry_cutoff TIMESTAMPTZ;
BEGIN
 SELECT p.definition INTO definition FROM private.sheet_publications p WHERE p.id=NEW.sheet_publication_id;
 IF TG_OP = 'UPDATE' AND definition ? 'effects' THEN
     expiry_cutoff := clock_timestamp();
     UPDATE private.character_effect_states
     SET active = false, expires_at = NULL, revision = revision + 1, changed_by = NULL, changed_at = expiry_cutoff
     WHERE character_id = NEW.id AND active AND expires_at <= expiry_cutoff;
 END IF;
 NEW.attributes:=private.resolve_sheet_state(definition,NEW.attributes,false,
     CASE WHEN TG_OP = 'UPDATE' THEN private.character_sheet_context(definition, NEW.id, NEW.progression_version_id)
          ELSE '{}'::jsonb END)->'attributes';
 FOR answer IN SELECT key FROM jsonb_each(NEW.attributes) LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f WHERE f.value->>'key'=answer.key AND f.value->>'type'<>'visual_composition') THEN RAISE EXCEPTION 'Unknown character attribute' USING ERRCODE='22023';END IF;
 END LOOP;
 FOR field IN SELECT f.value FROM jsonb_array_elements(definition->'steps') s CROSS JOIN LATERAL jsonb_array_elements(s.value->'components') f ORDER BY (s.value->>'position')::int,(f.value->>'position')::int LOOP
  IF field->>'type'='visual_composition' THEN CONTINUE;END IF;
  v_answer:=NEW.attributes->(field->>'key');required:=field->>'required'='true';
  IF field->>'type'='single_select' THEN
   IF NOT private.sheet_choice_visible(definition,field,NEW.attributes) THEN IF NEW.attributes ? (field->>'key') THEN RAISE EXCEPTION 'Hidden answer' USING ERRCODE='22023';END IF;CONTINUE;END IF;
   SELECT COALESCE(jsonb_agg(to_jsonb(COALESCE(o.value->>'value',o.value->>'label'))),'[]') INTO available FROM jsonb_array_elements(field->'options') o WHERE private.sheet_condition_matches(o.value->'condition',NEW.attributes);
   required:=required AND jsonb_array_length(available)>0;
  END IF;
  empty_answer:=v_answer IS NULL OR v_answer='null'::jsonb OR v_answer='[]'::jsonb OR (jsonb_typeof(v_answer)='string' AND btrim(v_answer#>>'{}')='');
  IF empty_answer THEN IF required THEN RAISE EXCEPTION 'Required answer' USING ERRCODE='22023';END IF;NEW.attributes:=NEW.attributes-(field->>'key');CONTINUE;END IF;
  IF field->>'type'='number' THEN IF jsonb_typeof(v_answer)<>'number' OR abs((v_answer#>>'{}')::numeric)>9007199254740991 THEN RAISE EXCEPTION 'Invalid numeric answer' USING ERRCODE='22023';END IF;
  ELSIF field->>'type' IN ('short_text','long_text') THEN IF jsonb_typeof(v_answer)<>'string' OR length(v_answer#>>'{}')>10000 THEN RAISE EXCEPTION 'Invalid text answer' USING ERRCODE='22023';END IF;
  ELSIF field->>'type'='single_select' THEN
   IF field->>'selection_mode'='multiple' THEN IF jsonb_typeof(v_answer)<>'array' OR NOT available @> v_answer OR (SELECT count(*) FROM jsonb_array_elements(v_answer))<>(SELECT count(DISTINCT v.value) FROM jsonb_array_elements(v_answer) v) THEN RAISE EXCEPTION 'Invalid choice' USING ERRCODE='22023';END IF;
   ELSIF jsonb_typeof(v_answer)<>'string' OR NOT available @> jsonb_build_array(v_answer) THEN RAISE EXCEPTION 'Invalid choice' USING ERRCODE='22023';END IF;
  END IF;
 END LOOP;RETURN NEW;
END $$;

-- The character row orders effect expiration, attribute updates, resource mutations and XP credits.
CREATE FUNCTION private.reconcile_character_effect_expiry(p_character UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM private.character_effect_states
        WHERE character_id = p_character AND active AND expires_at <= clock_timestamp()
    ) THEN RETURN true; END IF;
    PERFORM 1 FROM public.characters WHERE id = p_character FOR NO KEY UPDATE;
    IF EXISTS (
        SELECT 1 FROM private.character_effect_states
        WHERE character_id = p_character AND active AND expires_at <= clock_timestamp()
    ) THEN
        UPDATE public.characters SET attributes = attributes WHERE id = p_character;
    END IF;
    RETURN true;
EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
    -- Leave the last valid state together with its derived values and permit a manual correction.
    RETURN false;
END;
$$;

CREATE FUNCTION public.refresh_my_character_effects(p_system UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    character_id UUID;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system, actor) THEN RETURN; END IF;
    FOR character_id IN
        SELECT character.id FROM public.characters character
        WHERE character.game_system_id = p_system AND character.user_id = actor AND character.status = 'active'
          AND EXISTS (SELECT 1 FROM private.character_effect_states state
              WHERE state.character_id = character.id AND state.active AND state.expires_at <= clock_timestamp())
        ORDER BY character.id
    LOOP
        PERFORM private.reconcile_character_effect_expiry(character_id);
    END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.character_effect_state(
    p_system UUID, p_character UUID, p_key TEXT DEFAULT NULL,
    p_active BOOLEAN DEFAULT NULL, p_expected_revision BIGINT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    can_edit BOOLEAN;
    definition JSONB;
    revision BIGINT;
    active BOOLEAN;
    effect_definition JSONB;
    expiry_blocked BOOLEAN;
    next_expiry TIMESTAMPTZ;
    checked_at TIMESTAMPTZ;
    data JSONB;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NOT NULL THEN
        IF p_key !~ '^[a-z][a-z0-9_]{0,39}$' OR p_active IS NULL OR p_expected_revision IS NULL
            OR p_expected_revision NOT BETWEEN 0 AND 9007199254740991 THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
    ELSIF p_active IS NOT NULL OR p_expected_revision IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    can_edit := private.has_system_role(p_system, ARRAY['owner']);
    IF p_key IS NOT NULL THEN
        IF NOT can_edit THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
        -- The same character lock also orders resource mutations and XP recalculations.
        PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system FOR NO KEY UPDATE;
    END IF;
    SELECT publication.definition INTO definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.status = 'active'
        AND (character.user_id = actor OR can_edit);
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    expiry_blocked := NOT private.reconcile_character_effect_expiry(p_character);

    IF p_key IS NOT NULL THEN
        SELECT value INTO effect_definition FROM jsonb_array_elements(definition->'effects') WHERE value->>'key' = p_key;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
        SELECT state.revision, state.active INTO revision, active FROM private.character_effect_states state
        WHERE character_id = p_character AND effect_key = p_key;
        revision := COALESCE(revision, 0);
        active := COALESCE(active, false);
        IF p_expected_revision <> revision THEN RETURN jsonb_build_object('status', 'conflict'); END IF;

        IF p_active <> active THEN
            IF revision = 9007199254740991 OR (p_active AND effect_definition ? 'duration_minutes'
                AND revision = 9007199254740990) THEN RETURN jsonb_build_object('status', 'conflict'); END IF;
            BEGIN
                INSERT INTO private.character_effect_states(character_id, effect_key, active, revision, changed_by, expires_at)
                VALUES (p_character, p_key, p_active, revision + 1, actor,
                    CASE WHEN p_active AND effect_definition ? 'duration_minutes'
                         THEN clock_timestamp() + make_interval(mins => (effect_definition->'duration_minutes')::integer) END)
                ON CONFLICT (character_id, effect_key) DO UPDATE
                SET active = EXCLUDED.active, revision = EXCLUDED.revision, changed_by = EXCLUDED.changed_by,
                    changed_at = EXCLUDED.changed_at, expires_at = EXCLUDED.expires_at;
                UPDATE public.characters SET attributes = attributes WHERE id = p_character;
                expiry_blocked := false;
            EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
                RETURN jsonb_build_object('status', 'formula_error');
            END;
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg(effect.value || jsonb_build_object(
        'active', COALESCE(state.active, false), 'revision', COALESCE(state.revision, 0), 'expires_at', state.expires_at
    ) ORDER BY effect.position), '[]'::jsonb) INTO data
    FROM jsonb_array_elements(definition->'effects') WITH ORDINALITY effect(value, position)
    LEFT JOIN private.character_effect_states state
      ON state.character_id = p_character AND state.effect_key = effect.value->>'key';
    checked_at := clock_timestamp();
    SELECT min(state.expires_at) INTO next_expiry FROM private.character_effect_states state
    WHERE state.character_id = p_character AND state.active AND (NOT expiry_blocked OR state.expires_at > checked_at);
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object(
        'effects', data, 'can_edit', can_edit, 'expiry_blocked', expiry_blocked,
        'refresh_after_ms', CASE WHEN next_expiry IS NOT NULL
            THEN greatest(50, ceil(extract(epoch FROM next_expiry - checked_at) * 1000))::integer END
    ));
END;
$$;

CREATE OR REPLACE FUNCTION private.apply_character_resource(
    p_system UUID, p_character UUID, p_key TEXT, p_operation TEXT,
    p_value INTEGER, p_expected_revision BIGINT
)
RETURNS JSONB LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    manages_system BOOLEAN;
    owns_character BOOLEAN;
    definition JSONB;
    resource JSONB;
    current_state private.character_resources%ROWTYPE;
    next_value INTEGER;
    data JSONB;
    expiry_ok BOOLEAN;
BEGIN
    IF actor IS NULL THEN RETURN jsonb_build_object('status', 'forbidden'); END IF;
    IF p_key IS NOT NULL THEN
        IF p_operation IS NULL OR p_operation NOT IN ('adjust','spend','recover')
           OR (p_operation = 'adjust') <> (p_value IS NOT NULL)
           OR p_expected_revision IS NULL OR p_expected_revision NOT BETWEEN 1 AND 9007199254740991 THEN
            RETURN jsonb_build_object('status', 'invalid_input');
        END IF;
        PERFORM 1 FROM public.game_systems WHERE id = p_system FOR SHARE;
        PERFORM 1 FROM public.characters WHERE id = p_character AND game_system_id = p_system FOR NO KEY UPDATE;
    ELSIF p_operation IS NOT NULL OR p_value IS NOT NULL OR p_expected_revision IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'invalid_input');
    END IF;

    IF NOT private.system_entry_allowed(p_system, actor) THEN
        RETURN jsonb_build_object('status', 'forbidden');
    END IF;
    manages_system := private.has_system_role(p_system, ARRAY['owner']);
    SELECT character.user_id = actor, publication.definition INTO owns_character, definition
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    WHERE character.id = p_character AND character.game_system_id = p_system AND character.status = 'active'
        AND (character.user_id = actor OR manages_system);
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;

    expiry_ok := private.reconcile_character_effect_expiry(p_character);
    IF NOT expiry_ok AND p_key IS NOT NULL THEN
        RETURN jsonb_build_object('status', 'formula_error');
    END IF;

    IF p_key IS NOT NULL THEN
        SELECT value INTO resource FROM jsonb_array_elements(definition->'resources') WHERE value->>'key' = p_key;
        IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
        IF NOT manages_system AND resource->>'edit_mode' <> 'player' THEN
            RETURN jsonb_build_object('status', 'forbidden');
        END IF;
        SELECT * INTO STRICT current_state FROM private.character_resources
        WHERE character_id = p_character AND resource_key = p_key FOR UPDATE;
        IF p_expected_revision <> current_state.revision THEN
            RETURN jsonb_build_object('status', 'conflict');
        END IF;
        CASE p_operation
            WHEN 'adjust' THEN
                next_value := p_value;
                IF next_value NOT BETWEEN current_state.minimum AND current_state.maximum THEN
                    RETURN jsonb_build_object('status', 'invalid_input');
                END IF;
            WHEN 'spend' THEN
                IF NOT resource ? 'spend_amount' THEN RETURN jsonb_build_object('status', 'invalid_input'); END IF;
                next_value := current_state.current_value - (resource->'spend_amount')::integer;
                IF next_value < current_state.minimum THEN RETURN jsonb_build_object('status', 'insufficient'); END IF;
            WHEN 'recover' THEN
                CASE resource#>>'{recovery,mode}'
                    WHEN 'fixed' THEN
                        next_value := least(current_state.maximum, current_state.current_value + (resource#>'{recovery,amount}')::integer);
                    WHEN 'full' THEN next_value := current_state.maximum;
                    ELSE RETURN jsonb_build_object('status', 'invalid_input');
                END CASE;
        END CASE;
        IF next_value <> current_state.current_value THEN
            BEGIN
                UPDATE private.character_resources SET current_value = next_value, revision = revision + 1
                WHERE character_id = p_character AND resource_key = p_key;
                INSERT INTO private.character_resource_history(character_id, resource_key, revision, previous_value, current_value,
                    previous_maximum, maximum, actor_user_id, operation)
                VALUES (p_character, p_key, current_state.revision + 1, current_state.current_value, next_value,
                    current_state.maximum, current_state.maximum, actor, p_operation);
                IF jsonb_path_exists(definition, '$.**.kind ? (@ == "resource")') THEN
                    UPDATE public.characters SET attributes = attributes WHERE id = p_character;
                END IF;
            EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception THEN
                RETURN jsonb_build_object('status', 'formula_error');
            END;
        END IF;
    END IF;

    SELECT COALESCE(jsonb_agg((resource.value - 'maximum_formula') || jsonb_build_object(
        'current', state.current_value, 'maximum', state.maximum, 'revision', state.revision,
        'can_edit', manages_system OR (owns_character AND resource.value->>'edit_mode' = 'player')
    ) ORDER BY resource.position), '[]'::jsonb) INTO data
    FROM jsonb_array_elements(definition->'resources') WITH ORDINALITY resource(value, position)
    JOIN private.character_resources state ON state.character_id = p_character AND state.resource_key = resource.value->>'key';
    RETURN jsonb_build_object('status', 'ok', 'data', jsonb_build_object('resources', data));
END;
$$;

REVOKE ALL ON FUNCTION private.reconcile_character_effect_expiry(UUID),
    public.refresh_my_character_effects(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_my_character_effects(UUID) TO authenticated;

COMMIT;
