BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'System templates: %',label; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    source UUID := gen_random_uuid();
    category UUID := gen_random_uuid();
    item_id UUID := gen_random_uuid();
    ability UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    template UUID;
    cloned UUID;
    clone_item UUID;
    clone_category UUID;
    clone_ability UUID;
    new_character UUID;
    retry_id UUID := gen_random_uuid();
    result JSONB;
    first_bundle JSONB;
    published_sheet JSONB;
    cloned_sheet JSONB;
    base JSONB := '{
      "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
        {"key":"strength","label":"Força","type":"number","position":0,"width":"full","required":false,"show_on_card":false,"default_value":1},
        {"key":"keeper_note","label":"Nota","type":"short_text","position":1,"width":"full","required":false,"show_on_card":false,
          "access":{"read":"master","write":"master"},"default_value":"private-master-sentinel"},
        {"key":"origin","label":"Origem","type":"single_select","presentation":"select","position":2,"width":"full",
          "required":false,"show_on_card":false,"options":[{"value":"forest","label":"Floresta","image_url":"https://example.invalid/token-sentinel"}]}
      ]}],
      "actions":[{"key":"track","label":"Rastrear"}],
      "abilities":[{"key":"tracker","label":"Batedor","action_keys":["track"]}],
      "effects":[{"key":"ready","label":"Preparado","modifier":{"target_key":"strength","amount":2}}]
    }';
