BEGIN;

CREATE FUNCTION pg_temp.verify(ok BOOLEAN, message TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION '%', message; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    system_id UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    result JSONB;
    definition JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","show_on_card":false,"required":true},
        {"key":"impact","label":"Impacto","type":"number","position":1,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"modifier","reference":"effective","key":"strength"}},
        {"key":"guard","label":"Defesa","type":"number","position":2,"width":"full","show_on_card":false,"required":true,
         "formula":{"kind":"call","name":"if","args":[{"kind":"condition","key":"invalid"},
           {"kind":"binary","operator":"/","left":{"kind":"number","value":10},"right":
            {"kind":"binary","operator":"-","left":{"kind":"field","key":"strength"},"right":{"kind":"number","value":1}}},
           {"kind":"condition","key":"boost"}]}},
        {"key":"agility","label":"Agilidade","type":"number","position":3,"width":"full","show_on_card":false,"required":false}
      ]}],"effects":[
        {"key":"dampener","label":"Enfraquecido","duration_minutes":5,"modifier":{"target_key":"strength","amount":-2},
         "activate_on":{"event":"attribute_threshold","attribute_key":"strength","direction":"at_or_below","threshold":5.5}},
        {"key":"boost","label":"Impulso",
         "activate_on":{"event":"attribute_threshold","attribute_key":"strength","direction":"at_or_above","threshold":8}},
        {"key":"optional","label":"Agilidade treinada",
         "activate_on":{"event":"attribute_threshold","attribute_key":"agility","direction":"at_or_above","threshold":3}},
        {"key":"manual","label":"Penalidade manual","modifier":{"target_key":"strength","amount":-6}},
        {"key":"invalid","label":"Inválido",
         "activate_on":{"event":"attribute_threshold","attribute_key":"strength","direction":"at_or_below","threshold":1}}
      ],"resources":[
        {"key":"energy","label":"Energia","minimum":0,"initial":10,"maximum":20,"edit_mode":"player",
         "maximum_formula":{"kind":"modifier","reference":"effective","key":"strength"}}
      ]}';
BEGIN
    PERFORM pg_temp.verify(private.is_valid_character_sheet_definition(definition), 'Valid attribute threshold rejected');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,attribute_key}', '"impact"')), 'Calculated attribute target accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,attribute_key}', '"missing"')), 'Unknown attribute target accepted');
    PERFORM pg_temp.verify(NOT private.is_valid_character_sheet_definition(jsonb_set(definition,
        '{effects,0,activate_on,threshold}', '9007199254740991')), 'Unreachable attribute threshold accepted');
    PERFORM pg_temp.verify(NOT has_function_privilege('anon','public.set_character_base_attribute(uuid,uuid,text,numeric,bigint)','EXECUTE'),
        'Anonymous attribute change permitted');

    INSERT INTO auth.users(id,email) VALUES (owner_id,owner_id || '@example.invalid'), (player_id,player_id || '@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,owner_user_id)
    VALUES (system_id,'attribute-effects-' || system_id,'Attribute thresholds',owner_id);
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES (system_id,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes,sheet_revision)
    VALUES (hero,player_id,system_id,'Hero','{"strength":10}',900);
    UPDATE public.characters SET sheet_revision = 500, attributes = attributes || '{"impact":900}' WHERE id = hero;
    PERFORM pg_temp.verify((SELECT sheet_revision = 1 AND attributes @> '{"strength":10,"impact":10}'
        FROM public.characters WHERE id = hero), 'Forged revision or calculated value was trusted');

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'strength',5.5,1)->>'status' = 'not_found',
        'Owner edited another player character through the own-character endpoint');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'manual',true,0)->>'status' = 'ok',
        'Manual effect could not be applied');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,0,revision}' = '0',
        'Effective attribute change triggered a condition watching the base value');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero,'manual',false,1)->>'status' = 'ok',
        'Could not remove the manual condition');

    PERFORM set_config('request.jwt.claim.sub',player_id::text,true);
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'impact',2,3)->>'status' = 'invalid_input',
        'Calculated attribute was editable');
    result := public.set_character_base_attribute(system_id,hero,'strength',5.5,3);
    PERFORM pg_temp.verify(result#>>'{data,sheet_revision}' = '4'
        AND (SELECT (public.get_character_sheet_record(game_system_id,id)#>'{character,attributes}') @> '{"strength":5.5,"impact":3.5}' FROM public.characters WHERE id = hero),
        'Decimal boundary did not activate the condition and persist the base value');
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'strength',9,3)->>'status' = 'conflict',
        'A stale edit was applied');
    result := public.set_character_base_attribute(system_id,hero,'strength',8,4);
    PERFORM pg_temp.verify(result#>>'{data,sheet_revision}' = '5'
        AND (SELECT (public.get_character_sheet_record(game_system_id,id)#>'{character,attributes}') @> '{"guard":1,"impact":6}' FROM public.characters WHERE id = hero),
        'Upward boundary did not activate the second condition');
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'strength',1,5)->>'status' = 'formula_error',
        'Invalid formula did not reject the attribute change');
    RESET ROLE;
    PERFORM pg_temp.verify((SELECT sheet_revision = 5 AND attributes @> '{"strength":8,"impact":6}'
        FROM public.characters WHERE id = hero) AND (SELECT maximum = 6 AND current_value = 3
        FROM private.character_resources WHERE character_id = hero)
        AND NOT EXISTS (SELECT 1 FROM private.character_effect_states WHERE character_id = hero AND effect_key = 'invalid'),
        'Invalid formula wrote part of the attribute transaction');

    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'agility',4,5)#>>'{data,sheet_revision}' = '6',
        'Could not fill optional attribute');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,2,revision}' = '0',
        'Filling a blank attribute was treated as a crossing');
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'agility',1,6)#>>'{data,sheet_revision}' = '7',
        'Could not lower the optional attribute');
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'agility',3,7)#>>'{data,sheet_revision}' = '8',
        'Could not raise the optional attribute');
    PERFORM pg_temp.verify(public.character_effect_state(system_id,hero)#>>'{data,effects,2,active}' = 'true',
        'Upward crossing of previously empty attribute did not activate the condition');
    PERFORM pg_temp.verify(public.set_character_base_attribute(system_id,hero,'agility',3,8)#>>'{data,sheet_revision}' = '8',
        'No-op changed the sheet revision');
    RESET ROLE;
END;
$$;

ROLLBACK;
