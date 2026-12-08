BEGIN;

-- Sanctions belong to a membership, never to the global account.
ALTER TABLE public.game_system_memberships ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
 CHECK (status IN ('active','suspended','removed'));
ALTER TABLE public.game_system_memberships ADD CONSTRAINT game_system_memberships_owner_active_check CHECK(role<>'owner' OR status='active');
-- Membership writes are RPC-only: historical hierarchy grants included global
-- Admin table writes, which would otherwise bypass Owner/status invariants.
REVOKE INSERT,UPDATE,DELETE ON public.game_system_memberships FROM PUBLIC,anon,authenticated;
DO $$ DECLARE v_columns TEXT; BEGIN
 SELECT string_agg(quote_ident(attname),',') INTO v_columns FROM pg_attribute
 WHERE attrelid='public.game_system_memberships'::regclass AND attnum>0 AND NOT attisdropped;
 EXECUTE 'REVOKE INSERT ('||v_columns||'), UPDATE ('||v_columns||') ON public.game_system_memberships FROM PUBLIC,anon,authenticated';
END $$;
CREATE INDEX game_system_memberships_status_idx ON public.game_system_memberships(game_system_id,status,user_id);
ALTER TABLE private.lobby_room_settings ADD COLUMN image_path TEXT,
 ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order >= 0),
 ADD COLUMN is_visible BOOLEAN NOT NULL DEFAULT true,
 ADD COLUMN is_archived BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE private.system_administration_events (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,
 actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
 subject_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
 action TEXT NOT NULL, resource_id UUID, occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX system_administration_events_system_idx ON private.system_administration_events(game_system_id,occurred_at DESC,id DESC);
ALTER TABLE private.system_administration_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_administration_events FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.system_participation_allowed(p_system UUID,p_user UUID DEFAULT NULL) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(p_user,private.system_lobby_user_id()) IS NOT NULL AND NOT EXISTS(
 SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=p_system
 AND m.user_id=COALESCE(p_user,private.system_lobby_user_id()) AND m.status<>'active');
$$;
REVOKE ALL ON FUNCTION private.system_participation_allowed(UUID,UUID) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.system_participation_allowed(UUID,UUID) TO authenticated;

CREATE OR REPLACE FUNCTION private.has_system_role(p_game_system_id UUID,p_roles TEXT[]) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.system_lobby_user_id() IS NOT NULL AND (private.is_platform_admin() OR EXISTS(
 SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=p_game_system_id
 AND m.user_id=private.system_lobby_user_id() AND m.status='active' AND m.role=ANY(p_roles)));
$$;
CREATE OR REPLACE FUNCTION private.can_access_game_system(p_game_system_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.system_lobby_user_id() IS NOT NULL AND (private.is_platform_admin() OR (
 private.system_participation_allowed(p_game_system_id) AND EXISTS(
 SELECT 1 FROM public.game_systems s WHERE s.id=p_game_system_id AND (s.is_public OR
 EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=s.id
 AND m.user_id=private.system_lobby_user_id() AND m.status='active')))));
$$;
CREATE OR REPLACE FUNCTION private.can_manage_chat(p_chat UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.chats c JOIN public.game_systems s ON s.id=c.game_system_id AND s.is_active
 JOIN public.game_system_memberships m ON m.game_system_id=c.game_system_id
 WHERE c.id=p_chat AND m.user_id=private.system_lobby_user_id() AND m.status='active' AND m.role IN ('owner','mod'));
$$;
CREATE OR REPLACE FUNCTION private.chat_permission(p_chat UUID,p_action TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE((SELECT CASE p_action WHEN 'view' THEN COALESCE(u.can_view,r.can_view,false)
 WHEN 'enter' THEN COALESCE(u.can_enter,r.can_enter,false) WHEN 'write' THEN COALESCE(u.can_write,r.can_write,false) ELSE false END
 FROM public.chats c JOIN public.game_systems s ON s.id=c.game_system_id AND s.is_active
 JOIN public.game_system_memberships m ON m.game_system_id=c.game_system_id AND m.user_id=private.system_lobby_user_id() AND m.status='active'
 LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
 LEFT JOIN public.chat_role_permissions r ON r.chat_id=c.id AND r.role=m.role
 LEFT JOIN public.chat_user_permissions u ON u.chat_id=c.id AND u.user_id=m.user_id
 WHERE c.id=p_chat AND (p_action='view' OR c.status='active')
 AND (NOT COALESCE(l.is_archived,false) OR m.role IN ('owner','mod'))
 AND (COALESCE(l.is_visible,true) OR m.role IN ('owner','mod'))),false);
$$;
CREATE OR REPLACE FUNCTION private.voice_system_member(p_system UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.game_systems s JOIN public.game_system_memberships m ON m.game_system_id=s.id
 WHERE s.id=p_system AND s.is_active AND 'voice'=ANY(s.play_mode)
 AND m.user_id=private.system_lobby_user_id() AND m.status='active');
$$;

-- Reject auto-enrolment/re-entry and privileged writes involving sanctioned players.
-- Trusted maintenance without a user JWT remains possible; membership status changes
-- are exclusively made by the administrative RPC (table grants stay read-only).
CREATE FUNCTION private.guard_system_participation_write() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_row JSONB:=to_jsonb(NEW); v_system UUID; v_user UUID; v_character UUID;
BEGIN
 IF private.system_lobby_user_id() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='game_system_memberships' THEN
  IF TG_OP='INSERT' AND NOT private.system_participation_allowed(NEW.game_system_id,NEW.user_id) THEN
   RAISE EXCEPTION 'system_participation_forbidden' USING ERRCODE='42501'; END IF;
  RETURN NEW;
 END IF;
 v_system:=(v_row->>'game_system_id')::uuid;
 v_user:=(v_row->>'user_id')::uuid;
 IF TG_TABLE_NAME='characters' THEN v_user:=NEW.user_id; END IF;
 v_character:=COALESCE((v_row->>'character_id')::uuid,(v_row->>'sender_character_id')::uuid);
 IF v_character IS NOT NULL THEN SELECT game_system_id,user_id INTO v_system,v_user FROM public.characters WHERE id=v_character; END IF;
 IF v_system IS NULL AND v_row->>'chat_id' IS NOT NULL THEN
  SELECT game_system_id INTO v_system FROM public.chats WHERE id=(v_row->>'chat_id')::uuid;
 END IF;
 IF v_system IS NOT NULL AND (NOT private.system_participation_allowed(v_system)
 OR (v_user IS NOT NULL AND NOT private.system_participation_allowed(v_system,v_user))) THEN
  RAISE EXCEPTION 'system_participation_forbidden' USING ERRCODE='42501';
 END IF;
 IF TG_TABLE_NAME='trade_offers' AND EXISTS(SELECT 1 FROM public.characters c
 WHERE c.id=(v_row->>'recipient_character_id')::uuid AND NOT private.system_participation_allowed(c.game_system_id,c.user_id)) THEN
  RAISE EXCEPTION 'system_participation_forbidden' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_system_participation_write() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t TEXT; BEGIN
 FOREACH t IN ARRAY ARRAY['game_system_memberships','characters','chat_members','messages','system_lobby_messages',
 'voice_table_tokens','rpg_invitations','purchases','character_inventory','character_wallets','character_currency_ledger','character_xp_ledger','daily_login_claims','trade_offers'] LOOP
 EXECUTE format('CREATE TRIGGER guard_system_participation_write BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.guard_system_participation_write()',t);
 END LOOP;
END $$;

-- Restrictive policies cover table REST/Realtime independently of privileged RPCs.
-- Platform administrators retain the existing global administrative RLS rights;
-- participation RPCs intentionally do not use that exception.
DO $$ DECLARE t RECORD; v_pred TEXT; BEGIN
 FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema='public'
 AND column_name='game_system_id' AND table_name<>'game_system_memberships' LOOP
  v_pred:='private.is_platform_admin() OR private.system_participation_allowed(game_system_id)';
  EXECUTE format('CREATE POLICY system_membership_active ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s) WITH CHECK (%s)',t.table_name,v_pred,v_pred);
 END LOOP;
 FOR t IN SELECT c.table_name FROM information_schema.columns c WHERE c.table_schema='public' AND c.column_name='character_id'
 AND NOT EXISTS(SELECT 1 FROM information_schema.columns s WHERE s.table_schema='public' AND s.table_name=c.table_name AND s.column_name='game_system_id') LOOP
  v_pred:='private.is_platform_admin() OR EXISTS(SELECT 1 FROM public.characters c WHERE c.id=character_id AND private.system_participation_allowed(c.game_system_id))';
  EXECUTE format('CREATE POLICY system_membership_active ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s) WITH CHECK (%s)',t.table_name,v_pred,v_pred);
 END LOOP;
END $$;

-- Gate legacy SECURITY DEFINER entry points in place, retaining their established
-- signatures, grants, quota checks and error semantics. These explicit names are
-- the participation surfaces; configuration/admin helpers keep global Admin rights.
DO $gates$
DECLARE f RECORD; v_def TEXT; v_gate TEXT;
BEGIN
 FOR f IN SELECT p.oid,p.proname,pg_get_function_arguments(p.oid) args FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('public','private') AND p.prokind='f' AND p.proname IN
 ('system_lobby','manage_system_localities','voice_lobby','list_system_chats','_join_game_system_with_password',
 'create_rpg_invitation','respond_rpg_invitation','_claim_daily_login_reward','get_daily_login_reward_state','_get_character_xp_summary','purchase_store_product',
 'get_trade_characters','get_trade_inventory','_insert_trade_offer','counter_trade_offer','respond_to_trade_offer','cancel_trade_offer')
 AND (SELECT lanname FROM pg_language WHERE oid=p.prolang)='plpgsql' LOOP
  IF f.args ~ '\mp_game_system_id\M' THEN v_gate:='NOT private.system_participation_allowed(p_game_system_id)';
  ELSIF f.args ~ '\mp_system_id\M' THEN v_gate:='NOT private.system_participation_allowed(p_system_id)';
  ELSIF f.args ~ '\mp_system\M' THEN v_gate:='NOT private.system_participation_allowed(p_system)';
  ELSIF f.args ~ '\mp_sender_character_id\M' THEN v_gate:='EXISTS(SELECT 1 FROM public.characters c WHERE c.id IN(p_sender_character_id,p_recipient_character_id) AND (NOT private.system_participation_allowed(c.game_system_id) OR NOT private.system_participation_allowed(c.game_system_id,c.user_id)))';
  ELSIF f.args ~ '\mp_character_id\M' AND f.args !~ '\mp_invitation_id\M' THEN v_gate:='EXISTS(SELECT 1 FROM public.characters c WHERE c.id=p_character_id AND NOT private.system_participation_allowed(c.game_system_id))';
  ELSIF f.args ~ '\mp_invitation_id\M' THEN v_gate:='EXISTS(SELECT 1 FROM public.rpg_invitations i WHERE i.id=p_invitation_id AND NOT private.system_participation_allowed(i.game_system_id))';
  ELSIF f.args ~ '\mp_offer_id\M' THEN v_gate:='EXISTS(SELECT 1 FROM public.trade_offers o JOIN public.characters c ON c.id IN(o.sender_character_id,o.recipient_character_id) WHERE o.id=p_offer_id AND (NOT private.system_participation_allowed(c.game_system_id) OR NOT private.system_participation_allowed(c.game_system_id,c.user_id)))';
  ELSE RAISE EXCEPTION 'Unrecognized participation function %',f.oid::regprocedure; END IF;
  v_def:=pg_get_functiondef(f.oid);
  v_def:=regexp_replace(v_def,'\mBEGIN\M','BEGIN IF '||v_gate||' THEN RETURN jsonb_build_object(''status'',''forbidden''); END IF;','i');
  EXECUTE v_def;
 END LOOP;
END;
$gates$;

CREATE OR REPLACE FUNCTION private.system_lobby_room(p_room UUID,p_character UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('chat',private.chat_info(c.id,p_character),'kind',COALESCE(l.kind,'locality'),
 'featured',COALESCE(l.featured,false),'host_name',COALESCE(p.display_name,p.username,'Mestre'),
 'image_path',l.image_path,'sort_order',COALESCE(l.sort_order,0),'is_visible',COALESCE(l.is_visible,true))
 FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
 LEFT JOIN public.user_profiles p ON p.user_id=c.owner_user_id WHERE c.id=p_room;
$$;
-- Existing lobby directories already use chat_permission/can_manage_chat; the new
-- visibility predicate therefore applies without exposing hidden rooms.
DO $$ DECLARE f RECORD; v_def TEXT; BEGIN
 FOR f IN SELECT to_regprocedure(x) oid FROM unnest(ARRAY[
 'private.system_lobby(text,uuid,uuid,uuid,jsonb)',
 'private.manage_system_localities(text,uuid,uuid,jsonb)']) x LOOP
 v_def:=pg_get_functiondef(f.oid);
 v_def:=replace(v_def,'ORDER BY COALESCE(l.featured, false) DESC, c.name, c.id','ORDER BY COALESCE(l.sort_order,0), COALESCE(l.featured, false) DESC, c.name, c.id');
 EXECUTE v_def;
 END LOOP;
 -- The legacy text and voice directories share the same persisted ordering.
 v_def:=pg_get_functiondef('private.list_system_chats(uuid,uuid)'::regprocedure);
 IF position('ORDER BY c.name,c.id' IN v_def)=0 THEN RAISE EXCEPTION 'Unexpected legacy text directory ordering'; END IF;
 v_def:=replace(v_def,'ORDER BY c.name,c.id','ORDER BY COALESCE((SELECT l.sort_order FROM private.lobby_room_settings l WHERE l.chat_id=c.id),0),c.name,c.id');
 EXECUTE v_def;
 v_def:=pg_get_functiondef('private.voice_lobby(text,uuid,uuid,uuid,jsonb)'::regprocedure);
 IF position('ORDER BY c.created_at DESC,c.id' IN v_def)=0 THEN RAISE EXCEPTION 'Unexpected legacy voice directory ordering'; END IF;
 v_def:=replace(v_def,'ORDER BY c.created_at DESC,c.id','ORDER BY COALESCE((SELECT l.sort_order FROM private.lobby_room_settings l WHERE l.chat_id=c.id),0),c.name,c.id');
 EXECUTE v_def;
END $$;

CREATE FUNCTION private.administrative_location(p_room UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',c.id,'name',c.name,'description',c.description,
 'kind',CASE WHEN v.chat_id IS NOT NULL THEN 'voice' ELSE COALESCE(l.kind,'locality') END,
 'status',CASE WHEN COALESCE(l.is_archived,false) OR c.status='archived' THEN 'archived' ELSE 'active' END,
 'featured',COALESCE(l.featured,false),'sort_order',COALESCE(l.sort_order,0),'is_visible',COALESCE(l.is_visible,true),
 'image_path',l.image_path,'max_players',c.max_players,'player_count',private.chat_player_count(c.id))
 FROM public.chats c LEFT JOIN private.lobby_room_settings l ON l.chat_id=c.id
 LEFT JOIN public.voice_tables v ON v.chat_id=c.id WHERE c.id=p_room;
$$;
REVOKE ALL ON FUNCTION private.administrative_location(UUID) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.administrative_activity(p_system UUID,p_subject UUID DEFAULT NULL,p_limit INTEGER DEFAULT 50) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',e.id,'actor_name',COALESCE(p.display_name,p.username,'Sistema'),
 'action',e.action,'resource_id',e.resource_id,'occurred_at',e.occurred_at) ORDER BY e.occurred_at DESC,e.id DESC),'[]'::jsonb)
 FROM (SELECT * FROM private.system_administration_events WHERE game_system_id=p_system
 AND (p_subject IS NULL OR subject_user_id=p_subject OR actor_user_id=p_subject) ORDER BY occurred_at DESC,id DESC LIMIT p_limit) e
 LEFT JOIN public.user_profiles p ON p.user_id=e.actor_user_id;
