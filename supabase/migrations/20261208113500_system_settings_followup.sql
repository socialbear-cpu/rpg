BEGIN;
ALTER TABLE public.rpg_invitations DROP CONSTRAINT rpg_invitations_status_check;
ALTER TABLE public.rpg_invitations ADD CONSTRAINT rpg_invitations_status_check CHECK(status IN('pending_owner_approval','pending_recipient','accepted','declined','cancelled','expired'));
DO $$ DECLARE source TEXT;changed TEXT;BEGIN
 source:=pg_get_functiondef('public.create_rpg_invitation(uuid,uuid,uuid)'::regprocedure);
 changed:=replace(source,'SET status=''cancelled'' WHERE game_system_id=p_game_system_id AND invitee_user_id=p_friend_user_id','SET status=CASE WHEN revoked_at IS NOT NULL THEN ''cancelled'' ELSE ''expired'' END WHERE game_system_id=p_game_system_id AND invitee_user_id=p_friend_user_id');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation resend implementation';END IF;EXECUTE changed;
 source:=pg_get_functiondef('public.manage_system_settings(text,uuid,uuid,jsonb)'::regprocedure);
 changed:=replace(source,'ARRAY[''page'',''page_size'',''status'',''user_id'']','ARRAY[''page'',''page_size'',''status'',''user_id'',''search'']');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation query implementation';END IF;
 changed:=replace(changed,'v_page:=COALESCE((p_payload->>''page'')::integer,1);',E'IF p_payload ? ''search'' AND(jsonb_typeof(p_payload->''search'')<>''string'' OR length(btrim(p_payload->>''search'')) NOT BETWEEN 1 AND 80) THEN RETURN jsonb_build_object(''status'',''invalid_input'');END IF;\nv_page:=COALESCE((p_payload->>''page'')::integer,1);');
 changed:=replace(changed,'i.game_system_id=p_system AND(v_target IS NULL OR i.invitee_user_id=v_target)','i.game_system_id=p_system AND(v_target IS NULL OR i.invitee_user_id=v_target) AND(p_payload->>''search'' IS NULL OR EXISTS(SELECT 1 FROM public.user_profiles profile WHERE profile.user_id=i.invitee_user_id AND position(lower(btrim(p_payload->>''search'')) IN lower(COALESCE(profile.display_name,'''')||'' ''||COALESCE(profile.username,'''')))>0))');EXECUTE changed;
 source:=pg_get_functiondef('private.capture_system_audit()'::regprocedure);
 changed:=replace(source,'WHEN new_data->>''status''=''accepted'' THEN ''accept_invite''','WHEN new_data->>''status''=''expired'' THEN ''expire_invite'' WHEN new_data->>''status''=''accepted'' THEN ''accept_invite''');IF changed=source THEN RAISE EXCEPTION 'Unexpected invitation audit implementation';END IF;EXECUTE changed;
END $$;
COMMIT;
