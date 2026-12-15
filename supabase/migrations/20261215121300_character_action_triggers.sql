BEGIN;

-- Keep the validator's identity so existing CHECK constraints use the extended rules.
DO $migration$
DECLARE
    source TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    marker CONSTANT TEXT := $$IF activation IN ('"level_up"'::jsonb, '"rest"'::jsonb) THEN CONTINUE; END IF;$$;
    action_rule CONSTANT TEXT := $rule$
        IF activation->>'event' = 'action_used' THEN
            IF jsonb_typeof(activation) IS DISTINCT FROM 'object'
                OR jsonb_typeof(activation->'action_key') IS DISTINCT FROM 'string'
                OR activation - ARRAY['event', 'action_key'] <> '{}'::jsonb
                OR NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(p_definition->'actions') action
                    WHERE action->>'key' = activation->>'action_key'
                ) THEN RETURN false; END IF;
            CONTINUE;
        END IF;$rule$;
BEGIN
    IF (length(source) - length(replace(source, marker, ''))) <> length(marker) THEN
        RAISE EXCEPTION 'Unexpected sheet activation validator';
    END IF;
    EXECUTE replace(source, marker, marker || action_rule);
END;
$migration$;

CREATE FUNCTION private.activate_action_conditions()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
    effects JSONB;
BEGIN
    SELECT jsonb_agg(effect) INTO effects
    FROM public.characters character
    JOIN private.sheet_publications publication ON publication.id = character.sheet_publication_id
    CROSS JOIN LATERAL jsonb_array_elements(publication.definition->'effects') effect
    WHERE character.id = NEW.character_id
        AND effect#>>'{activate_on,event}' = 'action_used'
        AND effect#>>'{activate_on,action_key}' = NEW.action_key;

    IF private.activate_character_conditions(NEW.character_id, effects) THEN
        UPDATE public.characters SET attributes = attributes WHERE id = NEW.character_id;
    END IF;
    RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.activate_action_conditions() FROM PUBLIC, anon, authenticated;

-- Replays read the saved execution. Only a new execution emits an action-use event.
CREATE TRIGGER activate_action_conditions
    AFTER INSERT ON private.character_sheet_action_executions
    FOR EACH ROW EXECUTE FUNCTION private.activate_action_conditions();

COMMIT;
