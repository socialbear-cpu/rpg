BEGIN;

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
            OR (entry ? 'activate_on' AND (jsonb_typeof(entry->'activate_on') IS DISTINCT FROM 'string'
                OR entry->>'activate_on' <> 'level_up'))
            OR entry - ARRAY['key','label','description','modifier','duration_minutes','activate_on'] <> '{}'::jsonb THEN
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

CREATE OR REPLACE FUNCTION private.recalculate_sheet_after_xp_credit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    character RECORD;
    progression_rule JSONB;
    total_xp BIGINT;
    old_level BIGINT;
    new_level BIGINT;
    applied_at TIMESTAMPTZ;
    effects_applied BOOLEAN;
BEGIN
    -- The ledger only includes inserted credits. Process each character once per statement
    -- and lock in character order before reading the previous and current XP totals.
    FOR character IN
        WITH granted AS (
            SELECT character_id, sum(amount) AS amount FROM credited_xp GROUP BY character_id
        )
        SELECT c.id, c.progression_version_id, p.definition, granted.amount,
            jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")') AS uses_progression,
            supported.level_up
        FROM granted
        JOIN public.characters c ON c.id = granted.character_id
        JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
        CROSS JOIN LATERAL (
            SELECT jsonb_path_exists(p.definition, '$.effects[*] ? (@.activate_on == "level_up")') AS level_up
        ) supported
        WHERE supported.level_up OR jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")')
        ORDER BY c.id FOR NO KEY UPDATE OF c
    LOOP
        effects_applied := false;
        IF character.level_up THEN
            -- The separate statement sees credits committed while waiting for the character lock.
            SELECT COALESCE(sum(amount), 0) INTO total_xp
            FROM public.character_xp_ledger WHERE character_id = character.id;
            SELECT rule INTO STRICT progression_rule FROM private.progression_versions
            WHERE id = character.progression_version_id;
            old_level := (private.progression_values(progression_rule, total_xp - character.amount)->>'level')::bigint;
            new_level := (private.progression_values(progression_rule, total_xp)->>'level')::bigint;
            IF new_level > old_level THEN
                applied_at := clock_timestamp();
                INSERT INTO private.character_effect_states AS state
                    (character_id, effect_key, active, revision, changed_by, changed_at, expires_at)
                SELECT character.id, effect->>'key', true, 1, NULL, applied_at,
                    CASE WHEN effect ? 'duration_minutes'
                         THEN applied_at + make_interval(mins => (effect->'duration_minutes')::integer) END
                FROM jsonb_array_elements(character.definition->'effects') effect
                WHERE effect->>'activate_on' = 'level_up'
                ON CONFLICT (character_id, effect_key) DO UPDATE SET
                    active = true, revision = state.revision + 1, changed_by = NULL,
                    changed_at = EXCLUDED.changed_at, expires_at = EXCLUDED.expires_at
                WHERE (NOT state.active OR state.expires_at <= applied_at)
                  AND state.revision < CASE WHEN EXCLUDED.expires_at IS NULL THEN 9007199254740991 ELSE 9007199254740990 END;
                effects_applied := FOUND;
            END IF;
        END IF;

        IF character.uses_progression OR effects_applied THEN
            -- The existing sheet triggers validate and recalculate all changes in the credit transaction.
            UPDATE public.characters SET attributes = attributes WHERE id = character.id;
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

DROP TRIGGER recalculate_sheet_after_xp_credit ON public.character_xp_ledger;
CREATE TRIGGER recalculate_sheet_after_xp_credit AFTER INSERT ON public.character_xp_ledger
REFERENCING NEW TABLE AS credited_xp FOR EACH STATEMENT
EXECUTE FUNCTION private.recalculate_sheet_after_xp_credit();

COMMIT;
