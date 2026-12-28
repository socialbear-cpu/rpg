BEGIN;
-- Both operations run in a single transaction. Failure must not leave a public system.
CREATE FUNCTION public.create_system_with_access(
 p_name text,p_description text,p_fields jsonb,p_play_mode text[],p_tags text[],p_access jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE created jsonb; saved jsonb;
BEGIN
 IF jsonb_typeof(p_access) IS DISTINCT FROM 'object' OR p_access-ARRAY['access_mode','password'] <> '{}'::jsonb
    OR coalesce(p_access->>'access_mode','') NOT IN ('invite_only','approval','password')
 THEN RAISE EXCEPTION 'Invalid access mode' USING ERRCODE='22023'; END IF;
 created:=public.create_game_system_with_metadata(p_name,p_description,p_fields,p_play_mode,p_tags);
 IF created->>'status' IS DISTINCT FROM 'created' THEN RETURN created; END IF;
 saved:=public.manage_system_settings('access_save',(created#>>'{system,id}')::uuid,NULL,
    p_access || '{"expected_revision":1,"confirm_cancel_pending":false}'::jsonb);
 IF saved->>'status' IS DISTINCT FROM 'ok' OR saved#>>'{data,access_mode}' IS DISTINCT FROM p_access->>'access_mode'
 THEN RAISE EXCEPTION 'Invalid initial access' USING ERRCODE='22023'; END IF;
 RETURN jsonb_set(created,'{system}',created->'system'||jsonb_build_object(
   'is_public',false,'access_mode',p_access->>'access_mode','access_revision',saved#>'{data,revision}'));
END $$;
REVOKE ALL ON FUNCTION public.create_system_with_access(text,text,jsonb,text[],text[],jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_system_with_access(text,text,jsonb,text[],text[],jsonb) TO authenticated;
COMMIT;
