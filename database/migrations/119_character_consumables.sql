BEGIN;

ALTER TABLE public.items ADD COLUMN item_rules JSONB;

CREATE FUNCTION private.valid_item_rules(p_rules JSONB, p_type TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = ''
AS $$
DECLARE
    properties JSONB := p_rules->'properties';
    recipe JSONB := p_rules->'consumable';
    field TEXT;
    value JSONB;
    amount NUMERIC;
BEGIN
    IF p_rules IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(p_rules) <> 'object' OR p_rules - ARRAY['properties','consumable'] <> '{}'::jsonb THEN RETURN false; END IF;
    IF properties IS NOT NULL THEN
        IF jsonb_typeof(properties) <> 'object'
            OR properties - ARRAY['weight','capacity','durability','uses','custom'] <> '{}'::jsonb THEN RETURN false; END IF;
        FOR field,value IN SELECT * FROM jsonb_each(properties - 'custom') LOOP
            IF jsonb_typeof(value) <> 'number' THEN RETURN false; END IF;
            amount := value::numeric;
            IF amount NOT BETWEEN 0 AND 1000000 OR (field='uses' AND amount<1)
                OR (field IN ('durability','uses') AND amount<>trunc(amount)) THEN RETURN false; END IF;
        END LOOP;
        IF properties ? 'custom' THEN
            IF jsonb_typeof(properties->'custom') <> 'object'
                OR (SELECT count(*) FROM jsonb_each(properties->'custom')) > 20 THEN RETURN false; END IF;
            FOR field,value IN SELECT * FROM jsonb_each(properties->'custom') LOOP
                IF field !~ '^[a-z][a-z0-9_]{0,39}$' OR NOT (CASE jsonb_typeof(value)
                    WHEN 'string' THEN length(value#>>'{}')<=500
                    WHEN 'number' THEN value::numeric BETWEEN -1000000 AND 1000000
                    WHEN 'boolean' THEN true ELSE false END) THEN RETURN false; END IF;
            END LOOP;
        END IF;
    END IF;
    IF recipe IS NULL THEN RETURN true; END IF;
    IF p_type IS DISTINCT FROM 'consumable' OR jsonb_typeof(recipe) <> 'object'
        OR recipe - ARRAY['prerequisites','recover','apply_conditions','remove_conditions','action_key','grant_ability'] <> '{}'::jsonb
        OR (recipe ? 'prerequisites' AND jsonb_typeof(recipe->'prerequisites') <> 'array') THEN RETURN false; END IF;
    FOREACH field IN ARRAY ARRAY['apply_conditions','remove_conditions'] LOOP
        value := recipe->field;
        IF value IS NULL THEN CONTINUE; END IF;
        IF jsonb_typeof(value) <> 'array' THEN RETURN false; END IF;
        IF jsonb_array_length(value)>20 OR jsonb_array_length(value)<>(SELECT count(DISTINCT entry) FROM jsonb_array_elements(value) entry)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(value) entry
                WHERE jsonb_typeof(entry)<>'string' OR entry#>>'{}' !~ '^[a-z][a-z0-9_]{0,39}$') THEN RETURN false; END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(recipe->'apply_conditions') entry(key)
        WHERE recipe->'remove_conditions' ? entry.key) THEN RETURN false; END IF;
    IF recipe ? 'action_key' AND (jsonb_typeof(recipe->'action_key') <> 'string'
        OR recipe->>'action_key' !~ '^[a-z][a-z0-9_]{0,39}$') THEN RETURN false; END IF;
    FOREACH field IN ARRAY ARRAY['recover','grant_ability'] LOOP
        value := recipe->field;
        IF value IS NULL THEN CONTINUE; END IF;
        IF jsonb_typeof(value) <> 'object' THEN RETURN false; END IF;
        IF field='recover' THEN
            IF value - ARRAY['resource_key','amount'] <> '{}'::jsonb
                OR jsonb_typeof(value->'resource_key') IS DISTINCT FROM 'string'
                OR value->>'resource_key' !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(value->'amount') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
            amount := (value->'amount')::numeric;
            IF amount NOT BETWEEN 1 AND 1000000 OR amount<>trunc(amount) THEN RETURN false; END IF;
        ELSE
            IF value - ARRAY['key','duration_minutes'] <> '{}'::jsonb
                OR jsonb_typeof(value->'key') IS DISTINCT FROM 'string' OR value->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
                OR jsonb_typeof(value->'duration_minutes') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
            amount := (value->'duration_minutes')::numeric;
            IF amount NOT BETWEEN 1 AND 1440 OR amount<>trunc(amount) THEN RETURN false; END IF;
        END IF;
    END LOOP;
    RETURN recipe ?| ARRAY['recover','action_key','grant_ability']
        OR COALESCE(jsonb_array_length(recipe->'apply_conditions'),0)>0
        OR COALESCE(jsonb_array_length(recipe->'remove_conditions'),0)>0;
END;
$$;

CREATE FUNCTION private.consumable_matches_sheet(p_recipe JSONB,p_definition JSONB)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
    SELECT p_definition IS NOT NULL
        AND private.valid_sheet_prerequisites(jsonb_build_object('steps',p_definition->'steps','actions',jsonb_build_array(p_recipe)))
        AND (NOT p_recipe ? 'recover' OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'resources') resource
            WHERE resource->>'key'=p_recipe#>>'{recover,resource_key}'))
        AND (NOT p_recipe ? 'grant_ability' OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'abilities') ability
            WHERE ability->>'key'=p_recipe#>>'{grant_ability,key}'))
        AND (NOT p_recipe ? 'action_key' OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'actions') action
            WHERE action->>'key'=p_recipe->>'action_key' AND action->'requires_target' IS DISTINCT FROM 'true'::jsonb))
        AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(COALESCE(p_recipe->'apply_conditions','[]') || COALESCE(p_recipe->'remove_conditions','[]')) entry(key)
            WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'effects') effect WHERE effect->>'key'=entry.key)
        );