BEGIN
    PERFORM pg_temp.expect(NOT has_function_privilege('anon','public.list_system_templates(integer)','EXECUTE')
        AND NOT has_table_privilege('authenticated','private.system_template_versions','SELECT'),'database privileges enforce the RPC boundary');
    INSERT INTO auth.users(id,email) VALUES(owner_id,'owner-personal@example.invalid'),(player_id,'player-personal@example.invalid');
    INSERT INTO public.game_systems(id,slug,name,description,owner_user_id,currency_name,play_mode,access_mode)
    VALUES(source,'template-'||source,'Source system','private-source-description',owner_id,'Marcas',ARRAY['text','voice'],'invite_only');
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(player_id,source,'user');
    INSERT INTO private.store_taxonomy(id,game_system_id,kind,name) VALUES(category,source,'category','Ferramentas');
    INSERT INTO public.abilities(id,game_system_id,slug,name,rules_data)
    VALUES(ability,source,'keen','Olhar atento','{"secret":"legacy-ability-sentinel"}');
    INSERT INTO public.items(id,game_system_id,slug,name,item_type,category_id,grants_ability_id,rules_data,image_url)
    VALUES(item_id,source,'compass','Bússola','equipment',category,ability,'{"secret":"legacy-item-sentinel"}','https://example.invalid/item-media-sentinel');
    published_sheet := base||jsonb_build_object(
        'equipment_slots',jsonb_build_array(jsonb_build_object('key','hand','label','Mão','category_ids',jsonb_build_array(category))),
        'creation',jsonb_build_object('templates',jsonb_build_array(jsonb_build_object('key','scout','label','Batedor',
            'values','{"strength":3}'::JSONB,'grants',jsonb_build_object('items',jsonb_build_array(jsonb_build_object('item_id',item_id,'quantity',1)))))));
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(source,published_sheet);
    INSERT INTO private.item_equipment_configuration(item_id,configuration) VALUES(item_id,'{"slot_keys":["hand"],"bound":true}');
    INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES(hero,player_id,source,'private-character-sentinel');
    UPDATE public.character_wallets SET balance=424242 WHERE character_id=hero;
    UPDATE private.progression_versions SET rule='{"mode":"linear","cost":150}' WHERE game_system_id=source;
    UPDATE private.sheet_editorial_state SET definition=jsonb_set(definition,'{steps,0,label}','"private-draft-sentinel"') WHERE game_system_id=source;

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    result := public.read_managed_system_template(source);
    first_bundle := result->'bundle';
    PERFORM pg_temp.expect(result->>'status'='ok' AND first_bundle->>'schema_version'='1'
        AND first_bundle#>>'{catalog,items,0,name}'='Bússola' AND first_bundle#>>'{progression,cost}'='150'
        AND first_bundle#>>'{sheet,abilities,0,key}'='tracker' AND first_bundle#>>'{sheet,effects,0,key}'='ready',
        'owner exports the published definitions, progression, and structured catalog');
    PERFORM pg_temp.expect(first_bundle::TEXT NOT LIKE '%sentinel%' AND first_bundle::TEXT NOT LIKE '%@example.invalid%'
        AND first_bundle::TEXT NOT LIKE '%'||hero::TEXT||'%' AND first_bundle::TEXT NOT LIKE '%'||owner_id::TEXT||'%'
        AND first_bundle::TEXT NOT LIKE '%424242%' AND first_bundle::TEXT NOT LIKE '%private-source-description%',
        'export excludes private campaign data, defaults, media and editorial draft');
    result := public.save_managed_system_template(source,'publish',0,'private','Batedores','Regras de exploração');
    template := (result#>>'{template,id}')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok' AND result#>>'{template,version}'='1','owner publishes a private first version');
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'publish',0,'public','Versão em conflito','')->>'status'='conflict',
        'stale revision cannot publish');
    PERFORM pg_temp.expect(jsonb_array_length(public.list_system_templates(1)->'templates')=1,'owner sees own private template');

    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_managed_system_template(source)->>'status'='forbidden','member cannot export current system');
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'visibility',1,'public')->>'status'='forbidden','member cannot publish');
    PERFORM pg_temp.expect(jsonb_array_length(public.list_system_templates()->'templates')=0,'private template excluded from community library');
    PERFORM pg_temp.expect(public.read_system_template_version(template,1)->>'status'='not_found'
        AND public.clone_system_template(template,1,retry_id,'Cópia privada')->>'status'='not_found','private version cannot be read or cloned');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'visibility',1,'public')#>>'{template,version}'='1',
        'publishing visibility preserves snapshot version');
    RESET ROLE;
    UPDATE public.items SET name='Bússola revisada' WHERE id=item_id;
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'publish',2,'public','Batedores','Edição revisada')#>>'{template,version}'='2',
        'owner publishes a distinct version from updated definitions');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(jsonb_array_length(public.list_system_templates()->'templates')=1
        AND public.read_system_template_version(template,1)#>>'{bundle,catalog,items,0,name}'='Bússola'
        AND public.read_system_template_version(template,2)#>>'{bundle,catalog,items,0,name}'='Bússola revisada',
        'public library allows historical immutable downloads for an active account');
    result := public.clone_system_template(template,1,retry_id,'Campanha dos batedores');
    cloned := (result->>'system_id')::UUID;
    PERFORM pg_temp.expect(result->>'status'='ok' AND cloned IS NOT NULL AND cloned<>source,'player creates a new private system from version one');
    PERFORM pg_temp.expect(public.clone_system_template(template,1,retry_id,'Campanha dos batedores')->>'system_id'=cloned::TEXT,
        'clone retries return the original new system');
    PERFORM pg_temp.expect(public.clone_system_template(template,2,retry_id,'Campanha dos batedores')->>'status'='conflict',
        'request IDs cannot change the version');
    RESET ROLE;
    SELECT i.id,i.category_id,i.grants_ability_id INTO clone_item,clone_category,clone_ability FROM public.items i WHERE game_system_id=cloned;
    SELECT definition INTO cloned_sheet FROM private.sheet_publications WHERE game_system_id=cloned;
    PERFORM pg_temp.expect(clone_item<>item_id AND clone_category<>category AND clone_ability<>ability
        AND cloned_sheet#>>'{equipment_slots,0,category_ids,0}'=clone_category::TEXT
        AND cloned_sheet#>>'{creation,templates,0,grants,items,0,item_id}'=clone_item::TEXT
        AND (SELECT configuration->'bound'='true' FROM private.item_equipment_configuration WHERE private.item_equipment_configuration.item_id=clone_item),
        'clone rewrites item, category and ability references and preserves equipment mechanics');
    PERFORM pg_temp.expect((SELECT owner_user_id=player_id AND access_mode='invite_only' AND currency_name='Marcas'
        AND play_mode=ARRAY['text','voice'] FROM public.game_systems WHERE id=cloned)
        AND (SELECT rule->>'cost'='150' FROM private.progression_versions WHERE game_system_id=cloned)
        AND (SELECT count(*)=1 FROM public.game_system_memberships WHERE game_system_id=cloned)
        AND NOT EXISTS(SELECT FROM public.characters WHERE game_system_id=cloned),
        'new system has the requester as owner, copied gameplay configuration and no source players');
    SET LOCAL ROLE authenticated;
    result := public.create_sheet_character(cloned,'Primeira batedora','{}','scout');
    new_character := (result#>>'{character,id}')::UUID;
    RESET ROLE;
    PERFORM pg_temp.expect(new_character IS NOT NULL AND EXISTS (
        SELECT FROM public.character_inventory WHERE character_id=new_character AND public.character_inventory.item_id=clone_item AND quantity=1
    ),'character creation in the clone grants the remapped item');
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.save_managed_system_template(source,'visibility',3,'private')->>'status'='ok','owner can withdraw previously published versions');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_system_template_version(template,1)->>'status'='not_found'
        AND public.read_system_template_version(template,2)->>'status'='not_found','withdrawal covers every version');
    RESET ROLE;
    UPDATE public.items SET is_archived=true WHERE id=item_id;
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.read_managed_system_template(source)->'bundle'='null'
        AND public.save_managed_system_template(source,'publish',4,'private','Referência quebrada','')->>'status'='incompatible',
        'missing item dependency prevents an invalid package');
    PERFORM pg_temp.expect(public.read_system_template_version(template,2)#>>'{bundle,catalog,items,0,name}'='Bússola revisada',
        'bad source edit does not invalidate published snapshots');
END;
$$;

ROLLBACK;
SELECT 'System template authorization, privacy, immutable versions and portable clone passed' AS verification;
