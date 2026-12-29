BEGIN;

CREATE FUNCTION private.class_die_adjustment(definition jsonb, adjustment jsonb, answers jsonb)
RETURNS integer LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
    key_name text := adjustment->>'key';
    item jsonb;
    amount numeric;
BEGIN
    IF adjustment IS NULL THEN RETURN 0; END IF;
    IF adjustment->>'kind' = 'modifier' THEN
        SELECT value INTO STRICT item FROM jsonb_array_elements(definition->'modifiers') WHERE value->>'key'=key_name;
        amount := CASE WHEN item ? 'formula' THEN private.sheet_adjustment(item->'formula', answers)
                       ELSE (item->>'amount')::numeric END;
    ELSE
        IF jsonb_typeof(answers->key_name) IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'Missing class die attribute' USING ERRCODE='22023';
        END IF;
        amount := (answers->>key_name)::numeric;
        IF adjustment->>'kind'='ability' THEN amount := (amount-10)/2; END IF;
    END IF;
    RETURN greatest(-1000000, least(1000000, floor(amount)))::integer;
END;
$$;
REVOKE ALL ON FUNCTION private.class_die_adjustment(jsonb,jsonb,jsonb) FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
    validator text := pg_get_functiondef('private.valid_creation_rolls(jsonb)'::regprocedure);
    materializer text := pg_get_functiondef('private.materialize_creation(uuid,uuid,text,jsonb,text,jsonb)'::regprocedure);
    credit text := pg_get_functiondef('private.recalculate_sheet_after_xp_credit()'::regprocedure);
    keys_marker CONSTANT text := $$mapping - ARRAY['field_key','options','level_up']$$;
    check_marker CONSTANT text := $$IF jsonb_typeof(mapping) IS DISTINCT FROM 'object'$$;
    insert_marker CONSTANT text := $$INSERT INTO public.characters(user_id,game_system_id,character_name,attributes)$$;
    guard_marker CONSTANT text := $$WHERE r ? 'bonuses' AND (new_character.attributes->>(r->>'field_key'))::numeric
                IS DISTINCT FROM (p_attributes->>(r->>'field_key'))::integer + private.creation_choice_bonus(r,new_character.attributes)$$;
    die_marker CONSTANT text := $$SELECT state.resource_key, (item->>'faces')::integer AS faces,$$;
    sum_marker CONSTANT text := $$sum(1 + floor(random() * gain.faces)::integer)$$;
    gain_marker CONSTANT text := $$'faces', gain.faces, 'amount', rolled_gain$$;
BEGIN
    IF strpos(validator,keys_marker)=0 OR strpos(validator,check_marker)=0
        OR strpos(materializer,insert_marker)=0 OR strpos(materializer,guard_marker)=0
        OR strpos(credit,die_marker)=0 OR strpos(credit,sum_marker)=0 OR strpos(credit,gain_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected class dice extension point';
    END IF;
    validator := replace(validator,keys_marker,$$mapping - ARRAY['field_key','options','level_up','adjustment']$$);
    EXECUTE replace(validator, check_marker, $check$
                IF mapping ? 'adjustment' THEN
                    DECLARE
                        adj jsonb := mapping->'adjustment';
                        modifier jsonb;
                        inputs jsonb;
                        input_key text;
                        component jsonb;
                    BEGIN
                        IF jsonb_typeof(adj) IS DISTINCT FROM 'object' OR adj - ARRAY['kind','key'] <> '{}'
                            OR jsonb_typeof(adj->'key') IS DISTINCT FROM 'string'
                            OR NOT COALESCE(adj->>'kind' IN ('modifier','value','ability'),false)
                        THEN RETURN false; END IF;
                        IF adj->>'kind'='modifier' THEN
                            SELECT value INTO modifier FROM jsonb_array_elements(p_definition->'modifiers')
                            WHERE value->>'key'=adj->>'key';
                            IF NOT FOUND THEN RETURN false; END IF;
                            inputs := jsonb_path_query_array(modifier, '$.formula.** ? (@.kind == "field").key');
                        ELSE
                            inputs := jsonb_build_array(adj->>'key');
                        END IF;
                        FOR input_key IN SELECT jsonb_array_elements_text(inputs) LOOP
                            component := fields->input_key;
                            IF component->>'type' IS DISTINCT FROM 'number' OR component ? 'formula'
                                OR component#>>'{access,read}'='master'
                                OR (component ? 'access' AND component#>>'{access,write}' NOT IN ('creation','player'))
                                OR (component ? 'views' AND NOT component->'views' ? 'creation')
                                OR EXISTS (SELECT 1 FROM jsonb_array_elements(rules) other
                                    WHERE other ? 'dice_by_choice' AND other->>'field_key'=input_key)
                            THEN RETURN false; END IF;
                        END LOOP;
                    END;
                END IF;
                $check$ || check_marker);

    -- Choice bonuses and normal attribute rolls are already present. Persist the initial
    -- adjusted value once, so changing Constitution later only affects future levels.
    materializer := replace(materializer,insert_marker,$apply$
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(creation->'rolls') r WHERE r->'dice_by_choice' ? 'adjustment') THEN
        DECLARE
            inputs jsonb;
            r jsonb;
        BEGIN
            SELECT COALESCE(jsonb_object_agg(field->>'key',field->'default_value'),'{}') || answers
            INTO inputs FROM jsonb_array_elements(p_definition->'steps') step
            CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
            WHERE field->>'type'='number' AND field ? 'default_value';
            FOR r IN SELECT value FROM jsonb_array_elements(creation->'rolls') WHERE value->'dice_by_choice' ? 'adjustment' LOOP
                answers := jsonb_set(answers, ARRAY[r->>'field_key'], to_jsonb(greatest(1,
                    (inputs->>(r->>'field_key'))::integer +
                    private.class_die_adjustment(p_definition,r#>'{dice_by_choice,adjustment}',inputs))));
            END LOOP;
        END;
    END IF;
    $apply$ || insert_marker);
    EXECUTE replace(materializer,guard_marker,$verify$
            WHERE (r ? 'bonuses' OR r->'dice_by_choice' ? 'adjustment')
                AND (new_character.attributes->>(r->>'field_key'))::numeric IS DISTINCT FROM
                    CASE WHEN r->'dice_by_choice' ? 'adjustment' THEN greatest(1,
                        (p_attributes->>(r->>'field_key'))::integer + private.creation_choice_bonus(r,new_character.attributes)
                        + private.class_die_adjustment(p_definition,r#>'{dice_by_choice,adjustment}',new_character.attributes))
                    ELSE (p_attributes->>(r->>'field_key'))::integer + private.creation_choice_bonus(r,new_character.attributes) END
    $verify$);

    credit := replace(credit,die_marker,die_marker || $level$
                        private.class_die_adjustment(character.definition,rule#>'{dice_by_choice,adjustment}',character.attributes) AS adjustment,$level$);
    credit := replace(credit,sum_marker,$$sum(greatest(1, 1 + floor(random() * gain.faces)::integer + gain.adjustment))$$);
    EXECUTE replace(credit,gain_marker,gain_marker || $$, 'adjustment', gain.adjustment$$);
END;
$migration$;

COMMIT;
