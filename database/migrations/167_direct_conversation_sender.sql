CREATE OR REPLACE FUNCTION private.list_direct_conversations() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('conversations',COALESCE((SELECT jsonb_agg(x ORDER BY x.created_at DESC,x.id) FROM (
 SELECT DISTINCT ON (CASE WHEN m.sender_user_id=(SELECT auth.uid()) THEN m.recipient_user_id ELSE m.sender_user_id END)
 m.id,CASE WHEN m.sender_user_id=(SELECT auth.uid()) THEN m.recipient_user_id ELSE m.sender_user_id END AS user_id,
 p.display_name,p.username,m.sender_user_id,m.content,m.created_at
 FROM public.direct_messages m LEFT JOIN public.user_profiles p ON p.user_id=CASE WHEN m.sender_user_id=(SELECT auth.uid()) THEN m.recipient_user_id ELSE m.sender_user_id END
 WHERE (SELECT auth.uid()) IN (m.sender_user_id,m.recipient_user_id)
 ORDER BY CASE WHEN m.sender_user_id=(SELECT auth.uid()) THEN m.recipient_user_id ELSE m.sender_user_id END,m.created_at DESC,m.id DESC) x),'[]'::jsonb));
$$;
