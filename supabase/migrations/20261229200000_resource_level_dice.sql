BEGIN;

ALTER TABLE private.character_resources ADD COLUMN level_gain JSONB;

-- Carry the accumulated gain through every recalculation, including equipment and rest.
CREATE OR REPLACE FUNCTION private.character_resource_values(p_character UUID)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = ''
AS $$
    SELECT COALESCE(jsonb_object_agg(resource_key, current_value), '{}'::jsonb)
        || jsonb_build_object('@level_gains', COALESCE(
            jsonb_object_agg(resource_key, level_gain->'total') FILTER (WHERE level_gain IS NOT NULL), '{}'::jsonb))
    FROM private.character_resources WHERE character_id = p_character
$$;

DO $migration$
DECLARE
    validator text := pg_get_functiondef('private.valid_creation_rolls(jsonb)'::regprocedure);
    resolver text := pg_get_functiondef('private.resolve_sheet_state(jsonb,jsonb,boolean,jsonb)'::regprocedure);
    reader text := pg_get_functiondef('private.apply_character_resource(uuid,uuid,text,text,integer,bigint)'::regprocedure);
    keys_marker CONSTANT text := $$mapping - ARRAY['field_key','options'] <> '{}'$$;
    capacity_marker CONSTANT text := 'capacity := private.sheet_resource_capacity(resource, evaluation_context);';
    data_marker CONSTANT text := $$resource.value - 'maximum_formula'$$;
BEGIN
    IF strpos(validator,keys_marker)=0 OR strpos(resolver,capacity_marker)=0 OR strpos(reader,data_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected resource level dice extension point';
    END IF;
    EXECUTE replace(validator,keys_marker,$extension$mapping - ARRAY['field_key','options','level_up'] <> '{}'
                    OR (mapping ? 'level_up' AND jsonb_typeof(mapping->'level_up') <> 'boolean')$extension$);
    EXECUTE replace(resolver,capacity_marker,capacity_marker || $extension$
                    capacity := least(1000000, capacity +
                        COALESCE((p_current->'@level_gains'->>resource_key)::integer, 0));$extension$);
    EXECUTE replace(reader,data_marker,data_marker || $extension$ || CASE WHEN state.level_gain IS NOT NULL
        THEN jsonb_build_object('level_gain', state.level_gain) ELSE '{}'::jsonb END$extension$);
END;
$migration$;

CREATE OR REPLACE FUNCTION private.recalculate_sheet_after_xp_credit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    character RECORD;
    progression_rule JSONB;
    total_xp BIGINT;
    old_level BIGINT;
    new_level BIGINT;
    effects_applied BOOLEAN;
    gain RECORD;
    dice_count INTEGER;
    rolled_gain INTEGER;
    gained BOOLEAN;
BEGIN
    -- The ledger only includes inserted credits. Process each character once per statement
    -- and lock in character order before reading the previous and current XP totals.
    FOR character IN
        WITH granted AS (
            SELECT character_id, sum(amount) AS amount FROM credited_xp GROUP BY character_id
        )
        SELECT c.id, c.attributes, c.progression_version_id, p.definition, granted.amount,
            jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")') AS uses_progression,
            supported.level_up, supported.class_dice
        FROM granted
        JOIN public.characters c ON c.id = granted.character_id
        JOIN private.sheet_publications p ON p.id = c.sheet_publication_id
        CROSS JOIN LATERAL (
            SELECT jsonb_path_exists(p.definition, '$.effects[*] ? (@.activate_on == "level_up")') AS level_up,
                jsonb_path_exists(p.definition, '$.creation.rolls[*].dice_by_choice') AS class_dice
        ) supported
        WHERE supported.level_up OR supported.class_dice OR jsonb_path_exists(p.definition, '$.**.kind ? (@ == "progression")')
        ORDER BY c.id FOR NO KEY UPDATE OF c
    LOOP
        effects_applied := false;
        gained := false;
        IF character.level_up OR character.class_dice THEN
            -- The separate statement sees credits committed while waiting for the character lock.
            SELECT COALESCE(sum(amount), 0) INTO total_xp
            FROM public.character_xp_ledger WHERE character_id = character.id;
            SELECT rule INTO STRICT progression_rule FROM private.progression_versions
            WHERE id = character.progression_version_id;
            old_level := (private.progression_values(progression_rule, total_xp - character.amount)->>'level')::bigint;
            new_level := (private.progression_values(progression_rule, total_xp)->>'level')::bigint;
            IF new_level > old_level THEN
                -- The publication and the character's current choice determine the die.
                -- Creation bonuses, extra dice and rerolls are not repeated on level-up.
                FOR gain IN
                    SELECT state.resource_key, (item->>'faces')::integer AS faces,
                        COALESCE((state.level_gain->>'total')::integer, 0) AS total,
                        1000000 - state.maximum AS remaining
                    FROM jsonb_array_elements(character.definition#>'{creation,rolls}') rule
                    CROSS JOIN LATERAL jsonb_array_elements(rule#>'{dice_by_choice,options}') item
                    JOIN LATERAL jsonb_array_elements(character.definition->'resources') res
                        ON res#>>'{maximum_formula,kind}' = 'field'
                        AND res#>>'{maximum_formula,key}' = rule->>'field_key'
                    JOIN private.character_resources state ON state.character_id = character.id
                        AND state.resource_key = res->>'key'
                    WHERE item->>'option' = character.attributes->>(rule#>>'{dice_by_choice,field_key}')
                        AND COALESCE((rule#>>'{dice_by_choice,level_up}')::boolean, true)
                        AND state.maximum < 1000000
                LOOP
                    -- Bound even an exceptionally large XP grant by the storage limit.
                    dice_count := least(new_level - old_level, gain.remaining)::integer;
                    SELECT least(sum(1 + floor(random() * gain.faces)::integer), gain.remaining)
                        INTO rolled_gain FROM generate_series(1, dice_count);
                    UPDATE private.character_resources
                    SET level_gain = jsonb_build_object('level', new_level, 'count', dice_count,
                        'faces', gain.faces, 'amount', rolled_gain, 'total', gain.total + rolled_gain)
                    WHERE character_id = character.id AND resource_key = gain.resource_key;
                    gained := true;
                END LOOP;
                effects_applied := private.activate_character_conditions(character.id, (
                    SELECT jsonb_agg(effect) FROM jsonb_array_elements(character.definition->'effects') effect
                    WHERE effect->>'activate_on' = 'level_up'
                ));
            END IF;
        END IF;

        IF character.uses_progression OR effects_applied OR gained THEN
            -- The existing sheet triggers validate and recalculate all changes in the credit transaction.
            UPDATE public.characters SET attributes = attributes WHERE id = character.id;
        END IF;
    END LOOP;
    RETURN NULL;
END;
$$;

COMMIT;
