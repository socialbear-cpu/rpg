-- Keep the immutable dice receipt separate from adjustments based on creation choices.
CREATE FUNCTION private.creation_choice_bonus(p_rule jsonb, p_answers jsonb)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path='' AS $$
    SELECT COALESCE(sum((bonus->>'amount')::integer), 0)::integer
    FROM jsonb_array_elements(p_rule->'bonuses') bonus
    WHERE CASE jsonb_typeof(p_answers->(bonus->>'field_key'))
        WHEN 'array' THEN (p_answers->(bonus->>'field_key')) ? (bonus->>'option')
        WHEN 'string' THEN p_answers->>(bonus->>'field_key') = bonus->>'option'
        ELSE false END
$$;
REVOKE ALL ON FUNCTION private.creation_choice_bonus(jsonb,jsonb) FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
    validator text := pg_get_functiondef('private.valid_creation_rolls(jsonb)'::regprocedure);
    materializer text := pg_get_functiondef('private.materialize_creation(uuid,uuid,text,jsonb,text,jsonb)'::regprocedure);
    keys_marker CONSTANT text := $$'field_key','result_key','faces'$$;
    result_marker CONSTANT text := $$IF rule ? 'result_key' AND$$;
    insert_marker CONSTANT text := $$INSERT INTO public.characters(user_id,game_system_id,character_name,attributes)$$;
    guard_marker CONSTANT text := $$IF NOT private.creation_answers_valid(creation,new_character.attributes) THEN$$;
BEGIN
    IF strpos(validator,keys_marker)=0 OR strpos(validator,result_marker)=0
        OR strpos(materializer,insert_marker)=0 OR strpos(materializer,guard_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected creation bonus extension point';
    END IF;
    validator := replace(validator,keys_marker,$$'field_key','result_key','bonuses','faces'$$);
    EXECUTE replace(validator,result_marker,$bonus$
        IF rule ? 'bonuses' THEN
            IF jsonb_typeof(rule->'bonuses') <> 'array' OR jsonb_array_length(rule->'bonuses') > 20
                OR jsonb_array_length(rule->'bonuses') <> (
                    SELECT count(DISTINCT (b->>'field_key',b->>'option')) FROM jsonb_array_elements(rule->'bonuses') b
                ) THEN RETURN false; END IF;
            IF EXISTS (
                SELECT 1 FROM jsonb_array_elements(rule->'bonuses') b
                CROSS JOIN LATERAL (SELECT fields->(b->>'field_key') AS src) f
                WHERE jsonb_typeof(b) IS DISTINCT FROM 'object'
                    OR b - ARRAY['field_key','option','amount'] <> '{}'
                    OR jsonb_typeof(b->'field_key') IS DISTINCT FROM 'string'
                    OR jsonb_typeof(b->'option') IS DISTINCT FROM 'string'
                    OR NOT private.creation_integer(b->'amount',-100,100)
                    OR src->>'type' IS DISTINCT FROM 'single_select'
                    OR src#>>'{access,read}'='master'
                    OR (src ? 'access' AND src#>>'{access,write}' NOT IN ('creation','player'))
                    OR (src ? 'views' AND NOT src->'views' ? 'creation')
                    OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(src->'options') opt
                        WHERE COALESCE(opt->>'value',opt->>'label')=b->>'option')
            ) THEN RETURN false; END IF;
        END IF;
        $bonus$ || result_marker);

    -- Apply to the trusted roll before dependent formulas and final bounds are evaluated.
    materializer := replace(materializer,insert_marker,$bonus$
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(creation->'rolls') r WHERE r ? 'bonuses') THEN
            DECLARE
                choices jsonb;
                r jsonb;
            BEGIN
                SELECT COALESCE(jsonb_object_agg(field->>'key', field->'default_value'),'{}') || answers
                    INTO choices FROM jsonb_array_elements(p_definition->'steps') step
                    CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
                    WHERE field->>'type'='single_select' AND field ? 'default_value';
                FOR r IN SELECT value FROM jsonb_array_elements(creation->'rolls') WHERE value ? 'bonuses' LOOP
                    answers := jsonb_set(answers,ARRAY[r->>'field_key'],
                        to_jsonb((p_attributes->>(r->>'field_key'))::integer + private.creation_choice_bonus(r,choices)));
                END LOOP;
            END;
        END IF;
        $bonus$ || insert_marker);
    EXECUTE replace(materializer,guard_marker,$bonus$
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(creation->'rolls') r
            WHERE r ? 'bonuses' AND (new_character.attributes->>(r->>'field_key'))::numeric
                IS DISTINCT FROM (p_attributes->>(r->>'field_key'))::integer + private.creation_choice_bonus(r,new_character.attributes)
        ) THEN RAISE EXCEPTION 'Creation bonus does not match final choices' USING ERRCODE='22023'; END IF;
        $bonus$ || guard_marker);
END;
$migration$;
