BEGIN;
CREATE TABLE private.system_community_posts(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('mural','rules','journal','chronicle')),state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','published','archived')),
 revision BIGINT NOT NULL DEFAULT 1,draft JSONB NOT NULL,published JSONB,pinned BOOLEAN NOT NULL DEFAULT false,published_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(id,game_system_id));
CREATE UNIQUE INDEX one_current_community_rules ON private.system_community_posts(game_system_id) WHERE kind='rules' AND state='published';
CREATE INDEX community_posts_listing ON private.system_community_posts(game_system_id,kind,state,pinned DESC,published_at DESC,id);
CREATE TABLE private.system_community_revisions(
 post_id UUID NOT NULL,game_system_id UUID NOT NULL,revision BIGINT NOT NULL,actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,action TEXT NOT NULL,snapshot JSONB NOT NULL,
 event_id UUID,location_id UUID,occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(post_id,revision),FOREIGN KEY(post_id,game_system_id) REFERENCES private.system_community_posts(id,game_system_id) ON DELETE CASCADE,
 FOREIGN KEY(event_id,game_system_id) REFERENCES public.game_system_events(id,game_system_id),FOREIGN KEY(location_id,game_system_id) REFERENCES public.chats(id,game_system_id));
ALTER TABLE private.system_community_posts ENABLE ROW LEVEL SECURITY;ALTER TABLE private.system_community_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_community_posts,private.system_community_revisions FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.community_content_json(p_content JSONB,p_system UUID) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$ SELECT CASE WHEN p_content IS NULL THEN NULL ELSE(p_content-ARRAY['location_id','location_name'])||COALESCE(private.event_locality_json(p_system,(p_content->>'location_id')::uuid),jsonb_build_object('location_id',NULL,'location_name',NULL)) END;$$;
REVOKE ALL ON FUNCTION private.community_content_json(JSONB,UUID) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.community_post_json(post private.system_community_posts,manage BOOLEAN) RETURNS JSONB LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',post.id,'game_system_id',post.game_system_id,'kind',post.kind,'state',post.state,'revision',post.revision,'draft',CASE WHEN manage THEN private.community_content_json(post.draft,post.game_system_id) ELSE NULL END,'published',private.community_content_json(post.published,post.game_system_id),'pinned',post.pinned,'published_at',post.published_at,'created_at',post.created_at,'updated_at',post.updated_at);
$$;
CREATE FUNCTION private.record_community_revision(post private.system_community_posts,p_action TEXT) RETURNS VOID LANGUAGE sql SET search_path='' AS $$
 INSERT INTO private.system_community_revisions(post_id,game_system_id,revision,actor_user_id,action,snapshot,event_id,location_id) VALUES(post.id,post.game_system_id,post.revision,private.system_lobby_user_id(),p_action,private.community_post_json(post,true),(post.draft->>'event_id')::uuid,(post.draft->>'location_id')::uuid);
