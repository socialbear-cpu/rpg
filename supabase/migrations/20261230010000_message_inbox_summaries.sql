BEGIN;

-- A separate call per source lets the other lists remain usable on failure.
CREATE FUNCTION private.message_inbox_summaries(p_origin text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.active_user_id();
BEGIN
  IF actor IS NULL THEN RETURN '{"status":"forbidden"}'; END IF;
  IF p_origin = 'group' THEN
    RETURN jsonb_build_object('status','ok','entries',coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id',g.id,'name',g.name,'preview',coalesce(left(last_msg.content,240),''),
        'updatedAt',coalesce(last_msg.created_at,g.created_at),
        'incomingAt',CASE WHEN last_msg.sender_user_id <> actor THEN last_msg.created_at END))
      FROM public.social_group_members gm
      JOIN public.social_groups g ON g.id = gm.group_id
      LEFT JOIN LATERAL (
        SELECT m.content,m.created_at,m.sender_user_id
        FROM public.social_group_messages m WHERE m.group_id = g.id
        ORDER BY m.created_at DESC,m.id DESC LIMIT 1
      ) last_msg ON true
      WHERE gm.user_id = actor
    ),'[]'::jsonb));
  ELSIF p_origin = 'system' THEN
    RETURN jsonb_build_object('status','ok','entries',coalesce((
      WITH owned AS MATERIALIZED (
        SELECT game_system_id,array_agg(id) AS ids FROM public.characters
        WHERE user_id = actor AND status = 'active' GROUP BY game_system_id
      ), visible AS MATERIALIZED (
        SELECT c.id,c.name,c.created_at,s.id AS system_id,s.name AS system_name,o.ids
        FROM public.game_system_memberships ms
        JOIN public.game_systems s ON s.id = ms.game_system_id AND s.is_active
        JOIN public.chats c ON c.game_system_id = s.id
        LEFT JOIN owned o ON o.game_system_id = s.id
        WHERE ms.user_id = actor AND ms.status = 'active'
          AND NOT EXISTS (SELECT FROM public.voice_tables v WHERE v.chat_id = c.id)
          AND private.chat_permission(c.id,'view')
      )
      SELECT jsonb_agg(jsonb_build_object(
        'id',r.id,'name',r.name,'systemId',r.system_id,'systemName',r.system_name,
        'preview',coalesce(left(last_msg.content,240),''),
        'updatedAt',coalesce(last_msg.created_at,r.created_at),
        'incomingAt',CASE WHEN last_msg.character_id IS NULL OR NOT (last_msg.character_id = ANY(r.ids))
                          THEN last_msg.created_at END))
      FROM visible r
      LEFT JOIN LATERAL (
        -- Match lobby_feed ordering, including existing narration, without assembling history.
        (SELECT m.id,m.created_at,m.content,m.character_id FROM public.messages m
         WHERE r.ids IS NOT NULL AND m.chat_id = r.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1)
        UNION ALL
        (SELECT n.id,n.created_at,n.content,NULL::uuid FROM private.master_notes n
         WHERE r.ids IS NOT NULL AND n.chat_id = r.id ORDER BY n.created_at DESC,n.id DESC LIMIT 1)
        ORDER BY created_at DESC,id DESC LIMIT 1
      ) last_msg ON true
    ),'[]'::jsonb));
  END IF;
  RETURN '{"status":"invalid_origin"}';
END $$;

CREATE FUNCTION public.message_inbox_summaries(p_origin text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT private.message_inbox_summaries(p_origin);
$$;
REVOKE ALL ON FUNCTION private.message_inbox_summaries(text),public.message_inbox_summaries(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.message_inbox_summaries(text),public.message_inbox_summaries(text) TO authenticated;
COMMIT;