$$;
REVOKE ALL ON FUNCTION private.administrative_activity(UUID,UUID,INTEGER) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.system_administration(p_action TEXT,p_system UUID,p_resource UUID,p_payload JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_user UUID:=private.system_lobby_user_id(); v_role TEXT; v_admin BOOLEAN;
 v_page INTEGER; v_size INTEGER; v_query TEXT; v_total INTEGER; v_data JSONB; v_id UUID:=p_resource;
 v_room public.chats%ROWTYPE; v_rule JSONB; v_result JSONB; v_status TEXT; v_target_role TEXT;
 v_max INTEGER; v_kind TEXT; v_current JSONB; v_ids UUID[]; v_image TEXT; v_count INTEGER;
BEGIN
 IF v_user IS NULL THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system AND is_active) THEN
  RETURN jsonb_build_object('status','not_found'); END IF;
 SELECT role INTO v_role FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=v_user AND status='active';
 v_admin:=private.is_platform_admin();
 IF p_action='image' THEN
  SELECT c.* INTO v_room FROM public.chats c WHERE c.id=p_resource AND c.game_system_id=p_system;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
  IF NOT(private.chat_permission(p_resource,'view') OR private.can_manage_chat(p_resource)) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  RETURN jsonb_build_object('status','ok','data',jsonb_build_object('image_path',(SELECT image_path FROM private.lobby_room_settings WHERE chat_id=p_resource)));
 END IF;
 IF p_action IN ('locations','location','save_location','reorder_locations','archive_location','restore_location','delete_location','remove_participant') THEN
  IF v_role IS NULL OR v_role NOT IN ('owner','mod') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 ELSE
  IF NOT v_admin AND v_role IS DISTINCT FROM 'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 END IF;
 IF p_payload IS NULL OR jsonb_typeof(p_payload)<>'object' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 IF p_action IN ('members','locations') THEN
  IF COALESCE(p_payload->>'page','1') !~ '^[0-9]+$' OR COALESCE(p_payload->>'page_size','20') !~ '^[0-9]+$' THEN
   RETURN jsonb_build_object('status','invalid_input'); END IF;
  v_page:=COALESCE((p_payload->>'page')::integer,1); v_size:=COALESCE((p_payload->>'page_size')::integer,20);
  IF v_page NOT BETWEEN 1 AND 100000 OR v_size NOT BETWEEN 1 AND 100 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  v_query:=btrim(COALESCE(p_payload->>'query',''));
  IF length(v_query)>120 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
 END IF;
 IF p_action='overview' THEN
  SELECT jsonb_build_object('counts',jsonb_build_object(
   'members',(SELECT count(*) FROM public.game_system_memberships WHERE game_system_id=p_system AND status='active'),
   'characters',(SELECT count(*) FROM public.characters WHERE game_system_id=p_system AND status='active'),
   'localities',(SELECT count(*) FROM public.chats c WHERE game_system_id=p_system AND status<>'archived' AND NOT COALESCE((SELECT l.is_archived FROM private.lobby_room_settings l WHERE l.chat_id=c.id),false))),
   'upcoming_events',COALESCE((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.starts_at,e.id) FROM
    (SELECT * FROM public.game_system_events WHERE game_system_id=p_system AND ends_at>=now() ORDER BY starts_at,id LIMIT 10) e),'[]'::jsonb),
   'activities',private.administrative_activity(p_system,NULL,10),
   'pending_configuration',to_jsonb(array_remove(ARRAY[
    CASE WHEN NULLIF(btrim(s.description),'') IS NULL THEN 'description' END,
    CASE WHEN s.cover_image_path IS NULL THEN 'cover_image' END,
    CASE WHEN NOT EXISTS(SELECT 1 FROM public.chats WHERE game_system_id=p_system AND status='active') THEN 'locations' END,
    CASE WHEN NOT EXISTS(SELECT 1 FROM public.game_system_events WHERE game_system_id=p_system AND ends_at>=now()) THEN 'events' END
   ],NULL))) INTO v_data FROM public.game_systems s WHERE s.id=p_system;
 ELSIF p_action='members' THEN
  IF p_payload->>'role' IS NOT NULL AND p_payload->>'role' NOT IN ('owner','mod','user') OR
   p_payload->>'member_status' IS NOT NULL AND p_payload->>'member_status' NOT IN ('active','suspended','removed') THEN
   RETURN jsonb_build_object('status','invalid_input'); END IF;
  WITH filtered AS (
   SELECT m.*,p.username,COALESCE(p.display_name,p.username,'Jogador') display_name FROM public.game_system_memberships m
   LEFT JOIN public.user_profiles p ON p.user_id=m.user_id WHERE m.game_system_id=p_system
   AND (p_payload->>'role' IS NULL OR m.role=p_payload->>'role')
   AND (p_payload->>'member_status' IS NULL OR m.status=p_payload->>'member_status')
   AND (v_query='' OR position(lower(v_query) IN lower(COALESCE(p.username,'')||' '||COALESCE(p.display_name,'')))>0
    OR EXISTS(SELECT 1 FROM public.characters ch WHERE ch.game_system_id=p_system AND ch.user_id=m.user_id AND position(lower(v_query) IN lower(ch.character_name))>0))
  ), paged AS (SELECT * FROM filtered ORDER BY lower(display_name),user_id LIMIT v_size OFFSET (v_page-1)*v_size)
  SELECT jsonb_build_object('members',COALESCE((SELECT jsonb_agg(jsonb_build_object('user_id',m.user_id,'username',m.username,
   'display_name',m.display_name,'role',m.role,'status',m.status,'joined_at',m.created_at,
   'characters',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',ch.id,'name',ch.character_name,'status',ch.status) ORDER BY ch.character_name,ch.id)
    FROM public.characters ch WHERE ch.game_system_id=p_system AND ch.user_id=m.user_id),'[]'::jsonb)) ORDER BY lower(m.display_name),m.user_id) FROM paged m),'[]'::jsonb),
   'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
 ELSIF p_action='activity' THEN
  IF p_resource IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=p_resource) THEN
   RETURN jsonb_build_object('status','not_found'); END IF;
  v_data:=jsonb_build_object('activities',private.administrative_activity(p_system,p_resource,50));
 ELSIF p_action='locations' THEN
  IF (p_payload->>'kind' IS NOT NULL AND p_payload->>'kind' NOT IN ('locality','arena','table','voice')) OR
   (p_payload->>'location_status' IS NOT NULL AND p_payload->>'location_status' NOT IN ('active','archived')) OR
   (p_payload->>'availability' IS NOT NULL AND p_payload->>'availability' NOT IN ('available','full')) THEN
   RETURN jsonb_build_object('status','invalid_input'); END IF;
  WITH located AS (SELECT c.id,private.administrative_location(c.id) item FROM public.chats c WHERE c.game_system_id=p_system),
  filtered AS (SELECT * FROM located WHERE (v_query='' OR position(lower(v_query) IN lower(item->>'name'))>0)
   AND (p_payload->>'kind' IS NULL OR item->>'kind'=p_payload->>'kind')
   AND (p_payload->>'location_status' IS NULL OR item->>'status'=p_payload->>'location_status')
   AND (p_payload->>'availability' IS NULL OR CASE WHEN item->>'max_players' IS NULL OR (item->>'player_count')::integer<(item->>'max_players')::integer THEN 'available' ELSE 'full' END=p_payload->>'availability')),
  paged AS (SELECT * FROM filtered ORDER BY (item->>'sort_order')::integer,lower(item->>'name'),id LIMIT v_size OFFSET (v_page-1)*v_size)
  SELECT jsonb_build_object('locations',COALESCE((SELECT jsonb_agg(item ORDER BY (item->>'sort_order')::integer,lower(item->>'name'),id) FROM paged),'[]'::jsonb),
   'total',(SELECT count(*) FROM filtered),'page',v_page,'page_size',v_size) INTO v_data;
 ELSIF p_action IN ('location','save_location','archive_location','restore_location','delete_location','remove_participant') THEN
  -- Lock the parent system: creation/reordering and room changes share one order.
  PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
  IF p_resource IS NOT NULL THEN
   SELECT * INTO v_room FROM public.chats WHERE id=p_resource AND game_system_id=p_system FOR UPDATE;
   IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
  ELSIF p_action<>'save_location' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  IF p_action='location' THEN
   v_result:=private.room_operation('settings',p_resource,NULL,'{}');
   IF v_result->>'status'<>'ok' THEN RETURN v_result; END IF;
   v_data:=jsonb_build_object('location',private.administrative_location(p_resource),
    'settings',jsonb_build_object('max_players',v_room.max_players,'roles',v_result->'roles','users',v_result->'users'),
    'members',COALESCE((SELECT jsonb_agg(jsonb_build_object('user_id',m.user_id,'display_name',COALESCE(p.display_name,p.username,'Jogador'),'role',m.role) ORDER BY COALESCE(p.display_name,p.username,'Jogador'),m.user_id) FROM public.game_system_memberships m LEFT JOIN public.user_profiles p ON p.user_id=m.user_id WHERE m.game_system_id=p_system AND m.status='active'),'[]'::jsonb),
    'participants',COALESCE((SELECT jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name,'characters',p.characters) ORDER BY p.display_name,p.user_id)
    FROM (SELECT ch.user_id,COALESCE(pr.display_name,pr.username,'Jogador') display_name,
     jsonb_agg(jsonb_build_object('id',ch.id,'name',ch.character_name,'status',ch.status) ORDER BY ch.character_name,ch.id) characters
     FROM public.chat_members m JOIN public.characters ch ON ch.id=m.character_id LEFT JOIN public.user_profiles pr ON pr.user_id=ch.user_id
     WHERE m.chat_id=p_resource GROUP BY ch.user_id,pr.display_name,pr.username) p),'[]'::jsonb));
  ELSIF p_action='save_location' THEN
   v_kind:=p_payload->>'kind'; v_image:=p_payload->>'image_path';
   IF jsonb_typeof(p_payload->'name') IS DISTINCT FROM 'string' OR length(btrim(p_payload->>'name')) NOT BETWEEN 1 AND 80
    OR (p_payload->'description'<>'null'::jsonb AND jsonb_typeof(p_payload->'description') IS DISTINCT FROM 'string') OR NOT p_payload ? 'description'
    OR length(COALESCE(p_payload->>'description',''))>2000
    OR v_kind IS NULL OR v_kind NOT IN ('locality','arena','table','voice')
    OR jsonb_typeof(p_payload->'featured') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_payload->'is_visible') IS DISTINCT FROM 'boolean'
    OR COALESCE(p_payload->>'sort_order','') !~ '^[0-9]+$' OR (p_payload->>'sort_order')::numeric>2147483647
    OR NOT p_payload ? 'image_path' OR (v_image IS NOT NULL AND jsonb_typeof(p_payload->'image_path')<>'string')
    OR NOT p_payload ? 'max_players' OR (p_payload->>'max_players' IS NOT NULL AND (p_payload->>'max_players') !~ '^[0-9]+$')
    OR jsonb_typeof(p_payload->'roles') IS DISTINCT FROM 'array' OR jsonb_typeof(p_payload->'users') IS DISTINCT FROM 'array'
   THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   v_max:=(p_payload->>'max_players')::integer;
   IF v_max IS NOT NULL AND v_max NOT BETWEEN 1 AND 2147483647 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   IF p_resource IS NULL THEN
    IF v_role<>'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
    IF NOT EXISTS(SELECT 1 FROM public.game_systems WHERE id=p_system AND CASE WHEN v_kind='voice' THEN 'voice' ELSE 'text' END=ANY(play_mode)) THEN
     RETURN jsonb_build_object('status','invalid_input'); END IF;
    v_id:=gen_random_uuid();
   ELSE
    v_current:=private.administrative_location(p_resource);
    IF v_kind IS DISTINCT FROM v_current->>'kind' AND (v_kind='voice' OR v_current->>'kind'='voice') THEN
     RETURN jsonb_build_object('status','conflict','error','Voice identity cannot be converted'); END IF;
    IF v_role='mod' AND (btrim(p_payload->>'name') IS DISTINCT FROM v_room.name
     OR NULLIF(btrim(p_payload->>'description'),'') IS DISTINCT FROM v_room.description
     OR v_kind IS DISTINCT FROM v_current->>'kind' OR p_payload->'featured' IS DISTINCT FROM v_current->'featured'
     OR p_payload->'sort_order' IS DISTINCT FROM v_current->'sort_order' OR p_payload->'is_visible' IS DISTINCT FROM v_current->'is_visible'
     OR p_payload->'image_path' IS DISTINCT FROM v_current->'image_path') THEN
     RETURN jsonb_build_object('status','forbidden'); END IF;
    IF v_max IS NOT NULL AND v_max<private.chat_player_count(p_resource) THEN RETURN jsonb_build_object('status','conflict'); END IF;
   END IF;
   IF v_image IS NOT NULL AND (v_image !~ ('^'||p_system::text||'/'||v_id::text||'/[0-9a-fA-F-]{36}\.(png|jpg|jpeg|webp)$')
    OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='system-locality-images' AND name=v_image)) THEN
    RETURN jsonb_build_object('status','invalid_input'); END IF;
   -- Validate every rule before writes; the exception block also rolls back all
   -- statements if a constraint/duplicate or legacy settings check fails.
   IF jsonb_array_length(p_payload->'roles')>3 OR jsonb_array_length(p_payload->'users')>1000 THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   FOR v_rule IN SELECT value FROM jsonb_array_elements(p_payload->'roles') LOOP
    IF v_rule->>'role' IS NULL OR v_rule->>'role' NOT IN ('owner','mod','user')
     OR jsonb_typeof(v_rule->'view') IS DISTINCT FROM 'boolean' OR jsonb_typeof(v_rule->'enter') IS DISTINCT FROM 'boolean'
     OR jsonb_typeof(v_rule->'write') IS DISTINCT FROM 'boolean' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   END LOOP;
   FOR v_rule IN SELECT value FROM jsonb_array_elements(p_payload->'users') LOOP
    IF NOT EXISTS(SELECT 1 FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=(v_rule->>'user_id')::uuid)
     OR NOT (v_rule ?& ARRAY['view','enter','write'])
     OR (v_rule->'view'<>'null'::jsonb AND jsonb_typeof(v_rule->'view') IS DISTINCT FROM 'boolean')
     OR (v_rule->'enter'<>'null'::jsonb AND jsonb_typeof(v_rule->'enter') IS DISTINCT FROM 'boolean')
     OR (v_rule->'write'<>'null'::jsonb AND jsonb_typeof(v_rule->'write') IS DISTINCT FROM 'boolean') THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   END LOOP;
   IF (SELECT count(*)<>count(DISTINCT value->>'role') FROM jsonb_array_elements(p_payload->'roles'))
    OR (SELECT count(*)<>count(DISTINCT value->>'user_id') FROM jsonb_array_elements(p_payload->'users')) THEN
    RETURN jsonb_build_object('status','invalid_input'); END IF;
   PERFORM private.system_lobby_consume_quota('mutations');
   IF p_resource IS NULL THEN
    INSERT INTO public.chats(id,game_system_id,owner_user_id,name,description,max_players)
     VALUES(v_id,p_system,v_user,btrim(p_payload->>'name'),NULLIF(btrim(p_payload->>'description'),''),v_max);
    IF v_kind='voice' THEN INSERT INTO public.voice_tables(chat_id) VALUES(v_id); END IF;
   ELSE
    UPDATE public.chats SET name=btrim(p_payload->>'name'),description=NULLIF(btrim(p_payload->>'description'),''),max_players=v_max,updated_at=now() WHERE id=v_id;
   END IF;
   INSERT INTO private.lobby_room_settings(chat_id,kind,featured,image_path,sort_order,is_visible)
    VALUES(v_id,CASE WHEN v_kind='voice' THEN 'table' ELSE v_kind END,(p_payload->>'featured')::boolean,v_image,(p_payload->>'sort_order')::integer,(p_payload->>'is_visible')::boolean)
    ON CONFLICT(chat_id) DO UPDATE SET kind=excluded.kind,featured=excluded.featured,image_path=excluded.image_path,sort_order=excluded.sort_order,is_visible=excluded.is_visible;
   v_result:=private.room_operation('configure',v_id,NULL,p_payload);
   IF v_result->>'status'<>'ok' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
   v_data:=jsonb_build_object('status','ok','location_id',v_id);
  ELSIF p_action='remove_participant' THEN
   IF v_role IS DISTINCT FROM 'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   v_id:=(p_payload->>'user_id')::uuid;
   SELECT role INTO v_target_role FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=v_id;
   IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
   IF v_target_role='owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   DELETE FROM public.voice_table_tokens t USING public.characters c WHERE t.chat_id=p_resource AND t.character_id=c.id AND c.user_id=v_id;
   DELETE FROM public.chat_members m USING public.characters c WHERE m.chat_id=p_resource AND m.character_id=c.id AND c.user_id=v_id;
   v_data:=jsonb_build_object('status','ok','location_id',p_resource);
  ELSE
   IF v_role<>'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   IF p_action='delete_location' THEN
    IF EXISTS(SELECT 1 FROM public.messages WHERE chat_id=p_resource) OR EXISTS(SELECT 1 FROM public.chat_members WHERE chat_id=p_resource)
     OR EXISTS(SELECT 1 FROM public.rpg_invitations WHERE chat_id=p_resource) OR EXISTS(SELECT 1 FROM public.voice_table_tokens WHERE chat_id=p_resource) THEN
     RETURN jsonb_build_object('status','conflict','error','Location has history or links'); END IF;
    DELETE FROM public.chats WHERE id=p_resource;
   ELSE
    INSERT INTO private.lobby_room_settings(chat_id,is_archived) VALUES(p_resource,p_action='archive_location') ON CONFLICT(chat_id) DO UPDATE SET is_archived=excluded.is_archived;
    UPDATE public.chats SET status=CASE WHEN p_action='archive_location' THEN 'archived' WHEN EXISTS(SELECT 1 FROM public.voice_tables WHERE chat_id=p_resource AND phase='closed') THEN 'paused' ELSE 'active' END,updated_at=now() WHERE id=p_resource;
   END IF;
   v_data:=jsonb_build_object('status','ok','location_id',p_resource);
  END IF;
  IF p_action<>'location' THEN
   INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_id)
    VALUES(p_system,v_user,CASE WHEN p_action='remove_participant' THEN v_id END,p_action,COALESCE(p_resource,v_id));
  END IF;
 ELSIF p_action='reorder_locations' THEN
  IF v_role<>'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  IF jsonb_typeof(p_payload->'ids') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
  SELECT array_agg(value::uuid) INTO v_ids FROM jsonb_array_elements_text(p_payload->'ids');
  SELECT count(*) INTO v_count FROM public.chats WHERE game_system_id=p_system;
  IF COALESCE(cardinality(v_ids),0)<>v_count OR (SELECT count(DISTINCT x) FROM unnest(v_ids) x)<>v_count
   OR EXISTS(SELECT 1 FROM unnest(v_ids) x WHERE NOT EXISTS(SELECT 1 FROM public.chats c WHERE c.id=x AND c.game_system_id=p_system)) THEN
   RETURN jsonb_build_object('status','invalid_input'); END IF;
  INSERT INTO private.lobby_room_settings(chat_id,sort_order)
   SELECT id,ord-1 FROM unnest(v_ids) WITH ORDINALITY a(id,ord)
   ON CONFLICT(chat_id) DO UPDATE SET sort_order=excluded.sort_order;
  INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action) VALUES(p_system,v_user,p_action);
  v_data:=jsonb_build_object('status','ok');
 ELSIF p_action IN ('set_member_status','set_member_role') THEN
  IF NOT v_admin AND v_role IS DISTINCT FROM 'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
  SELECT role,status INTO v_target_role,v_status FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=p_resource FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
  IF v_target_role='owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  IF p_action='set_member_status' THEN
   IF (p_payload - 'status') <> '{}'::jsonb OR p_payload->>'status' IS NULL OR p_payload->>'status' NOT IN ('active','suspended','removed') THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   UPDATE public.game_system_memberships SET status=p_payload->>'status',updated_at=now() WHERE game_system_id=p_system AND user_id=p_resource;
  ELSE
   IF (p_payload - 'role') <> '{}'::jsonb OR p_payload->>'role' IS NULL OR p_payload->>'role' NOT IN ('mod','user') THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
   PERFORM private._set_system_moderator(p_system,p_resource,p_payload->>'role'='mod');
  END IF;
  IF p_action='set_member_status' THEN
   INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_id)
    VALUES(p_system,v_user,p_resource,p_action||':'||(p_payload->>'status'),p_resource);
  END IF;
  v_data:=jsonb_build_object('status','ok');
 ELSE RETURN jsonb_build_object('status','invalid_input');
 END IF;
 RETURN jsonb_build_object('status','ok','data',v_data);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR invalid_parameter_value OR not_null_violation OR check_violation OR unique_violation THEN
 RETURN jsonb_build_object('status','invalid_input');
 WHEN foreign_key_violation THEN RETURN jsonb_build_object('status','conflict');