$$;

CREATE FUNCTION private.guard_item_rules()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    definition JSONB;
BEGIN
    IF NOT private.valid_item_rules(NEW.item_rules,NEW.item_type) THEN
        RAISE EXCEPTION 'Invalid item rules' USING ERRCODE='23514';
    END IF;
    IF NEW.item_rules ? 'consumable'
        AND (TG_OP='INSERT' OR NEW.item_rules->'consumable' IS DISTINCT FROM OLD.item_rules->'consumable'
             OR NEW.game_system_id IS DISTINCT FROM OLD.game_system_id) THEN
        SELECT publication.definition INTO definition
        FROM private.sheet_editorial_state sheet JOIN private.sheet_publications publication ON publication.id=sheet.published_id
        WHERE sheet.game_system_id=NEW.game_system_id;
        IF NOT private.consumable_matches_sheet(NEW.item_rules->'consumable',definition) THEN
            RAISE EXCEPTION 'Item rules require compatible sheet features' USING ERRCODE='23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_item_rules BEFORE INSERT OR UPDATE OF item_rules,item_type,game_system_id ON public.items
FOR EACH ROW EXECUTE FUNCTION private.guard_item_rules();

CREATE TABLE private.character_consumption_requests (
    character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    stack_id UUID NOT NULL,
    result JSONB NOT NULL,
    PRIMARY KEY (character_id,request_id)
);
ALTER TABLE private.character_consumption_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_consumption_requests FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.consume_character_item(p_system UUID,p_character UUID,p_stack UUID,p_request UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    definition JSONB;
    recipe JSONB;
    v_quantity INTEGER;
    saved RECORD;
    basis_attributes JSONB;
    v_resource_key TEXT;
    before_value INTEGER;
    after_value INTEGER;
    effects JSONB;
    result JSONB;
    action_result JSONB;
BEGIN
    IF p_stack IS NULL OR p_request IS NULL THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor)
        OR NOT private.system_module_enabled(p_system,'inventory') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    SELECT publication.definition INTO definition
    FROM public.characters c JOIN private.sheet_publications publication ON publication.id=c.sheet_publication_id
    WHERE c.id=p_character AND c.game_system_id=p_system AND c.user_id=actor AND c.status='active'
    FOR NO KEY UPDATE OF c;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
    SELECT receipt.stack_id,receipt.result INTO saved FROM private.character_consumption_requests receipt
    WHERE receipt.character_id=p_character AND receipt.request_id=p_request;
    IF FOUND THEN
        IF saved.stack_id<>p_stack THEN RETURN jsonb_build_object('status','conflict'); END IF;
        RETURN jsonb_build_object('status','ok','data',saved.result);
    END IF;
    SELECT stack.quantity, item.item_rules->'consumable' INTO v_quantity,recipe
    FROM public.character_inventory stack JOIN public.items item ON item.id=stack.item_id AND item.game_system_id=p_system
    WHERE stack.id=p_stack AND stack.character_id=p_character
        AND item.item_type='consumable' AND NOT item.is_archived
        AND NOT EXISTS (SELECT 1 FROM private.character_equipped_items worn WHERE worn.stack_id=p_stack)
    FOR UPDATE OF stack FOR SHARE OF item;
    IF NOT FOUND OR recipe IS NULL OR NOT private.consumable_matches_sheet(recipe,definition) THEN
        RETURN jsonb_build_object('status','unavailable');
    END IF;
    BEGIN
        IF NOT private.reconcile_character_effect_expiry(p_character) THEN
            RAISE EXCEPTION 'Invalid sheet after condition expiry' USING ERRCODE='22023';
        END IF;
        SELECT c.attributes INTO basis_attributes FROM public.characters c WHERE c.id=p_character;
        IF NOT private.sheet_prerequisites_met(recipe->'prerequisites',basis_attributes,
            private.sheet_prerequisite_level(p_character,jsonb_build_object('actions',jsonb_build_array(recipe)))) THEN
            RAISE EXCEPTION 'Prerequisite not met' USING ERRCODE='P4191';
        END IF;

        IF recipe ? 'recover' THEN
            v_resource_key := recipe#>>'{recover,resource_key}';
            SELECT state.current_value, least(state.maximum,state.current_value+(recipe#>>'{recover,amount}')::integer)
            INTO STRICT before_value,after_value FROM private.character_resources state
            WHERE state.character_id=p_character AND state.resource_key=v_resource_key;
            IF before_value<>after_value THEN
                WITH recovered AS (
                    UPDATE private.character_resources state SET current_value=after_value,revision=state.revision+1
                    WHERE state.character_id=p_character AND state.resource_key=v_resource_key
                    RETURNING state.resource_key,state.revision,state.maximum
                )
                INSERT INTO private.character_resource_history(character_id,resource_key,revision,previous_value,current_value,
                    previous_maximum,maximum,actor_user_id,operation)
                SELECT p_character,recovered.resource_key,revision,before_value,after_value,maximum,maximum,actor,'recover' FROM recovered;
            END IF;
        END IF;

        UPDATE private.character_effect_states SET active=false,revision=revision+1,expires_at=NULL,changed_by=actor,changed_at=clock_timestamp()
        WHERE character_id=p_character AND active AND recipe->'remove_conditions' ? effect_key;
        SELECT jsonb_agg(effect.value ORDER BY effect.position) INTO effects
        FROM jsonb_array_elements(definition->'effects') WITH ORDINALITY effect(value,position)
        WHERE recipe->'apply_conditions' ? (effect.value->>'key')
            OR (NOT COALESCE(recipe->'remove_conditions' ? (effect.value->>'key'),false)
                AND effect.value#>>'{activate_on,event}'='resource_threshold'
                AND effect.value#>>'{activate_on,resource_key}'=v_resource_key
                AND effect.value#>>'{activate_on,direction}'='at_or_above'
                AND before_value<(effect.value#>>'{activate_on,threshold}')::integer
                AND after_value>=(effect.value#>>'{activate_on,threshold}')::integer);
        PERFORM private.activate_character_conditions(p_character,effects);
        UPDATE public.characters SET attributes=attributes WHERE id=p_character;

        IF recipe ? 'grant_ability' THEN
            IF NOT private.set_character_ability_grant(p_system,p_character,recipe#>>'{grant_ability,key}','consumable',p_stack::text,
                true,clock_timestamp()+make_interval(mins=>(recipe#>>'{grant_ability,duration_minutes}')::integer)) THEN
                RAISE EXCEPTION 'Ability unavailable' USING ERRCODE='P4191';
            END IF;
        END IF;
        IF recipe ? 'action_key' THEN
            action_result := public.execute_character_sheet_action(p_system,p_character,recipe->>'action_key',gen_random_uuid());
            IF action_result->>'status'='formula_error' THEN RAISE EXCEPTION 'Invalid action calculation' USING ERRCODE='22023'; END IF;
            IF action_result->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'Action unavailable' USING ERRCODE='P4191'; END IF;
        END IF;

        IF v_quantity=1 THEN DELETE FROM public.character_inventory WHERE id=p_stack;
        ELSE UPDATE public.character_inventory stack SET quantity=stack.quantity-1 WHERE id=p_stack; END IF;
        result := jsonb_build_object('quantity',v_quantity-1,'recovered',COALESCE(after_value-before_value,0));
        INSERT INTO private.character_consumption_requests VALUES(p_character,p_request,p_stack,result);
    EXCEPTION WHEN SQLSTATE 'P4191' THEN
        RETURN jsonb_build_object('status','ineligible');
    WHEN invalid_parameter_value OR numeric_value_out_of_range OR floating_point_exception OR check_violation THEN
        RETURN jsonb_build_object('status','formula_error');
    END;
    RETURN jsonb_build_object('status','ok','data',result);
END;
$$;

DO $migration$
DECLARE
    store TEXT := pg_get_functiondef('private.manage_store_administration(text,uuid,uuid,jsonb)'::regprocedure);
    catalog TEXT := pg_get_functiondef('private.store_catalog_item(uuid)'::regprocedure);
    keys CONSTANT TEXT := $$p_payload-ARRAY['name','description','item_type','image_url','image_path','category_id','rarity_id','expected_revision','equipment']$$;
    on_create CONSTANT TEXT := $$image_url,category_id,rarity_id) VALUES(id,p_system$$;
    create_values CONSTANT TEXT := $$p_payload->>'image_url',category,rarity);$$;
    on_update CONSTANT TEXT := $$rarity_id=rarity,updated_at=now() WHERE public.items.id=p_resource; END IF;$$;
    on_duplicate CONSTANT TEXT := $$category_id,rarity_id,rules_data) VALUES(id,p_system$$;
    duplicate_values CONSTANT TEXT := $$row_item.category_id,row_item.rarity_id,row_item.rules_data);$$;
    catalog_marker CONSTANT TEXT := $$FROM public.items item LEFT JOIN$$;
BEGIN
    IF strpos(store,keys)=0 OR strpos(store,on_create)=0 OR strpos(store,create_values)=0
        OR strpos(store,on_update)=0 OR strpos(store,on_duplicate)=0 OR strpos(store,duplicate_values)=0
        OR strpos(catalog,catalog_marker)=0 THEN RAISE EXCEPTION 'Unexpected item rule extension point'; END IF;
    store := replace(store,keys,$$p_payload-ARRAY['name','description','item_type','image_url','image_path','category_id','rarity_id','expected_revision','equipment','item_rules']$$);
    store := replace(store,on_create,$$image_url,category_id,rarity_id,item_rules) VALUES(id,p_system$$);
    store := replace(store,create_values,$$p_payload->>'image_url',category,rarity,nullif(p_payload->'item_rules','null'::jsonb));$$);
    store := replace(store,on_update,$extension$rarity_id=rarity,
        item_rules=CASE WHEN p_payload ? 'item_rules' THEN nullif(p_payload->'item_rules','null'::jsonb)
            WHEN p_payload->>'item_type'='consumable' THEN row_item.item_rules ELSE row_item.item_rules-'consumable' END,
        updated_at=now() WHERE public.items.id=p_resource; END IF;$extension$);
    store := replace(store,on_duplicate,$$category_id,rarity_id,rules_data,item_rules) VALUES(id,p_system$$);
    EXECUTE replace(store,duplicate_values,$$row_item.category_id,row_item.rarity_id,row_item.rules_data,row_item.item_rules);$$);
    EXECUTE replace(catalog,catalog_marker,$$|| CASE WHEN item.item_rules IS NOT NULL THEN jsonb_build_object('item_rules',item.item_rules) ELSE '{}'::jsonb END
    FROM public.items item LEFT JOIN$$);
END;
$migration$;

REVOKE ALL ON FUNCTION private.valid_item_rules(JSONB,TEXT),private.consumable_matches_sheet(JSONB,JSONB),
    private.guard_item_rules(),public.consume_character_item(UUID,UUID,UUID,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_character_item(UUID,UUID,UUID,UUID) TO authenticated;

COMMIT;
