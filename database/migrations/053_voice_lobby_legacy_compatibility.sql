BEGIN;
-- Standalone voice-lobby support for the legacy production schema. These
-- feature-local helpers do not deploy or replace the pending security rollout.
CREATE OR REPLACE FUNCTION private.voice_lobby_user_id() RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $identity$
 SELECT u.id FROM public.users u
 WHERE u.id=(SELECT auth.uid()) AND u.is_active AND (
 COALESCE((SELECT auth.jwt())->>'aal','aal1')='aal2' OR NOT EXISTS(
 SELECT 1 FROM auth.mfa_factors WHERE user_id=(SELECT auth.uid()) AND status='verified'));
$identity$;
REVOKE ALL ON FUNCTION private.voice_lobby_user_id() FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS private.voice_lobby_rate_limits (
 user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 bucket TEXT NOT NULL CHECK(bucket IN ('messages','mutations')),
 window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 request_count INTEGER NOT NULL CHECK(request_count>0), PRIMARY KEY(user_id,bucket)
);
ALTER TABLE private.voice_lobby_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.voice_lobby_rate_limits FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION private.voice_lobby_consume_quota(p_bucket TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $quota$
DECLARE v_user UUID := private.voice_lobby_user_id(); v_limit INTEGER; v_count INTEGER;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authenticated active user required' USING ERRCODE='42501'; END IF;
 IF p_bucket IS NULL OR p_bucket NOT IN ('messages','mutations') THEN RAISE EXCEPTION 'Invalid quota bucket' USING ERRCODE='22023'; END IF;
 v_limit:=CASE WHEN p_bucket='messages' THEN 30 ELSE 120 END;
 INSERT INTO private.voice_lobby_rate_limits(user_id,bucket,request_count) VALUES(v_user,p_bucket,1)
 ON CONFLICT(user_id,bucket) DO UPDATE SET
 request_count=CASE WHEN voice_lobby_rate_limits.window_started_at<=now()-interval '1 minute' THEN 1 ELSE voice_lobby_rate_limits.request_count+1 END,
 window_started_at=CASE WHEN voice_lobby_rate_limits.window_started_at<=now()-interval '1 minute' THEN now() ELSE voice_lobby_rate_limits.window_started_at END
 WHERE voice_lobby_rate_limits.window_started_at<=now()-interval '1 minute' OR voice_lobby_rate_limits.request_count<v_limit
 RETURNING request_count INTO v_count;
 IF v_count IS NULL THEN
 PERFORM set_config('response.headers','[{"Retry-After":"60"}]',true);
 RAISE EXCEPTION 'Too many voice lobby operations' USING ERRCODE='PT429';
 END IF;
END;
$quota$;
REVOKE ALL ON FUNCTION private.voice_lobby_consume_quota(TEXT) FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS public.voice_tables (
 chat_id UUID PRIMARY KEY REFERENCES public.chats(id) ON DELETE CASCADE,
 phase TEXT NOT NULL DEFAULT 'waiting' CHECK (phase IN ('waiting','playing','closed')),
 scene TEXT NOT NULL DEFAULT 'ruins' CHECK (scene IN ('ruins','forest')),
 scene_image_url TEXT CHECK (scene_image_url IS NULL OR (length(scene_image_url)<=2048 AND scene_image_url ~ '^https://'))
);
CREATE TABLE IF NOT EXISTS public.voice_table_tokens (
 chat_id UUID NOT NULL REFERENCES public.voice_tables(chat_id) ON DELETE CASCADE,
 character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
 x DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (x BETWEEN 4 AND 96),
 y DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (y BETWEEN 4 AND 96),
 PRIMARY KEY(chat_id,character_id),
 FOREIGN KEY(chat_id,character_id) REFERENCES public.chat_members(chat_id,character_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS public.system_lobby_messages (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 character_id UUID NOT NULL,
 content TEXT NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 2000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 FOREIGN KEY(character_id,game_system_id) REFERENCES public.characters(id,game_system_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS system_lobby_messages_recent_idx ON public.system_lobby_messages(game_system_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS voice_table_tokens_character_idx ON public.voice_table_tokens(character_id,chat_id);
ALTER TABLE public.voice_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_table_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_lobby_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voice_tables,public.voice_table_tokens,public.system_lobby_messages FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.voice_system_member(p_system UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.game_systems s JOIN public.game_system_memberships m ON m.game_system_id=s.id
 WHERE s.id=p_system AND s.is_active AND 'voice'=ANY(s.play_mode) AND m.user_id=(SELECT private.voice_lobby_user_id()));
$$;
REVOKE ALL ON FUNCTION private.voice_system_member(UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.voice_system_member(UUID) TO authenticated;
DROP POLICY IF EXISTS voice_tables_read ON public.voice_tables;
CREATE POLICY voice_tables_read ON public.voice_tables FOR SELECT TO authenticated
 USING(private.chat_permission(chat_id,'view') OR private.can_manage_chat(chat_id));
DROP POLICY IF EXISTS voice_tokens_read ON public.voice_table_tokens;
CREATE POLICY voice_tokens_read ON public.voice_table_tokens FOR SELECT TO authenticated
 USING(private.chat_permission(chat_id,'view'));
DROP POLICY IF EXISTS system_lobby_messages_read ON public.system_lobby_messages;
CREATE POLICY system_lobby_messages_read ON public.system_lobby_messages FOR SELECT TO authenticated
 USING(private.voice_system_member(game_system_id));
GRANT SELECT ON public.voice_tables,public.voice_table_tokens,public.system_lobby_messages TO authenticated;

CREATE OR REPLACE FUNCTION private.voice_table_info(p_chat UUID,p_character UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('chat',private.chat_info(c.id,p_character),'host_name',COALESCE(profile.display_name,profile.username,'Mestre'),
 'phase',v.phase,'scene',v.scene,'scene_image_url',v.scene_image_url,
 'participants',COALESCE((SELECT jsonb_agg(jsonb_build_object('character_id',ch.id,'character_name',ch.character_name,
 'x',COALESCE(t.x,50),'y',COALESCE(t.y,50)) ORDER BY ch.character_name,ch.id)
 FROM public.chat_members m JOIN public.characters ch ON ch.id=m.character_id
 LEFT JOIN public.voice_table_tokens t ON t.chat_id=m.chat_id AND t.character_id=m.character_id
 WHERE m.chat_id=c.id AND ch.status='active'),'[]'::jsonb))
 FROM public.voice_tables v JOIN public.chats c ON c.id=v.chat_id LEFT JOIN public.user_profiles profile ON profile.user_id=c.owner_user_id
 WHERE c.id=p_chat;
$$;
REVOKE ALL ON FUNCTION private.voice_table_info(UUID,UUID) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.voice_lobby(p_action TEXT,p_system UUID,p_character UUID,p_table UUID,p_payload JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_user UUID := (SELECT private.voice_lobby_user_id()); v_manage BOOLEAN; v_chat public.chats%ROWTYPE;
 v_phase TEXT; v_result JSONB; v_id UUID; v_message public.system_lobby_messages%ROWTYPE; v_token JSONB;
 v_faces INTEGER; v_quantity INTEGER; v_modifier INTEGER; v_rolls INTEGER[]; v_total INTEGER; v_content TEXT;
BEGIN
 IF v_user IS NULL OR NOT private.voice_system_member(p_system) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.characters WHERE id=p_character AND game_system_id=p_system AND user_id=v_user AND status='active')
 THEN RETURN jsonb_build_object('status','invalid_character'); END IF;
 SELECT role IN ('owner','mod') INTO v_manage FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=v_user;
 IF p_action NOT IN ('lobby','table','create','send_lobby','join','leave','configure','roll') OR p_action IS NULL THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 IF p_action NOT IN ('lobby','table') THEN
   PERFORM private.voice_lobby_consume_quota(CASE WHEN p_action IN ('send_lobby','roll') THEN 'messages' ELSE 'mutations' END);
 END IF;
 IF p_action='lobby' THEN
   RETURN jsonb_build_object('status','ok','can_manage',v_manage,
   'tables',COALESCE((SELECT jsonb_agg(private.voice_table_info(c.id,p_character) ORDER BY c.created_at DESC,c.id)
   FROM public.chats c JOIN public.voice_tables v ON v.chat_id=c.id WHERE c.game_system_id=p_system AND (private.chat_permission(c.id,'view') OR private.can_manage_chat(c.id))),'[]'::jsonb),
   'messages',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'character_id',m.character_id,'character_name',ch.character_name,'content',m.content,'created_at',m.created_at) ORDER BY m.created_at,m.id)
   FROM (SELECT * FROM public.system_lobby_messages WHERE game_system_id=p_system ORDER BY created_at DESC,id DESC LIMIT 100) m
   JOIN public.characters ch ON ch.id=m.character_id),'[]'::jsonb));
 END IF;
 IF p_action='send_lobby' THEN
   IF jsonb_typeof(p_payload->'content') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'content')) NOT BETWEEN 1 AND 2000 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   INSERT INTO public.system_lobby_messages(game_system_id,character_id,content) VALUES(p_system,p_character,btrim(p_payload->>'content')) RETURNING * INTO v_message;
   RETURN jsonb_build_object('status','ok','message',jsonb_build_object('id',v_message.id,'character_id',p_character,'character_name',(SELECT character_name FROM public.characters WHERE id=p_character),'content',v_message.content,'created_at',v_message.created_at));
 END IF;
 IF p_action='create' THEN
   IF NOT v_manage THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   IF jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 80
   OR length(COALESCE(p_payload->>'description',''))>2000 OR COALESCE(p_payload->>'max_players','') !~ '^[0-9]+$'
   OR (p_payload->>'max_players')::numeric NOT BETWEEN 1 AND 30 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   INSERT INTO public.chats(game_system_id,owner_user_id,name,description,max_players) VALUES(p_system,v_user,btrim(p_payload->>'name'),NULLIF(btrim(p_payload->>'description'),''),(p_payload->>'max_players')::integer) RETURNING id INTO v_id;
   INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write) SELECT v_id,r,true,true,true FROM unnest(ARRAY['owner','mod','user']) r;
   INSERT INTO public.voice_tables(chat_id) VALUES(v_id);
   RETURN jsonb_build_object('status','ok','table',private.voice_table_info(v_id,p_character));
 END IF;
 SELECT c.* INTO v_chat FROM public.chats c JOIN public.voice_tables v ON v.chat_id=c.id WHERE c.id=p_table AND c.game_system_id=p_system FOR UPDATE OF c;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
 SELECT phase INTO v_phase FROM public.voice_tables WHERE chat_id=p_table;
 IF p_action='leave' THEN
   v_result:=private.room_operation('leave',p_table,p_character,'{}');
   RETURN v_result;
 END IF;
 IF p_action='join' THEN
   IF v_phase='closed' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   v_result:=private.room_operation('join',p_table,p_character,'{}');
   IF v_result->>'status'<>'ok' THEN RETURN v_result; END IF;
   INSERT INTO public.voice_table_tokens(chat_id,character_id,x,y) VALUES(p_table,p_character,30+mod(private.chat_player_count(p_table)*12,50),60) ON CONFLICT DO NOTHING;
   RETURN jsonb_build_object('status','ok','table',private.voice_table_info(p_table,p_character));
 END IF;
 IF p_action='table' AND NOT (private.chat_permission(p_table,'view') OR private.can_manage_chat(p_table)) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF p_action='table' AND NOT v_manage AND NOT EXISTS(SELECT 1 FROM public.chat_members WHERE chat_id=p_table AND character_id=p_character)
 THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF p_action='roll' AND (NOT private.chat_permission(p_table,'view') OR NOT EXISTS(SELECT 1 FROM public.chat_members WHERE chat_id=p_table AND character_id=p_character)) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF p_action='configure' THEN
   IF NOT v_manage THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   IF p_payload ? 'phase' THEN
     IF p_payload->>'phase' NOT IN ('waiting','playing','closed') OR p_payload->>'phase' IS NULL THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
     UPDATE public.voice_tables SET phase=p_payload->>'phase' WHERE chat_id=p_table;
     UPDATE public.chats SET status=CASE WHEN p_payload->>'phase'='closed' THEN 'paused' ELSE 'active' END,updated_at=now() WHERE id=p_table;
   END IF;
   IF p_payload ? 'scene' THEN
     IF p_payload->>'scene' NOT IN ('ruins','forest') OR p_payload->>'scene' IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='P0001'; END IF;
     UPDATE public.voice_tables SET scene=p_payload->>'scene' WHERE chat_id=p_table;
   END IF;
   IF p_payload ? 'scene_image_url' THEN
     IF p_payload->>'scene_image_url' IS NOT NULL AND (jsonb_typeof(p_payload->'scene_image_url')<>'string' OR length(p_payload->>'scene_image_url')>2048 OR p_payload->>'scene_image_url' !~ '^https://') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='P0001'; END IF;
     UPDATE public.voice_tables SET scene_image_url=p_payload->>'scene_image_url' WHERE chat_id=p_table;
   END IF;
   IF p_payload ? 'tokens' THEN
     IF jsonb_typeof(p_payload->'tokens') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'tokens') NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='P0001'; END IF;
     FOR v_token IN SELECT value FROM jsonb_array_elements(p_payload->'tokens') LOOP
       IF jsonb_typeof(v_token->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(v_token->'y') IS DISTINCT FROM 'number'
       OR (v_token->>'x')::numeric NOT BETWEEN 4 AND 96 OR (v_token->>'y')::numeric NOT BETWEEN 4 AND 96
       OR NOT EXISTS(SELECT 1 FROM public.chat_members WHERE chat_id=p_table AND character_id=(v_token->>'character_id')::uuid) THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='P0001'; END IF;
       INSERT INTO public.voice_table_tokens(chat_id,character_id,x,y) VALUES(p_table,(v_token->>'character_id')::uuid,(v_token->>'x')::double precision,(v_token->>'y')::double precision)
       ON CONFLICT(chat_id,character_id) DO UPDATE SET x=EXCLUDED.x,y=EXCLUDED.y;
     END LOOP;
   END IF;
 END IF;
 IF p_action='roll' THEN
   IF v_phase='closed' OR NOT private.chat_permission(p_table,'write') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   IF COALESCE(p_payload->>'faces','') !~ '^[0-9]+$' OR COALESCE(p_payload->>'quantity','') !~ '^[0-9]+$' OR COALESCE(p_payload->>'modifier','') !~ '^-?[0-9]+$' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   v_faces:=(p_payload->>'faces')::integer;v_quantity:=(p_payload->>'quantity')::integer;v_modifier:=(p_payload->>'modifier')::integer;
   IF v_faces NOT IN (4,6,8,10,12,20,100) OR v_quantity NOT BETWEEN 1 AND 20 OR v_modifier NOT BETWEEN -100 AND 100 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   SELECT array_agg(1+floor(random()*v_faces)::integer) INTO v_rolls FROM generate_series(1,v_quantity);
   SELECT sum(n)+v_modifier INTO v_total FROM unnest(v_rolls) n;
   v_content:=format('🎲 %sd%s %s%s → %s = %s',v_quantity,v_faces,CASE WHEN v_modifier>=0 THEN '+' ELSE '' END,v_modifier,array_to_string(v_rolls,' + '),v_total);
   INSERT INTO public.messages(chat_id,character_id,content) VALUES(p_table,p_character,v_content);
   RETURN jsonb_build_object('status','ok','rolls',v_rolls,'total',v_total);
 END IF;
 RETURN jsonb_build_object('status','ok','table',private.voice_table_info(p_table,p_character));
EXCEPTION WHEN SQLSTATE 'P0001' THEN RETURN jsonb_build_object('status',CASE SQLERRM WHEN 'room_full' THEN 'room_full' WHEN 'room_forbidden' THEN 'forbidden' ELSE 'invalid_input' END);
 WHEN invalid_text_representation OR numeric_value_out_of_range OR check_violation OR not_null_violation THEN RETURN jsonb_build_object('status','invalid_input');
END;
$$;
REVOKE ALL ON FUNCTION private.voice_lobby(TEXT,UUID,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.voice_lobby(TEXT,UUID,UUID,UUID,JSONB) TO authenticated;
CREATE OR REPLACE FUNCTION public.voice_lobby(p_action TEXT,p_system UUID,p_character UUID,p_table UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}') RETURNS JSONB
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.voice_lobby(p_action,p_system,p_character,p_table,p_payload); $$;
REVOKE ALL ON FUNCTION public.voice_lobby(TEXT,UUID,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.voice_lobby(TEXT,UUID,UUID,UUID,JSONB) TO authenticated;


-- Preserve the deployed text-room authorization function verbatim; only exclude
-- voice table IDs. Newer schemas already contain this filter.
DO $directory$
DECLARE v_definition TEXT; v_previous TEXT;
BEGIN
 v_definition:=pg_catalog.pg_get_functiondef('private.list_system_chats(uuid,uuid)'::regprocedure);
 IF position('public.voice_tables' IN v_definition)=0 THEN
 v_previous:=v_definition;
 v_definition:=replace(v_definition,'c.game_system_id=p_system AND (','c.game_system_id=p_system AND NOT EXISTS(SELECT 1 FROM public.voice_tables v WHERE v.chat_id=c.id) AND (');
 IF v_definition=v_previous THEN RAISE EXCEPTION 'Unexpected text-room directory definition; no function changed'; END IF;
 EXECUTE v_definition;
 END IF;
END;
$directory$;
CREATE INDEX IF NOT EXISTS system_lobby_messages_character_idx ON public.system_lobby_messages(character_id,game_system_id);
COMMIT;