END;
$$;
REVOKE ALL ON FUNCTION private.system_administration(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.system_administration(TEXT,UUID,UUID,JSONB) TO authenticated;
CREATE FUNCTION public.system_administration(p_action TEXT,p_system UUID,p_resource UUID DEFAULT NULL,p_payload JSONB DEFAULT '{}') RETURNS JSONB
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.system_administration(p_action,p_system,p_resource,p_payload); $$;
REVOKE ALL ON FUNCTION public.system_administration(TEXT,UUID,UUID,JSONB) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.system_administration(TEXT,UUID,UUID,JSONB) TO authenticated;

-- Defense against table writes and RPCs that grant XP without reading ownership.
DO $$ DECLARE v_def TEXT; BEGIN
 v_def:=pg_get_functiondef('private.grant_character_xp(uuid,uuid,text)'::regprocedure);
 v_def:=regexp_replace(v_def,'\mBEGIN\M','BEGIN IF EXISTS(SELECT 1 FROM public.characters c WHERE c.id=p_character_id AND NOT private.system_participation_allowed(c.game_system_id,c.user_id)) THEN RETURN 0; END IF;','i');
 EXECUTE v_def;
 v_def:=pg_get_functiondef('private._get_my_system_memberships()'::regprocedure);
 v_def:=replace(v_def,'WHERE membership.user_id = (SELECT private.active_user_id())','WHERE membership.status = ''active'' AND membership.user_id = (SELECT private.active_user_id())');
 v_def:=replace(v_def,'WHERE membership.user_id = (SELECT auth.uid())','WHERE membership.status = ''active'' AND membership.user_id = (SELECT auth.uid())');
 EXECUTE v_def;
 v_def:=pg_get_functiondef('private.voice_lobby(text,uuid,uuid,uuid,jsonb)'::regprocedure);
 v_def:=replace(v_def,'IF p_action=''create'' THEN','IF p_action=''create'' THEN IF NOT EXISTS(SELECT 1 FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=v_user AND role=''owner'' AND status=''active'') THEN RETURN jsonb_build_object(''status'',''forbidden''); END IF;');
 EXECUTE v_def;
END $$;

-- Offer history remains preserved, but list/expiry cannot act on sanctioned systems.
DO $$ DECLARE v_def TEXT; BEGIN
 v_def:=pg_get_functiondef('public.get_trade_offers(text,integer,integer)'::regprocedure);
 v_def:=replace(v_def,'AND (sender_user_id = v_user_id OR recipient_user_id = v_user_id);',
 'AND (sender_user_id = v_user_id OR recipient_user_id = v_user_id) AND private.system_participation_allowed(game_system_id) AND private.system_participation_allowed(game_system_id,sender_user_id) AND private.system_participation_allowed(game_system_id,recipient_user_id);');
 v_def:=replace(v_def,'WHERE (p_box =', 'WHERE private.system_participation_allowed(offer.game_system_id) AND private.system_participation_allowed(offer.game_system_id,offer.sender_user_id) AND private.system_participation_allowed(offer.game_system_id,offer.recipient_user_id) AND ((p_box =');
 v_def:=replace(v_def,'AND offer.status <> ''pending'')','AND offer.status <> ''pending''))');
 EXECUTE v_def;
END $$;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('system-locality-images','system-locality-images',false,5242880,ARRAY['image/png','image/jpeg','image/webp'])
 ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
CREATE FUNCTION private.locality_image_access(p_path TEXT,p_write BOOLEAN DEFAULT false) RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_system UUID; v_room UUID;
BEGIN
 IF private.system_lobby_user_id() IS NULL OR p_path !~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(png|jpg|jpeg|webp)$' THEN RETURN false; END IF;
 v_system:=split_part(p_path,'/',1)::uuid; v_room:=split_part(p_path,'/',2)::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.chats c JOIN public.game_systems s ON s.id=c.game_system_id
 WHERE c.id=v_room AND c.game_system_id=v_system AND s.is_active) THEN RETURN false; END IF;
 IF p_write THEN RETURN EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id=v_system
 AND m.user_id=private.system_lobby_user_id() AND m.role='owner' AND m.status='active'); END IF;
 RETURN private.can_manage_chat(v_room) OR (private.chat_permission(v_room,'view') AND
 EXISTS(SELECT 1 FROM private.lobby_room_settings l WHERE l.chat_id=v_room AND l.image_path=p_path));
