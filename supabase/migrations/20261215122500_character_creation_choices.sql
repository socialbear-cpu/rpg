BEGIN;

CREATE FUNCTION private.creation_integer(p_value JSONB,p_min NUMERIC,p_max NUMERIC)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path=''
AS $$
    SELECT CASE WHEN jsonb_typeof(p_value)='number' THEN
        p_value::numeric BETWEEN p_min AND p_max AND p_value::numeric=trunc(p_value::numeric) ELSE false END;
$$;

CREATE FUNCTION private.creation_grant_definitions(p_creation JSONB)
RETURNS SETOF JSONB LANGUAGE sql IMMUTABLE SET search_path=''
AS $$
    SELECT template->'grants' FROM jsonb_array_elements(p_creation->'templates') template WHERE template ? 'grants'
    UNION ALL
    SELECT option->'grants' FROM jsonb_array_elements(p_creation->'groups') group_rule
    CROSS JOIN LATERAL jsonb_array_elements(group_rule->'options') option WHERE option ? 'grants';
$$;

CREATE FUNCTION private.valid_sheet_creation(p_definition JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path=''
AS $$
DECLARE
    creation JSONB := p_definition->'creation';
    catalogue JSONB;
    entry JSONB;
    field JSONB;
    fields JSONB;
    rule JSONB;
    option JSONB;
    grant_data JSONB;
    preset RECORD;
    seen TEXT[] := ARRAY[]::text[];
    min_value INTEGER;
    max_value INTEGER;
BEGIN
    IF creation IS NULL THEN RETURN true; END IF;
    IF jsonb_typeof(creation)<>'object' OR creation-ARRAY['budgets','groups','templates','requires_approval']<>'{}'
        OR (creation ? 'requires_approval' AND jsonb_typeof(creation->'requires_approval')<>'boolean') THEN RETURN false; END IF;
    SELECT COALESCE(jsonb_agg(component),'[]') INTO fields
    FROM jsonb_array_elements(p_definition->'steps') step
    CROSS JOIN LATERAL jsonb_array_elements(step->'components') component
    WHERE component->>'type'<>'visual_composition' AND NOT component ? 'formula'
        AND component#>>'{access,read}' IS DISTINCT FROM 'master'
        AND (NOT component ? 'access' OR component#>>'{access,write}' IN ('creation','player'))
        AND (NOT component ? 'views' OR component->'views' ? 'creation');
    FOREACH catalogue IN ARRAY ARRAY[creation->'budgets',creation->'groups',creation->'templates'] LOOP
        IF catalogue IS NULL THEN CONTINUE; END IF;
        IF jsonb_typeof(catalogue)<>'array' OR jsonb_array_length(catalogue)>20 OR jsonb_array_length(catalogue)<>
            (SELECT count(DISTINCT COALESCE(row->>'key',row->>'field_key')) FROM jsonb_array_elements(catalogue) row) THEN RETURN false; END IF;
    END LOOP;
    IF jsonb_array_length(creation->'budgets')>10 THEN RETURN false; END IF;
    FOR entry IN SELECT value FROM jsonb_array_elements(creation->'budgets') LOOP
        IF jsonb_typeof(entry->'key') IS DISTINCT FROM 'string' OR entry->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string' OR length(btrim(entry->>'label')) NOT BETWEEN 1 AND 80
            OR entry-ARRAY['key','label','points','fields']<>'{}'
            OR NOT private.creation_integer(entry->'points',0,1000000)
            OR jsonb_typeof(entry->'fields') IS DISTINCT FROM 'array' OR jsonb_array_length(entry->'fields') NOT BETWEEN 1 AND 20 THEN RETURN false; END IF;
        FOR rule IN SELECT value FROM jsonb_array_elements(entry->'fields') LOOP
            IF rule-ARRAY['field_key','minimum','maximum','costs']<>'{}'
                OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(fields) f WHERE f->>'key'=rule->>'field_key' AND f->>'type'='number')
                OR rule->>'field_key'=ANY(seen) OR NOT private.creation_integer(rule->'minimum',-1000000,1000000)
                OR NOT private.creation_integer(rule->'maximum',-1000000,1000000) THEN RETURN false; END IF;
            seen := array_append(seen,rule->>'field_key');
            min_value := (rule->'minimum')::numeric;
            max_value := (rule->'maximum')::numeric;
            IF max_value<min_value THEN RETURN false; END IF;
            IF rule ? 'costs' THEN
                IF jsonb_typeof(rule->'costs')<>'array' OR jsonb_array_length(rule->'costs')<>max_value-min_value
                    OR jsonb_array_length(rule->'costs')>40 OR EXISTS (
                        SELECT 1 FROM (SELECT value,lag(value) OVER (ORDER BY position) AS previous
                            FROM jsonb_array_elements(rule->'costs') WITH ORDINALITY cost(value,position)) cost
                        WHERE NOT private.creation_integer(value,0,1000000) OR value<previous
                    ) THEN RETURN false; END IF;
            END IF;
        END LOOP;
    END LOOP;
    FOR entry IN SELECT value FROM jsonb_array_elements(creation->'groups') LOOP
        SELECT value INTO field FROM jsonb_array_elements(fields) WHERE value->>'key'=entry->>'field_key'
            AND value->>'selection_mode'='multiple' AND value->>'type'='single_select' AND value->>'presentation' IS DISTINCT FROM 'canvas';
        IF NOT FOUND OR entry-ARRAY['field_key','minimum','maximum','options']<>'{}'
            OR NOT private.creation_integer(entry->'minimum',0,50)
            OR NOT private.creation_integer(entry->'maximum',1,jsonb_array_length(field->'options'))
            OR (entry->'minimum')::numeric>(entry->'maximum')::numeric THEN RETURN false; END IF;
        IF entry ? 'options' THEN
            IF jsonb_typeof(entry->'options')<>'array' OR jsonb_array_length(entry->'options')>50 OR jsonb_array_length(entry->'options')<>
                (SELECT count(DISTINCT row->>'value') FROM jsonb_array_elements(entry->'options') row) THEN RETURN false; END IF;
        END IF;
        FOR option IN SELECT value FROM jsonb_array_elements(entry->'options') LOOP
            IF jsonb_typeof(option->'value') IS DISTINCT FROM 'string' OR option-ARRAY['value','prerequisites','grants']<>'{}'
                OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(field->'options') o WHERE COALESCE(o->>'value',o->>'label')=option->>'value')
                OR NOT private.valid_sheet_prerequisites(jsonb_build_object('steps',jsonb_build_array(jsonb_build_object('components',fields)),
                    'actions',jsonb_build_array(option)))
                OR EXISTS (SELECT 1 FROM jsonb_array_elements(option->'prerequisites') r
                    WHERE r->>'kind'='level' OR r->>'field_key'=entry->>'field_key') THEN RETURN false; END IF;
        END LOOP;
    END LOOP;
    FOR entry IN SELECT value FROM jsonb_array_elements(creation->'templates') LOOP
        IF jsonb_typeof(entry->'key') IS DISTINCT FROM 'string' OR entry->>'key' !~ '^[a-z][a-z0-9_]{0,39}$'
            OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string' OR length(btrim(entry->>'label')) NOT BETWEEN 1 AND 80
            OR entry-ARRAY['key','label','values','grants']<>'{}' OR jsonb_typeof(entry->'values') IS DISTINCT FROM 'object'
            OR (SELECT count(*) FROM jsonb_each(entry->'values'))>50 THEN RETURN false; END IF;
        FOR preset IN SELECT * FROM jsonb_each(entry->'values') LOOP
            SELECT value INTO field FROM jsonb_array_elements(fields) WHERE value->>'key'=preset.key;
            IF NOT FOUND THEN RETURN false; END IF;
            IF field->>'type'='number' THEN
                IF jsonb_typeof(preset.value)<>'number' OR abs(preset.value::numeric)>9007199254740991 THEN RETURN false; END IF;
            ELSIF field->>'type'='single_select' THEN
                IF field->>'selection_mode'='multiple' THEN
                    IF jsonb_typeof(preset.value)<>'array' OR jsonb_array_length(preset.value)<>(
                        SELECT count(DISTINCT selected) FROM jsonb_array_elements(preset.value) selected) THEN RETURN false; END IF;
                ELSIF jsonb_typeof(preset.value)<>'string' THEN RETURN false; END IF;
                IF EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(preset.value)='array'
                    THEN preset.value ELSE jsonb_build_array(preset.value) END) selected
                    WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(field->'options') o
                        WHERE to_jsonb(COALESCE(o->>'value',o->>'label'))=selected)) THEN RETURN false; END IF;
            ELSIF jsonb_typeof(preset.value)<>'string' OR length(preset.value#>>'{}') NOT BETWEEN 1 AND 10000 THEN
                RETURN false;
            END IF;
        END LOOP;
    END LOOP;
    FOR grant_data IN SELECT private.creation_grant_definitions(creation) LOOP
        IF jsonb_typeof(grant_data)<>'object' OR grant_data-ARRAY['items','ability_keys','effect_keys']<>'{}'
            OR NOT private.equipment_bonuses_valid(p_definition,grant_data-'items') THEN RETURN false; END IF;
        IF grant_data ? 'items' THEN
            IF jsonb_typeof(grant_data->'items')<>'array' OR jsonb_array_length(grant_data->'items')>20
                OR jsonb_array_length(grant_data->'items')<>(SELECT count(DISTINCT lower(item->>'item_id'))
                    FROM jsonb_array_elements(grant_data->'items') item) OR EXISTS (
                    SELECT 1 FROM jsonb_array_elements(grant_data->'items') item
                    WHERE item-ARRAY['item_id','quantity']<>'{}' OR jsonb_typeof(item->'item_id') IS DISTINCT FROM 'string'
                        OR item->>'item_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        OR NOT private.creation_integer(item->'quantity',1,1000)
                ) THEN RETURN false; END IF;
        END IF;
    END LOOP;
    RETURN true;
EXCEPTION WHEN invalid_parameter_value OR invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

CREATE FUNCTION private.creation_answers_valid(p_creation JSONB,p_attributes JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path=''
AS $$
DECLARE
    budget JSONB;
    allocation JSONB;
    group_rule JSONB;
    selected JSONB;
    increments INTEGER;
    spent BIGINT;
BEGIN
    FOR budget IN SELECT value FROM jsonb_array_elements(p_creation->'budgets') LOOP
        spent := 0;
        FOR allocation IN SELECT value FROM jsonb_array_elements(budget->'fields') LOOP
            IF NOT private.creation_integer(p_attributes->(allocation->>'field_key'),
                (allocation->'minimum')::numeric,(allocation->'maximum')::numeric) THEN RETURN false; END IF;
            increments := (p_attributes->(allocation->>'field_key'))::numeric-(allocation->'minimum')::numeric;
            spent := spent + CASE WHEN allocation ? 'costs' THEN (
                SELECT COALESCE(sum(value::numeric),0) FROM jsonb_array_elements(allocation->'costs')
                    WITH ORDINALITY cost(value,position) WHERE cost.position<=increments
            ) ELSE increments END;
        END LOOP;
        IF spent>(budget->'points')::numeric THEN RETURN false; END IF;
    END LOOP;
    FOR group_rule IN SELECT value FROM jsonb_array_elements(p_creation->'groups') LOOP
        selected := COALESCE(p_attributes->(group_rule->>'field_key'),'[]');
        IF jsonb_array_length(selected) NOT BETWEEN (group_rule->'minimum')::numeric AND (group_rule->'maximum')::numeric
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(group_rule->'options') option
                WHERE selected ? (option->>'value') AND NOT private.sheet_prerequisites_met(option->'prerequisites',p_attributes,1))
            THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE TABLE private.character_creation_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    publication_id UUID NOT NULL REFERENCES private.sheet_publications(id),
    character_name TEXT NOT NULL,
    attributes JSONB NOT NULL,
    template_key TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX character_creation_requests_system_idx ON private.character_creation_requests(game_system_id,created_at DESC,id);
ALTER TABLE private.character_creation_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.character_creation_requests FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.materialize_creation(p_system UUID,p_user UUID,p_name TEXT,p_attributes JSONB,p_template TEXT,p_definition JSONB)
RETURNS public.characters LANGUAGE plpgsql SET search_path=''
AS $$
DECLARE
    creation JSONB := p_definition->'creation';
    template JSONB;
    new_character public.characters%ROWTYPE;
    answers JSONB;
    grants JSONB;
    grant_entry RECORD;
    intended_item UUID;
    effects JSONB;
BEGIN
    IF p_template IS NOT NULL THEN
        SELECT value INTO template FROM jsonb_array_elements(creation->'templates') WHERE value->>'key'=p_template;
        IF NOT FOUND THEN RAISE EXCEPTION 'Unknown creation template' USING ERRCODE='22023'; END IF;
    END IF;
    answers := COALESCE(template->'values','{}') || p_attributes;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_definition->'steps') step
        CROSS JOIN LATERAL jsonb_array_elements(step->'components') field
        WHERE answers ? (field->>'key') AND field ? 'access' AND field#>>'{access,write}' NOT IN ('creation','player'))
        THEN RAISE EXCEPTION 'Field cannot be set during creation' USING ERRCODE='42501'; END IF;
    INSERT INTO public.characters(user_id,game_system_id,character_name,attributes)
    VALUES(p_user,p_system,p_name,answers) RETURNING * INTO new_character;
    IF NOT private.creation_answers_valid(creation,new_character.attributes) THEN
        RAISE EXCEPTION 'Creation choices do not meet their requirements' USING ERRCODE='22023';
    END IF;
    SELECT COALESCE(jsonb_agg(g),'[]') INTO grants FROM (
        SELECT template->'grants' AS g WHERE template ? 'grants'
        UNION ALL SELECT option->'grants' FROM jsonb_array_elements(creation->'groups') group_rule
        CROSS JOIN LATERAL jsonb_array_elements(group_rule->'options') option
        WHERE option ? 'grants' AND (new_character.attributes->(group_rule->>'field_key')) ? (option->>'value')
    ) rules;
    FOR grant_entry IN SELECT (item->>'item_id')::uuid AS id,sum((item->>'quantity')::integer)::integer AS quantity
        FROM jsonb_array_elements(grants) grant_data CROSS JOIN LATERAL jsonb_array_elements(grant_data->'items') item
        GROUP BY (item->>'item_id')::uuid ORDER BY (item->>'item_id')::uuid LOOP
        SELECT id INTO intended_item FROM public.items WHERE id=grant_entry.id AND game_system_id=p_system AND NOT is_archived FOR SHARE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Creation item unavailable' USING ERRCODE='22023'; END IF;
        INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES(new_character.id,intended_item,grant_entry.quantity);
    END LOOP;
    INSERT INTO private.character_sheet_ability_grants(character_id,publication_id,ability_key,source,source_key)
    SELECT DISTINCT new_character.id,new_character.sheet_publication_id,entry.key,'creation','choices'
    FROM jsonb_array_elements(grants) grant_data CROSS JOIN LATERAL jsonb_array_elements_text(grant_data->'ability_keys') entry(key);
    SELECT jsonb_agg(effect) INTO effects FROM jsonb_array_elements(p_definition->'effects') effect
    WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(grants) grant_data WHERE grant_data->'effect_keys' ? (effect->>'key'));
    IF private.activate_character_conditions(new_character.id,effects) THEN
        UPDATE public.characters c SET attributes=c.attributes WHERE c.id=new_character.id RETURNING * INTO new_character;
    END IF;
    RETURN new_character;