$$;
CREATE FUNCTION public.manage_system_publications(p_action TEXT,p_system UUID,p_post UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor UUID:=private.system_lobby_user_id();manage BOOLEAN;post private.system_community_posts%ROWTYPE;previous private.system_community_posts%ROWTYPE;v_data JSONB;v_draft JSONB;v_page INTEGER;v_size INTEGER;v_state TEXT;v_kind TEXT;v_event UUID;v_location UUID;v_occurred TIMESTAMPTZ;
BEGIN
 IF actor IS NULL THEN RETURN jsonb_build_object('status','forbidden');END IF;
 manage:=private.has_system_role(p_system,ARRAY['owner']);
 IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system) THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF NOT manage AND(NOT private.system_participation_allowed(p_system) OR NOT private.can_access_game_system(p_system) OR NOT private.has_system_role(p_system,ARRAY['owner','mod','user']) OR NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system AND is_active)) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 IF p_action IN ('list','history') THEN
  IF p_payload-ARRAY['kind','state','page','page_size','event_id','location_id']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_page:=COALESCE((p_payload->>'page')::integer,1);v_size:=COALESCE((p_payload->>'page_size')::integer,20);v_kind:=p_payload->>'kind';v_state:=COALESCE(p_payload->>'state','published');v_event:=(p_payload->>'event_id')::uuid;v_location:=(p_payload->>'location_id')::uuid;
  IF v_page NOT BETWEEN 1 AND 100000 OR v_size NOT BETWEEN 1 AND 100 OR(v_kind IS NOT NULL AND v_kind NOT IN ('mural','rules','journal','chronicle','timeline')) OR v_state NOT IN ('all','draft','published','archived') THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF NOT manage AND v_state<>'published' THEN RETURN jsonb_build_object('status','forbidden');END IF;
  IF p_action='list' THEN
   WITH filtered AS(SELECT * FROM private.system_community_posts p WHERE p.game_system_id=p_system AND(v_kind IS NULL OR p.kind=v_kind OR(v_kind='timeline' AND p.kind IN ('journal','chronicle'))) AND(v_state='all' OR p.state=v_state) AND(v_event IS NULL OR COALESCE(p.published,p.draft)->>'event_id'=v_event::text) AND(v_location IS NULL OR COALESCE(p.published,p.draft)->>'location_id'=v_location::text)),paged AS(SELECT * FROM filtered ORDER BY pinned DESC,COALESCE((published->>'occurred_at')::timestamptz,published_at,created_at) DESC,id LIMIT v_size OFFSET(v_page-1)*v_size)
   SELECT jsonb_build_object('posts',COALESCE((SELECT jsonb_agg(private.community_post_json(p,manage) ORDER BY p.pinned DESC,COALESCE((p.published->>'occurred_at')::timestamptz,p.published_at,p.created_at) DESC,p.id) FROM paged p),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
  ELSE
   IF p_payload-ARRAY['page','page_size']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   IF NOT EXISTS(SELECT 1 FROM private.system_community_posts p WHERE p.id=p_post AND p.game_system_id=p_system AND(manage OR p.published IS NOT NULL)) THEN RETURN jsonb_build_object('status','not_found');END IF;
   SELECT p.kind INTO v_kind FROM private.system_community_posts p WHERE p.id=p_post;
   WITH filtered AS(SELECT * FROM private.system_community_revisions r WHERE(r.post_id=p_post OR(NOT manage AND v_kind='rules' AND r.snapshot->>'kind'='rules')) AND r.game_system_id=p_system AND(manage OR r.action='publish')),paged AS(SELECT * FROM filtered ORDER BY occurred_at DESC,post_id DESC,revision DESC LIMIT v_size OFFSET(v_page-1)*v_size)
   SELECT jsonb_build_object('history',COALESCE((SELECT jsonb_agg(jsonb_build_object('revision',p.revision,'action',p.action,'occurred_at',p.occurred_at,'snapshot',CASE WHEN manage THEN p.snapshot ELSE(p.snapshot-ARRAY['draft','published'])||jsonb_build_object('draft',NULL,'published',private.community_content_json(p.snapshot->'published',p_system)) END) ORDER BY p.occurred_at DESC,p.post_id DESC,p.revision DESC) FROM paged p),'[]'::jsonb),'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
  END IF;
  RETURN jsonb_build_object('status','ok','data',v_data);
 END IF;
 IF p_action='detail' THEN
  IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT * INTO post FROM private.system_community_posts p WHERE p.id=p_post AND p.game_system_id=p_system AND(manage OR p.state='published');IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
  RETURN jsonb_build_object('status','ok','data',jsonb_build_object('post',private.community_post_json(post,manage)));
 END IF;
 IF NOT manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
 PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
 actor:=private.system_lobby_user_id();manage:=private.has_system_role(p_system,ARRAY['owner']);IF actor IS NULL OR NOT manage THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF p_post IS NOT NULL THEN SELECT * INTO post FROM private.system_community_posts p WHERE p.id=p_post AND p.game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;END IF;
 IF jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' IS DISTINCT FROM(CASE WHEN p_post IS NULL THEN 1 ELSE post.revision END)::text THEN RETURN jsonb_build_object('status','conflict');END IF;
 IF p_action='save' THEN
  IF p_payload-ARRAY['kind','title','body','event_id','location_id','occurred_at','expected_revision']<>'{}'::jsonb OR NOT p_payload ?& ARRAY['kind','title','body','event_id','location_id','occurred_at','expected_revision'] OR p_payload->>'kind' IS NULL OR p_payload->>'kind' NOT IN ('mural','rules','journal','chronicle') OR jsonb_typeof(p_payload->'title') IS DISTINCT FROM 'string' OR private.management_text_length(private.management_trim(p_payload->>'title')) NOT BETWEEN 1 AND 120 OR jsonb_typeof(p_payload->'body') IS DISTINCT FROM 'string' OR private.management_text_length(private.management_trim(p_payload->>'body')) NOT BETWEEN 1 AND 10000 THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF p_post IS NOT NULL AND(post.state='archived' OR post.kind<>p_payload->>'kind') THEN RETURN jsonb_build_object('status','conflict');END IF;
  v_event:=(p_payload->>'event_id')::uuid;v_location:=(p_payload->>'location_id')::uuid;v_occurred:=(p_payload->>'occurred_at')::timestamptz;
  IF(v_event IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.game_system_events e WHERE e.id=v_event AND e.game_system_id=p_system)) OR(v_location IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id WHERE c.id=v_location AND c.game_system_id=p_system AND c.status='active' AND NOT COALESCE(l.is_archived,false))) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_draft:=jsonb_build_object('title',private.management_trim(p_payload->>'title'),'body',private.management_trim(p_payload->>'body'),'event_id',v_event,'location_id',v_location,'occurred_at',v_occurred);
  IF p_post IS NULL THEN INSERT INTO private.system_community_posts(game_system_id,kind,draft) VALUES(p_system,p_payload->>'kind',v_draft) RETURNING * INTO post;
  ELSE UPDATE private.system_community_posts p SET draft=v_draft,revision=p.revision+1,updated_at=clock_timestamp() WHERE p.id=p_post RETURNING * INTO post;END IF;
 ELSE
  IF p_post IS NULL OR p_payload-ARRAY['expected_revision','pinned']<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF p_action='publish' THEN
   IF post.state='archived' THEN RETURN jsonb_build_object('status','conflict');END IF;
   IF(post.draft->>'location_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id WHERE c.id=(post.draft->>'location_id')::uuid AND c.game_system_id=p_system AND c.status='active' AND NOT COALESCE(l.is_archived,false))) OR(post.draft->>'event_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.game_system_events e WHERE e.id=(post.draft->>'event_id')::uuid AND e.game_system_id=p_system)) THEN RETURN jsonb_build_object('status','conflict');END IF;
   IF post.kind='rules' THEN
    FOR previous IN SELECT * FROM private.system_community_posts p WHERE p.game_system_id=p_system AND p.kind='rules' AND p.state='published' AND p.id<>p_post FOR UPDATE LOOP
     UPDATE private.system_community_posts SET state='archived',pinned=false,revision=revision+1,updated_at=clock_timestamp() WHERE id=previous.id RETURNING * INTO previous;PERFORM private.record_community_revision(previous,'superseded');
    END LOOP;
   END IF;
   UPDATE private.system_community_posts p SET published=p.draft,state='published',published_at=clock_timestamp(),revision=p.revision+1,updated_at=clock_timestamp() WHERE p.id=p_post RETURNING * INTO post;
  ELSIF p_action='pin' THEN
   IF jsonb_typeof(p_payload->'pinned') IS DISTINCT FROM 'boolean' OR post.state<>'published' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
   UPDATE private.system_community_posts p SET pinned=(p_payload->>'pinned')::boolean,revision=p.revision+1,updated_at=clock_timestamp() WHERE p.id=p_post RETURNING * INTO post;
  ELSIF p_action='archive' THEN
   IF post.state='archived' THEN RETURN jsonb_build_object('status','conflict');END IF;
   UPDATE private.system_community_posts p SET state='archived',pinned=false,revision=p.revision+1,updated_at=clock_timestamp() WHERE p.id=p_post RETURNING * INTO post;
  ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
 END IF;
 PERFORM private.record_community_revision(post,p_action);
 INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,actor,'community_'||p_action,post.id);
 RETURN jsonb_build_object('status','ok','data',jsonb_build_object('post',private.community_post_json(post,true)));
EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');WHEN foreign_key_violation OR unique_violation THEN RETURN jsonb_build_object('status','conflict');END $$;
REVOKE ALL ON FUNCTION private.community_post_json(private.system_community_posts,BOOLEAN),private.record_community_revision(private.system_community_posts,TEXT),public.manage_system_publications(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_system_publications(TEXT,UUID,UUID,JSONB) TO authenticated;
COMMIT;
