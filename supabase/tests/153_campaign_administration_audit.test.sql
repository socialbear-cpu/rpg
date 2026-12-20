BEGIN;

CREATE FUNCTION pg_temp.expect(ok BOOLEAN,label TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'Campaign audit: %',label; END IF;
END;
$$;

DO $$
DECLARE
    owner_id UUID := gen_random_uuid();
    mod_id UUID := gen_random_uuid();
    player_id UUID := gen_random_uuid();
    operator_id UUID := gen_random_uuid();
    other_owner UUID := gen_random_uuid();
    world UUID := gen_random_uuid();
    other_world UUID := gen_random_uuid();
    hero UUID := gen_random_uuid();
    other_hero UUID := gen_random_uuid();
    room UUID := gen_random_uuid();
    other_room UUID := gen_random_uuid();
    source_template UUID;
    encounter UUID;
    imported UUID;
    receipt UUID := gen_random_uuid();
    bundle JSONB;
    saved JSONB;
    audit JSONB;
    draft JSONB := '{"parent_id":null,"secret":true,"minimum_level":null,"entry_mode":"free",
        "map_x":20,"map_y":40,"connections":[],"expected_revision":0}';
    definition JSONB := '{
        "version":1,"steps":[{"key":"main","label":"Ficha","position":0,"components":[
            {"type":"number","key":"strength","label":"Força","required":false,"position":0,"width":"full","show_on_card":false},
            {"type":"short_text","key":"keeper_note","label":"Nota","required":false,"position":1,"width":"full","show_on_card":false,
                "access":{"read":"master","write":"master"}}
        ]}],
        "resources":[{"key":"energy","label":"Energia","minimum":0,"initial":4,"maximum":6,"edit_mode":"system_owner"}],
        "actions":[{"key":"signal","label":"Sinal"}],
        "abilities":[{"key":"scout","label":"Batedor","action_keys":["signal"]}],
        "effects":[{"key":"guard","label":"Guarda","modifier":{"target_key":"strength","amount":1}}]
    }';