END;
$$;

CREATE FUNCTION public.create_sheet_character(p_system UUID,p_name TEXT,p_attributes JSONB,p_template TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    publication RECORD;
    new_character public.characters%ROWTYPE;
    request_id UUID;
BEGIN
    IF actor IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
    IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 80 OR jsonb_typeof(p_attributes) IS DISTINCT FROM 'object'
        THEN RAISE EXCEPTION 'Invalid character' USING ERRCODE='22023'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    IF NOT private.system_entry_allowed(p_system,actor) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
    SELECT p.id,p.definition INTO publication FROM private.sheet_editorial_state s
    JOIN private.sheet_publications p ON p.id=s.published_id WHERE s.game_system_id=p_system;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sheet not found' USING ERRCODE='P0002'; END IF;
    IF publication.definition#>'{creation,requires_approval}'='true'::jsonb THEN
        -- Run the full creation validator, including initial grants, without leaving a playable character.
        BEGIN
            PERFORM private.materialize_creation(p_system,actor,btrim(p_name),p_attributes,p_template,publication.definition);
            RAISE EXCEPTION 'Validated creation request' USING ERRCODE='P0510';
        EXCEPTION WHEN SQLSTATE 'P0510' THEN NULL;
        END;
        INSERT INTO private.character_creation_requests(game_system_id,user_id,publication_id,character_name,attributes,template_key)
        VALUES(p_system,actor,publication.id,btrim(p_name),p_attributes,p_template) RETURNING id INTO request_id;
        RETURN jsonb_build_object('status','pending','request_id',request_id);
    END IF;
    new_character := private.materialize_creation(p_system,actor,btrim(p_name),p_attributes,p_template,publication.definition);
    RETURN jsonb_build_object('character',private.sheet_character_json(new_character,publication.definition,
        private.has_system_role(p_system,ARRAY['owner'])));
END;
$$;

CREATE OR REPLACE FUNCTION public.create_sheet_character(p_system UUID,p_name TEXT,p_attributes JSONB)
RETURNS JSONB LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT public.create_sheet_character(p_system,p_name,p_attributes,NULL); $$;

CREATE FUNCTION public.character_creation_requests(p_system UUID,p_request UUID,p_decision TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    reviewer BOOLEAN;
    proposal private.character_creation_requests%ROWTYPE;
    publication RECORD;
    listing JSONB;
BEGIN
    IF actor IS NULL OR NOT private.system_entry_allowed(p_system,actor) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    reviewer := private.has_system_role(p_system,ARRAY['owner']);
    IF p_request IS NULL AND p_decision IS NULL THEN
        SELECT COALESCE(jsonb_agg(jsonb_build_object('id',r.id,'character_name',r.character_name,
            'attributes',COALESCE(template.value->'values','{}') || r.attributes,'status',r.status)
            ORDER BY r.created_at DESC,r.id),'[]') INTO listing
        FROM (SELECT * FROM private.character_creation_requests WHERE game_system_id=p_system
            AND (user_id=actor OR (reviewer AND status='pending'))
            ORDER BY created_at DESC,id LIMIT 50) r
        JOIN private.sheet_publications p ON p.id=r.publication_id
        LEFT JOIN LATERAL (SELECT value FROM jsonb_array_elements(p.definition#>'{creation,templates}')
            WHERE value->>'key'=r.template_key) template ON true;
        RETURN jsonb_build_object('status','ok','data',jsonb_build_object('can_review',reviewer,'requests',listing));
    END IF;
    IF NOT reviewer THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    IF p_request IS NULL OR COALESCE(p_decision,'') NOT IN ('approved','rejected') THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system FOR SHARE;
    SELECT * INTO proposal FROM private.character_creation_requests WHERE id=p_request AND game_system_id=p_system FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
    IF proposal.status<>'pending' THEN
        RETURN jsonb_build_object('status',CASE WHEN proposal.status=p_decision THEN 'ok' ELSE 'conflict' END);
    END IF;
    IF p_decision='approved' THEN
        SELECT p.id,p.definition INTO publication FROM private.sheet_editorial_state s
        JOIN private.sheet_publications p ON p.id=s.published_id WHERE s.game_system_id=p_system;
        IF publication.id IS DISTINCT FROM proposal.publication_id OR NOT private.system_entry_allowed(p_system,proposal.user_id) THEN
            RETURN jsonb_build_object('status','conflict');
        END IF;
        PERFORM private.materialize_creation(p_system,proposal.user_id,proposal.character_name,proposal.attributes,proposal.template_key,publication.definition);
    END IF;
    UPDATE private.character_creation_requests SET status=p_decision WHERE id=proposal.id;
    RETURN jsonb_build_object('status','ok');
EXCEPTION WHEN invalid_parameter_value OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');
END;
$$;

DO $migration$
DECLARE
    validator TEXT := pg_get_functiondef('private.is_valid_character_sheet_definition(jsonb)'::regprocedure);
    editor TEXT := pg_get_functiondef('public.manage_character_sheet(text,uuid,uuid,jsonb)'::regprocedure);
    marker CONSTANT TEXT := 'IF NOT private.valid_equipment_condition_triggers(p_definition)';
    projection CONSTANT TEXT := $$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots','equipment_sets']$$;
    publish_marker CONSTANT TEXT := $$  IF p_action IN ('impact','publish','restore','restore_impact') THEN$$;
BEGIN
    IF strpos(validator,marker)=0 OR strpos(validator,projection)=0 OR strpos(editor,publish_marker)=0 THEN
        RAISE EXCEPTION 'Unexpected creation extension point';
    END IF;
    validator := replace(validator,marker,'IF NOT private.valid_sheet_creation(p_definition) THEN RETURN false; END IF; '||marker);
    EXECUTE replace(validator,projection,$$ARRAY['resources','modifiers','effects','actions','rule_events','abilities','equipment_slots','equipment_sets','creation']$$);
    EXECUTE replace(editor,publish_marker,$extension$
        IF p_action IN ('save_draft','impact','publish','restore','restore_impact') AND EXISTS (
            SELECT 1 FROM private.creation_grant_definitions(definition->'creation') grant_data
            CROSS JOIN LATERAL jsonb_array_elements(grant_data->'items') entry
            WHERE NOT EXISTS (SELECT 1 FROM public.items item WHERE item.id=(entry->>'item_id')::uuid
                AND item.game_system_id=p_system AND NOT item.is_archived)
        ) THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
    $extension$||publish_marker);
END;
$migration$;

REVOKE ALL ON FUNCTION private.creation_integer(JSONB,NUMERIC,NUMERIC),private.creation_grant_definitions(JSONB),
    private.valid_sheet_creation(JSONB),private.creation_answers_valid(JSONB,JSONB),
    private.materialize_creation(UUID,UUID,TEXT,JSONB,TEXT,JSONB),public.create_sheet_character(UUID,TEXT,JSONB,TEXT),
    public.character_creation_requests(UUID,UUID,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_sheet_character(UUID,TEXT,JSONB,TEXT),
    public.character_creation_requests(UUID,UUID,TEXT) TO authenticated;

COMMIT;
