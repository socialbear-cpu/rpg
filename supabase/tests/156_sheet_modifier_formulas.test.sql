BEGIN;
DO $$
DECLARE
    definition jsonb := '{
      "steps":[{"components":[
        {"key":"strength","type":"number","default_value":10},
        {"key":"x","type":"number"},{"key":"y","type":"number"},
        {"key":"total","type":"number","formula":{"kind":"modifier","reference":"effective","key":"strength"}},
        {"key":"bonus","type":"number","formula":{"kind":"modifier","reference":"modifier","key":"training"}}
      ]}],
      "modifiers":[
        {"key":"training","label":"Training","target_key":"strength","amount":0,
         "formula":{"kind":"binary","operator":"/","left":{"kind":"field","key":"x"},"right":{"kind":"field","key":"y"}}},
        {"key":"fixed","label":"Fixed","target_key":"strength","amount":1}
      ]}';
    result jsonb;
BEGIN
    result := private.resolve_sheet_state(definition, '{}', true, '{}')->'attributes';
    IF result ? 'bonus' OR result ? 'total' THEN RAISE EXCEPTION 'Premature adjustment'; END IF;
    result := private.resolve_sheet_state(definition, '{"x":5,"y":2}', false, '{}')->'attributes';
    IF result IS DISTINCT FROM '{"strength":10,"total":13.5,"bonus":2.5,"x":5,"y":2}'::jsonb THEN
        RAISE EXCEPTION 'Unexpected adjustment %', result;
    END IF;
    BEGIN
        PERFORM private.resolve_sheet_state(definition, '{"x":5,"y":0}', false, '{}');
        RAISE EXCEPTION 'Accepted zero divisor';
    EXCEPTION WHEN invalid_parameter_value OR division_by_zero THEN NULL;
    END;
    BEGIN
        PERFORM private.resolve_sheet_state(jsonb_set(definition, '{modifiers,0,formula,left,key}', '"total"'), '{}', true, '{}');
        RAISE EXCEPTION 'Accepted calculated input';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
END;
$$;
ROLLBACK;