BEGIN
    PERFORM pg_temp.expect(NOT has_table_privilege('authenticated','private.system_administration_events','INSERT')
        AND NOT has_function_privilege('authenticated','private.has_campaign_role(uuid,text[])','EXECUTE'),
        'administrative audit and role helpers require trusted entry points');
    INSERT INTO auth.users(id,email) SELECT id,id||'@example.invalid' FROM unnest(ARRAY[owner_id,mod_id,player_id,operator_id,other_owner]) id;
    INSERT INTO private.platform_admins(user_id) VALUES(operator_id);
    INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES
        (world,'audit-'||world,'Audited campaign',owner_id,ARRAY['text']),
        (other_world,'audit-'||other_world,'Separate campaign',other_owner,ARRAY['text']);
    INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES(mod_id,world,'mod'),(player_id,world,'user');
    INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES(world,definition),(other_world,definition);
    INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES
        (hero,player_id,world,'Batedora','{"strength":2}'),(other_hero,other_owner,other_world,'Guardião','{"strength":2}');
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES
        (room,world,owner_id,'SEGREDO_SALA'),(other_room,other_world,other_owner,'Sala separada');
    INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write)
    VALUES(room,'owner',true,true,true),(room,'mod',true,true,true),(room,'user',true,true,true),
        (other_room,'owner',true,true,true)
    ON CONFLICT (chat_id,role) DO UPDATE SET can_view=true,can_enter=true,can_write=true;
    INSERT INTO public.chat_user_permissions(chat_id,user_id,can_view) VALUES(room,player_id,true);

    PERFORM set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
    PERFORM set_config('request.jwt.claim.sub',operator_id::TEXT,true);
    SET LOCAL ROLE authenticated;
    PERFORM pg_temp.expect(public.manage_system_audit(world,'{}')->>'status'='forbidden'
        AND public.manage_system_modules('read',world,'{}')->>'status'='forbidden'
        AND public.manage_character_sheet('draft',world,NULL,'{}')->>'status'='forbidden'
        AND public.manage_system_event('agenda',world,NULL,'{}')->>'status'='forbidden'
        AND public.manage_system_publications('list',world,NULL,'{}')->>'status'='forbidden',
        'platform role cannot assume editorial or audit membership');
    PERFORM pg_temp.expect(public.set_character_sheet_field(world,hero,'keeper_note','"SEGREDO_NEGADO"',1)->>'status'='not_found'
        AND public.character_sheet_abilities(world,hero,'scout',true)->>'status'='forbidden',
        'platform role cannot alter campaign characters');
    PERFORM set_config('request.jwt.claim.sub',other_owner::TEXT,true);
    PERFORM pg_temp.expect(public.manage_system_audit(world,'{}')->>'status'='forbidden'
        AND public.manage_system_audit(other_world,'{}')->>'status'='ok','ownership is confined to each system');
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.room_operation('join',room,hero)->>'status'='ok','member enters with individual permission');
    PERFORM pg_temp.expect(public.set_character_sheet_field(world,hero,'keeper_note','"SEGREDO_NEGADO"',1)->>'status'='not_found',
        'player cannot see or write a master field');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.save_locality_navigation(world,room,draft)->>'status'='ok','owner defines secret locality');
    PERFORM pg_temp.expect(public.set_character_sheet_field(world,other_hero,'keeper_note','"SEGREDO_NEGADO"',1)->>'status'='not_found',
        'owner cannot edit another system character');
    saved:=public.set_character_sheet_field(world,hero,'keeper_note','"SEGREDO_FICHA"',1);
    PERFORM pg_temp.expect(saved#>>'{data,sheet_revision}'='2','owner can edit the master field');
    PERFORM pg_temp.expect(public.set_character_sheet_field(world,hero,'keeper_note','"SEGREDO_FICHA"',2)->>'status'='ok',
        'no-op update remains idempotent');
    PERFORM pg_temp.expect(public.character_sheet_abilities(world,hero,'scout',true)->>'status'='ok','owner can grant a manual ability');
    PERFORM pg_temp.expect(public.character_effect_state(world,hero,'guard',true,0)->>'status'='ok','owner can set a manual effect');
    PERFORM pg_temp.expect(public.character_resource_state(world,hero,'energy',5,1)->>'status'='ok','owner can adjust a controlled resource');
    BEGIN
        PERFORM pg_temp.expect(public.character_sheet_abilities(world,hero,'scout',false)->>'status'='ok','revocation is initially accepted');
        RAISE EXCEPTION 'Forced rollback' USING ERRCODE='P0002';
    EXCEPTION WHEN no_data_found THEN NULL;
    END;

    PERFORM set_config('request.jwt.claim.sub',mod_id::TEXT,true);
    PERFORM pg_temp.expect(public.manage_system_audit(world,'{}')->>'status'='forbidden'
        AND public.manage_character_sheet('draft',world,NULL,'{}')->>'status'='forbidden','moderator cannot access owner-only administration');
    saved:=public.manage_room_encounter(world,room,'start','{"title":"SEGREDO_ENCONTRO"}');
    encounter:=(saved#>>'{data,encounter,id}')::UUID;
    PERFORM pg_temp.expect(encounter IS NOT NULL AND saved#>'{data,candidates}' @> jsonb_build_array(jsonb_build_object('character_id',hero)),
        'moderator can start an encounter and sees eligible characters');
    RESET ROLE;
    UPDATE public.chat_user_permissions SET can_view=false WHERE chat_id=room AND user_id=player_id;
    SET LOCAL ROLE authenticated;
    saved:=public.manage_room_encounter(world,room,'read','{}');
    PERFORM pg_temp.expect(NOT (saved#>'{data,candidates}' @> jsonb_build_array(jsonb_build_object('character_id',hero))),
        'individual denial removes a previously admitted character from candidates');
    PERFORM pg_temp.expect(public.manage_room_encounter(world,other_room,'read','{}')->>'status'='not_found',
        'encounter read cannot cross system boundaries');

    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.system_administration('set_member_status',world,player_id,'{"status":"suspended"}')->>'status'='ok',
        'owner applies a campaign sanction');
    RESET ROLE;
    UPDATE public.chat_user_permissions SET can_view=true WHERE chat_id=room AND user_id=player_id;
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub',player_id::TEXT,true);
    PERFORM pg_temp.expect(public.manage_room_encounter(world,room,'read','{}')->>'status'='forbidden'
        AND public.read_system_missions(world,hero)->>'status'='forbidden'
        AND public.read_locality_campaign(world,hero,room)->>'status'='forbidden','sanction takes precedence over a prior seat or view grant');
    PERFORM set_config('request.jwt.claim.sub',mod_id::TEXT,true);
    saved:=public.manage_room_encounter(world,room,'read','{}');
    PERFORM pg_temp.expect(NOT (saved#>'{data,candidates}' @> jsonb_build_array(jsonb_build_object('character_id',hero))),
        'suspended player is absent from moderator candidates');
    PERFORM set_config('request.jwt.claim.sub',owner_id::TEXT,true);
    PERFORM pg_temp.expect(public.system_administration('set_member_status',world,player_id,'{"status":"active"}')->>'status'='ok',
        'owner lifts the sanction');

    PERFORM pg_temp.expect(public.configure_system_currency(world,'currency','{"code":"mark","name":"SEGREDO_MOEDA","symbol":"M",
        "image_url":null,"precision":2,"active":true,"expected_revision":0}')->>'status'='ok','currency edit produced audit data');
    audit:=public.manage_system_audit(world,'{"resource_type":"currency","action":"currency.currency"}');
    PERFORM pg_temp.expect(audit#>>'{data,total}'='1','dotted currency actions can be filtered');
    saved:=public.save_managed_system_template(world,'publish',0,'private','SEGREDO_TEMPLATE','SEGREDO_DESCRICAO');
    source_template:=(saved#>>'{template,id}')::UUID;
    audit:=public.manage_system_audit(world,'{"resource_type":"system_template","action":"system_template_publish"}');
    PERFORM pg_temp.expect(audit#>>'{data,entries,0,changes,after,version}'='1'
        AND audit#>>'{data,entries,0,changes,after,visibility}'='private','template publication retains typed version and visibility');
    bundle:=public.read_system_template_version(source_template,1)->'bundle';
    imported:=(public.import_system_template(bundle,receipt,'Sistema importado')->>'system_id')::UUID;
    PERFORM pg_temp.expect(imported IS NOT NULL,'owner imports tested package');
    PERFORM pg_temp.expect(public.import_system_template(bundle,receipt,'Sistema importado')->>'system_id'=imported::TEXT,'import retry finds same system');
    PERFORM pg_temp.expect(public.manage_system_audit(imported,'{"action":"import_system_template"}')#>>'{data,total}'='1',
        'import has an origin audit entry in the destination exactly once');
    audit:=public.manage_system_audit(world,jsonb_build_object('resource_type','encounter','actor_user_id',mod_id));
    PERFORM pg_temp.expect(audit#>>'{data,entries,0,action}'='encounter_start' AND audit#>>'{data,entries,0,resource_id}'=encounter::TEXT,
        'moderator encounter change is recorded in the campaign audit');
    audit:=public.manage_system_audit(world,jsonb_build_object('resource_type','character','subject_user_id',player_id));
    PERFORM pg_temp.expect(audit#>>'{data,total}'='4'
        AND audit#>'{data,entries}' @> jsonb_build_array(jsonb_build_object('action','edit_character_field','subject_user_id',player_id,
            'changes',jsonb_build_object('after',jsonb_build_object('field_key','keeper_note','revision',2)))),
        'manual character actions filter by the affected account without logging field values or rollback');
    PERFORM pg_temp.expect(public.manage_system_audit(world,'{}')::TEXT NOT LIKE '%SEGREDO_%'
        AND public.manage_system_audit(imported,'{}')::TEXT NOT LIKE '%SEGREDO_%','no private strings in stored audit projections');
END;
$$;

ROLLBACK;
SELECT 'Campaign role separation, individual overrides, sanctions, audit coverage and redaction passed' AS verification;
