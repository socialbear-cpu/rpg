BEGIN;

CREATE FUNCTION private.valid_equipment_condition_triggers(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
    SELECT NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(p_definition->'effects') = 'array'
                THEN p_definition->'effects' ELSE '[]'::jsonb END
        ) effect
        CROSS JOIN LATERAL (SELECT effect->'activate_on' AS activation) rule
        WHERE activation->>'event' = 'equipment_changed' AND (
            activation - ARRAY['event','operation','slot_key'] <> '{}'::jsonb
            OR COALESCE(activation->>'operation','') NOT IN ('equip','unequip')
            OR (activation ? 'slot_key' AND (
                jsonb_typeof(activation->'slot_key') IS DISTINCT FROM 'string'
                OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(
                        CASE WHEN jsonb_typeof(p_definition->'equipment_slots') = 'array'
                            THEN p_definition->'equipment_slots' ELSE '[]'::jsonb END
                    ) slot
                    WHERE slot->>'key' = activation->>'slot_key'
                )
            ))
        )
    );
$$;

CREATE FUNCTION private.apply_equipment_condition_triggers(p_character UUID,p_operation TEXT,p_slots JSONB)
RETURNS VOID LANGUAGE sql SET search_path = ''
AS $$
    SELECT private.activate_character_conditions(p_character, jsonb_agg(effect.value ORDER BY effect.position))
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id=character.sheet_publication_id
    CROSS JOIN LATERAL jsonb_array_elements(publication.definition->'effects') WITH ORDINALITY effect(value,position)
    CROSS JOIN LATERAL (SELECT effect.value->'activate_on' AS activation) rule
    WHERE character.id=p_character AND jsonb_array_length(p_slots)>0
        AND activation->>'event'='equipment_changed' AND activation->>'operation'=p_operation
        AND (NOT activation ? 'slot_key' OR p_slots ? (activation->>'slot_key'));
$$;

CREATE OR REPLACE FUNCTION private.release_traded_equipment(p_offer UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    affected RECORD;
BEGIN
    FOR affected IN WITH removed AS (
        DELETE FROM private.character_equipped_items worn
        USING public.trade_offer_lines line, public.character_inventory stock
        WHERE line.offer_id=p_offer AND line.stack_id=worn.stack_id AND stock.id=line.stack_id AND stock.quantity=line.quantity
        RETURNING worn.character_id, worn.configuration->'slot_keys' AS slots
    )
    SELECT removed.character_id, jsonb_agg(DISTINCT slot.value) AS slots
    FROM removed CROSS JOIN LATERAL jsonb_array_elements(removed.slots) slot(value)
    GROUP BY removed.character_id ORDER BY removed.character_id
    LOOP
        PERFORM private.apply_equipment_condition_triggers(affected.character_id,'unequip',affected.slots);
        PERFORM private.refresh_character_equipment(affected.character_id);
    END LOOP;
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    equipment TEXT := pg_get_functiondef('public.change_character_equipment(uuid,uuid,uuid,uuid,boolean)'::regprocedure);
    validation_marker CONSTANT TEXT := 'IF NOT private.valid_equipment_sets(p_definition)';
    activation_marker CONSTANT TEXT := $$IF activation->>'event' = 'action_used' THEN$$;
    declaration_marker CONSTANT TEXT := '    receipt RECORD;';
    equip_marker CONSTANT TEXT := $old$            PERFORM private.refresh_character_equipment(p_character);
        ELSIF NOT p_equipped THEN$old$;
    unequip_marker CONSTANT TEXT := $old$            DELETE FROM private.character_equipped_items WHERE character_id=p_character AND stack_id=p_stack;
            IF FOUND THEN PERFORM private.refresh_character_equipment(p_character); END IF;$old$;
BEGIN
    IF strpos(validator,validation_marker)=0 OR strpos(validator,activation_marker)=0
        OR strpos(equipment,declaration_marker)=0 OR strpos(equipment,equip_marker)=0 OR strpos(equipment,unequip_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected equipment condition extension point';
    END IF;
    validator := replace(validator,validation_marker,
        'IF NOT private.valid_equipment_condition_triggers(p_definition) THEN RETURN false; END IF; '||validation_marker);
    EXECUTE replace(validator,activation_marker,
        $$IF activation->>'event' = 'equipment_changed' THEN CONTINUE; END IF; $$||activation_marker);
    equipment := replace(equipment,declaration_marker,declaration_marker||E'\n    changed_slots JSONB;');
    equipment := replace(equipment,equip_marker,
        $$            PERFORM private.apply_equipment_condition_triggers(p_character,'equip',item.configuration->'slot_keys');
$$||equip_marker);
    EXECUTE replace(equipment,unequip_marker,$extension$            DELETE FROM private.character_equipped_items
            WHERE character_id=p_character AND stack_id=p_stack
            RETURNING configuration->'slot_keys' INTO changed_slots;
            IF FOUND THEN
                PERFORM private.apply_equipment_condition_triggers(p_character,'unequip',changed_slots);
                PERFORM private.refresh_character_equipment(p_character);
            END IF;$extension$);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_equipment_condition_triggers(JSONB),
    private.apply_equipment_condition_triggers(UUID,TEXT,JSONB) FROM PUBLIC;

COMMIT;