EXCEPTION WHEN invalid_text_representation THEN RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION private.locality_image_access(TEXT,BOOLEAN) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.locality_image_access(TEXT,BOOLEAN) TO authenticated;
CREATE POLICY locality_images_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='system-locality-images' AND private.locality_image_access(name,false));
CREATE POLICY locality_images_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='system-locality-images' AND private.locality_image_access(name,true));
CREATE POLICY locality_images_update ON storage.objects FOR UPDATE TO authenticated
 USING(bucket_id='system-locality-images' AND private.locality_image_access(name,true))
 WITH CHECK(bucket_id='system-locality-images' AND private.locality_image_access(name,true));
CREATE FUNCTION private.locality_image_cleanup(p_path TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p_path ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(png|jpg|jpeg|webp)$'
 AND EXISTS(SELECT 1 FROM public.game_system_memberships m WHERE m.game_system_id::text=split_part(p_path,'/',1)
 AND m.user_id=private.system_lobby_user_id() AND m.role='owner' AND m.status='active');
$$;
REVOKE ALL ON FUNCTION private.locality_image_cleanup(TEXT) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.locality_image_cleanup(TEXT) TO authenticated;
CREATE POLICY locality_images_delete ON storage.objects FOR DELETE TO authenticated
 USING(bucket_id='system-locality-images' AND private.locality_image_cleanup(name));
CREATE POLICY locality_images_boundary ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
 USING(bucket_id<>'system-locality-images' OR private.locality_image_access(name,false) OR private.locality_image_cleanup(name))
 WITH CHECK(bucket_id<>'system-locality-images' OR private.locality_image_access(name,true));
ALTER POLICY locality_images_read ON storage.objects USING(bucket_id='system-locality-images' AND (private.locality_image_access(name,false) OR private.locality_image_cleanup(name)));

-- Role changes through both public APIs have one shared audit trigger.
CREATE FUNCTION private.audit_system_role_change() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.role IS DISTINCT FROM OLD.role THEN
 INSERT INTO private.system_administration_events(game_system_id,actor_user_id,subject_user_id,action,resource_id)
 VALUES(NEW.game_system_id,private.system_lobby_user_id(),NEW.user_id,'set_member_role:'||NEW.role,NEW.user_id);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.audit_system_role_change() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER audit_system_role_change AFTER UPDATE OF role ON public.game_system_memberships
 FOR EACH ROW EXECUTE FUNCTION private.audit_system_role_change();
DO $$ DECLARE v_def TEXT; BEGIN
 v_def:=pg_get_functiondef('public.heartbeat_game_system_lobby_presence(uuid)'::regprocedure);
 v_def:=replace(v_def,'WHERE membership.user_id = v_user_id','WHERE membership.status = ''active'' AND membership.user_id = v_user_id');
 v_def:=replace(v_def,'WHERE membership.game_system_id = presence.game_system_id','WHERE membership.status = ''active'' AND membership.game_system_id = presence.game_system_id');
 EXECUTE v_def;
 v_def:=pg_get_functiondef('public.list_my_social_invitations()'::regprocedure);
 v_def:=replace(v_def,'WHERE i.status = ''pending_owner_approval''','WHERE private.system_participation_allowed(i.game_system_id) AND i.status = ''pending_owner_approval''');
 v_def:=replace(v_def,'WHERE i.invitee_user_id = v_user_id AND (','WHERE private.system_participation_allowed(i.game_system_id) AND i.invitee_user_id = v_user_id AND (');
 EXECUTE v_def;
 v_def:=pg_get_functiondef('private.voice_lobby(text,uuid,uuid,uuid,jsonb)'::regprocedure);
 v_def:=replace(v_def,'WHERE c.game_system_id=p_system AND (private.chat_permission',
 'WHERE c.game_system_id=p_system AND NOT COALESCE((SELECT l.is_archived FROM private.lobby_room_settings l WHERE l.chat_id=c.id),false) AND (private.chat_permission');
 v_def:=replace(v_def,'IF p_action=''configure'' THEN',
 'IF p_action=''configure'' THEN IF COALESCE((SELECT l.is_archived FROM private.lobby_room_settings l WHERE l.chat_id=p_table),false) OR v_chat.status=''archived'' THEN RETURN jsonb_build_object(''status'',''forbidden''); END IF;');
 EXECUTE v_def;
END $$;

COMMIT;
