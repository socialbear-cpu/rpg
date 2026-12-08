BEGIN;
ALTER TABLE public.game_systems ADD COLUMN modules JSONB NOT NULL DEFAULT '{"inventory":true,"economy":true,"store":true,"trading":true,"experience":true,"daily_rewards":true,"events":true,"community":true}',ADD COLUMN modules_revision BIGINT NOT NULL DEFAULT 1;
GRANT SELECT(modules,modules_revision) ON public.game_systems TO authenticated;
CREATE FUNCTION private.valid_system_modules(flags JSONB) RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$ BEGIN
 IF jsonb_typeof(flags) IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 RETURN flags ?& ARRAY['inventory','economy','store','trading','experience','daily_rewards','events','community'] AND flags-ARRAY['inventory','economy','store','trading','experience','daily_rewards','events','community']='{}'::jsonb AND NOT EXISTS(SELECT 1 FROM jsonb_each(flags) e WHERE jsonb_typeof(e.value)<>'boolean');END $$;
ALTER TABLE public.game_systems ADD CONSTRAINT valid_system_module_flags CHECK(private.valid_system_modules(modules));
CREATE FUNCTION private.system_module_enabled(p_system UUID,p_module TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT COALESCE((SELECT(modules->>p_module)::boolean FROM public.game_systems WHERE id=p_system),true);$$;
CREATE FUNCTION private.require_system_module(p_system UUID,p_module TEXT,p_lock BOOLEAN DEFAULT true) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF p_lock THEN PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;END IF;
 IF NOT private.system_module_enabled(p_system,p_module) THEN RAISE EXCEPTION 'SYSTEM_MODULE_DISABLED' USING ERRCODE='P0001';END IF;END $$;
CREATE FUNCTION private.system_modules_preview(p_system UUID,flags JSONB) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE reasons JSONB:='[]';trades INTEGER;events INTEGER;item_count INTEGER;money_count INTEGER;xp_count INTEGER;
BEGIN
 IF NOT private.valid_system_modules(flags) THEN RAISE EXCEPTION 'Invalid modules' USING ERRCODE='22023';END IF;
 SELECT count(*) INTO trades FROM public.trade_offers WHERE game_system_id=p_system AND status='pending' AND expires_at>clock_timestamp();
 SELECT count(*) INTO events FROM public.game_system_events WHERE game_system_id=p_system AND status='in_progress';
 IF(flags->>'store')::boolean AND(NOT(flags->>'inventory')::boolean OR NOT(flags->>'economy')::boolean) THEN reasons:=reasons||jsonb_build_array('A Loja exige Inventário e Economia.');END IF;
 IF(flags->>'trading')::boolean AND NOT(flags->>'inventory')::boolean THEN reasons:=reasons||jsonb_build_array('Trocas exigem Inventário.');END IF;
 IF trades>0 AND(NOT(flags->>'trading')::boolean OR NOT(flags->>'inventory')::boolean) THEN reasons:=reasons||jsonb_build_array('Conclua, recuse ou cancele as trocas pendentes antes de desativar.');END IF;
 IF events>0 AND NOT(flags->>'events')::boolean THEN reasons:=reasons||jsonb_build_array('Finalize ou cancele os eventos em andamento antes de desativar Eventos.');END IF;
 IF(flags->>'daily_rewards')::boolean THEN
  SELECT count(*) FILTER(WHERE item_id IS NOT NULL AND quantity>0),count(*) FILTER(WHERE currency_amount>0) INTO item_count,money_count FROM public.daily_login_rewards WHERE game_system_id=p_system;
  SELECT count(*) INTO xp_count FROM public.game_system_xp_sources WHERE game_system_id=p_system AND source_type='daily_login' AND is_enabled AND award_amount>0;
  IF item_count>0 AND NOT(flags->>'inventory')::boolean THEN reasons:=reasons||jsonb_build_array('As recompensas diárias configuradas exigem Inventário.');END IF;
  IF money_count>0 AND NOT(flags->>'economy')::boolean THEN reasons:=reasons||jsonb_build_array('As recompensas diárias configuradas exigem Economia.');END IF;
  IF xp_count>0 AND NOT(flags->>'experience')::boolean THEN reasons:=reasons||jsonb_build_array('O XP diário configurado exige Experiência/Progressão.');END IF;
 END IF;
 IF(flags->>'events')::boolean OR events>0 THEN
  SELECT count(*) FILTER(WHERE COALESCE(p.snapshot,p.plan)->>'item_id' IS NOT NULL AND COALESCE((COALESCE(p.snapshot,p.plan)->>'quantity')::integer,0)>0),count(*) FILTER(WHERE COALESCE((COALESCE(p.snapshot,p.plan)->>'currency_amount')::numeric,0)>0),count(*) FILTER(WHERE COALESCE(p.snapshot,p.plan)->>'xp_source_id' IS NOT NULL) INTO item_count,money_count,xp_count FROM private.system_event_reward_plans p JOIN public.game_system_events e ON e.id=p.event_id WHERE p.game_system_id=p_system AND e.status IN ('scheduled','in_progress');
  IF item_count>0 AND NOT(flags->>'inventory')::boolean THEN reasons:=reasons||jsonb_build_array('Os prêmios de eventos exigem Inventário.');END IF;
  IF money_count>0 AND NOT(flags->>'economy')::boolean THEN reasons:=reasons||jsonb_build_array('Os prêmios de eventos exigem Economia.');END IF;
  IF xp_count>0 AND NOT(flags->>'experience')::boolean THEN reasons:=reasons||jsonb_build_array('Os prêmios de eventos exigem Experiência/Progressão.');END IF;
 END IF;
 RETURN jsonb_build_object('blocked',jsonb_array_length(reasons)>0,'reasons',reasons,'counts',jsonb_build_object('pending_trades',trades,'active_events',events));
END $$;
CREATE FUNCTION public.manage_system_modules(p_action TEXT,p_system UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE system public.game_systems%ROWTYPE;flags JSONB;preview JSONB;BEGIN
 SELECT * INTO system FROM public.game_systems WHERE id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF private.system_lobby_user_id() IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 IF p_action='read' THEN IF p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;flags:=system.modules;
 ELSIF p_action IN ('preview','save') THEN
  IF p_payload-ARRAY['modules','expected_revision']<>'{}'::jsonb OR NOT private.valid_system_modules(p_payload->'modules') THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  IF jsonb_typeof(p_payload->'expected_revision') IS DISTINCT FROM 'number' OR p_payload->>'expected_revision' IS DISTINCT FROM system.modules_revision::text THEN RETURN jsonb_build_object('status','conflict');END IF;flags:=p_payload->'modules';
 ELSE RETURN jsonb_build_object('status','invalid_input');END IF;
 preview:=private.system_modules_preview(p_system,flags);
 IF p_action='save' THEN
  IF(preview->>'blocked')::boolean THEN RETURN jsonb_build_object('status','conflict','data',preview);END IF;
  IF flags IS DISTINCT FROM system.modules THEN UPDATE public.game_systems SET modules=flags,modules_revision=modules_revision+1,updated_at=clock_timestamp() WHERE id=p_system RETURNING * INTO system;
   INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action,resource_id) VALUES(p_system,private.system_lobby_user_id(),'save_modules',p_system);
  END IF;
 END IF;
 RETURN jsonb_build_object('status','ok','data',preview||jsonb_build_object('modules',flags,'revision',system.modules_revision));
END $$;
CREATE FUNCTION private.guard_module_assets() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE row_data JSONB:=to_jsonb(NEW);old_data JSONB;sys UUID;key TEXT;BEGIN
 IF TG_OP='UPDATE' THEN old_data:=to_jsonb(OLD);END IF;
 IF auth.uid() IS NULL THEN RETURN NEW;END IF;
 sys:=COALESCE((row_data->>'game_system_id')::uuid,(SELECT c.game_system_id FROM public.characters c WHERE c.id=(row_data->>'character_id')::uuid));
 key:=CASE TG_TABLE_NAME WHEN 'character_wallets' THEN 'economy' WHEN 'character_currency_ledger' THEN 'economy' WHEN 'character_xp_ledger' THEN 'experience' WHEN 'daily_login_claims' THEN 'daily_rewards' WHEN 'game_system_events' THEN 'events' WHEN 'trade_offers' THEN 'trading' WHEN 'trade_offer_lines' THEN 'trading' WHEN 'purchases' THEN 'store' WHEN 'purchase_items' THEN 'store' ELSE 'inventory' END;
 IF TG_TABLE_NAME='character_wallets' AND(TG_OP='INSERT' AND (row_data->>'balance')::numeric=0 OR TG_OP='UPDATE' AND row_data->'balance' IS NOT DISTINCT FROM old_data->'balance') THEN RETURN NEW;END IF;
 IF TG_TABLE_NAME='game_system_events' AND TG_OP='UPDATE' AND row_data->>'status'='cancelled' THEN RETURN NEW;END IF;
 IF TG_TABLE_NAME='trade_offers' AND TG_OP='UPDATE' AND row_data->>'status' IN ('cancelled','declined','expired') THEN RETURN NEW;END IF;
 PERFORM private.require_system_module(sys,key);RETURN NEW;
END $$;
DO $$ DECLARE t TEXT;BEGIN FOREACH t IN ARRAY ARRAY['character_wallets','character_currency_ledger','character_xp_ledger','character_inventory','daily_login_claims','game_system_events','trade_offers','trade_offer_lines','purchases','purchase_items'] LOOP EXECUTE format('CREATE TRIGGER guard_module_assets BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.guard_module_assets()',t);END LOOP;END $$;
CREATE FUNCTION private.guard_module_configuration() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE preview JSONB;BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW;END IF;
 PERFORM 1 FROM public.game_systems WHERE id=NEW.game_system_id FOR UPDATE;
 SELECT private.system_modules_preview(id,modules) INTO preview FROM public.game_systems WHERE id=NEW.game_system_id;
 IF(preview->>'blocked')::boolean THEN RAISE EXCEPTION 'SYSTEM_MODULE_DISABLED' USING ERRCODE='P0001';END IF;RETURN NEW;
END $$;
CREATE TRIGGER module_daily_configuration AFTER INSERT OR UPDATE ON public.daily_login_rewards FOR EACH ROW EXECUTE FUNCTION private.guard_module_configuration();
CREATE TRIGGER module_daily_xp_configuration AFTER INSERT OR UPDATE ON public.game_system_xp_sources FOR EACH ROW EXECUTE FUNCTION private.guard_module_configuration();
CREATE TRIGGER module_event_configuration AFTER INSERT OR UPDATE ON private.system_event_reward_plans FOR EACH ROW EXECUTE FUNCTION private.guard_module_configuration();
DO $$ DECLARE t RECORD;predicate TEXT;BEGIN
 FOR t IN SELECT * FROM(VALUES('items','inventory','game_system_id'),('character_inventory','inventory',NULL),('character_wallets','economy',NULL),('character_currency_ledger','economy','game_system_id'),('character_xp_ledger','experience','game_system_id'),('game_system_xp_settings','experience','game_system_id'),('game_system_xp_sources','experience','game_system_id'),('store_products','store','game_system_id'),('products','store','game_system_id'),('purchases','store','game_system_id'),('purchase_items','store','game_system_id'),('daily_login_system_popup_views','daily_rewards','game_system_id'),('trade_offers','trading','game_system_id'),('trade_offer_lines','trading','game_system_id'),('daily_login_rewards','daily_rewards','game_system_id'),('daily_login_claims','daily_rewards','game_system_id'),('game_system_events','events','game_system_id'))v(tab,key,scope) LOOP
  IF t.scope IS NULL THEN predicate:=format('EXISTS(SELECT 1 FROM public.characters c WHERE c.id=character_id AND(private.has_system_role(c.game_system_id,ARRAY[''owner'']) OR private.system_module_enabled(c.game_system_id,%L)))',t.key);
  ELSE predicate:=format('(private.has_system_role(game_system_id,ARRAY[''owner'']) OR private.system_module_enabled(game_system_id,%L))',t.key);END IF;
  EXECUTE format('CREATE POLICY module_read_boundary ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING(%s)',t.tab,predicate);
 END LOOP;
END $$;
-- Wrap existing PL/pgSQL bodies in an outer guard. The original exception block cannot swallow a disabled-module error.
DO $$ DECLARE item RECORD;proc RECORD;body TEXT;source TEXT;guard TEXT;BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('private','_claim_daily_login_reward','p_game_system_id','daily_rewards',NULL),
 ('private','grant_character_xp','(SELECT game_system_id FROM public.characters WHERE id=p_character_id)','experience',NULL),
 ('private','_get_character_xp_summary','(SELECT game_system_id FROM public.characters WHERE id=p_character_id)','experience','owner_read'),
 ('public','get_daily_login_reward_state','p_game_system_id','daily_rewards','owner_read'),
 ('private','_insert_trade_offer','(SELECT game_system_id FROM public.characters WHERE id=p_sender_character_id)','trading',NULL),
 ('public','counter_trade_offer','(SELECT game_system_id FROM public.trade_offers WHERE id=p_offer_id)','trading',NULL),
 ('public','respond_to_trade_offer','(SELECT game_system_id FROM public.trade_offers WHERE id=p_offer_id)','trading','trade_response'),
 ('public','get_trade_characters','p_game_system_id','trading','owner_read'),
 ('public','get_trade_inventory','p_game_system_id','trading','owner_read'),
 ('public','purchase_store_product','(SELECT game_system_id FROM public.characters WHERE id=p_character_id)','store',NULL),
 ('public','manage_system_event','p_system','events','event_read'),
 ('public','manage_event_participation','p_system','events','participants'),
 ('public','manage_event_rewards','p_system','events','reward_read'),
 ('public','manage_system_publications','p_system','community','publication_read'),
 ('public','manage_community_participation','p_system','community','community_read')
 )v(schema_name,name,scope,key,exception) LOOP
  FOR proc IN SELECT p.oid,p.prosrc FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_language l ON l.oid=p.prolang WHERE n.nspname=item.schema_name AND p.proname=item.name AND l.lanname='plpgsql' LOOP
   guard:=format('PERFORM private.require_system_module(%s,%L);',item.scope,item.key);
   IF item.exception='owner_read' THEN guard:=format('IF NOT private.has_system_role(%s,ARRAY[''owner'']) THEN PERFORM private.require_system_module(%s,%L,false);END IF;',item.scope,item.scope,item.key);
   ELSIF item.exception='trade_response' THEN guard:='IF p_action<>''decline'' THEN '||guard||'END IF;';
   ELSIF item.exception='event_read' THEN guard:='IF NOT(p_action IN (''agenda'',''details'',''history'',''time_preview'',''legacy_list'',''cancel'',''delete'') AND private.has_system_role(p_system,ARRAY[''owner''])) THEN '||guard||'END IF;';
   ELSIF item.exception='participants' THEN guard:='IF NOT(p_action=''participants'' AND private.has_system_role(p_system,ARRAY[''owner'']) OR p_action=''cancel_registration'') THEN '||guard||'END IF;';
   ELSIF item.exception='reward_read' THEN guard:='IF NOT(p_action IN (''get'',''save'') AND private.has_system_role(p_system,ARRAY[''owner''])) THEN '||guard||'END IF;';
   ELSIF item.exception='publication_read' THEN guard:='IF NOT(p_action IN (''list'',''detail'',''history'') AND private.has_system_role(p_system,ARRAY[''owner''])) THEN '||guard||'END IF;';
   ELSIF item.exception='community_read' THEN guard:='IF NOT(p_action IN (''polls'',''poll'',''suggestions'',''suggestion_history'',''close_poll'') AND private.has_system_role(p_system,ARRAY[''owner''])) THEN '||guard||'END IF;';END IF;
   body:=E'\nBEGIN\n'||guard||E'\n'||regexp_replace(proc.prosrc,'[[:space:];]+$','','g')||E';\nEND;\n';source:=replace(pg_get_functiondef(proc.oid),proc.prosrc,body);EXECUTE source;
  END LOOP;
 END LOOP;
END $$;
DO $$ DECLARE source TEXT;body TEXT;v_oid OID;BEGIN
 v_oid:='private._take_daily_login_popup(uuid)'::regprocedure;SELECT prosrc INTO body FROM pg_proc WHERE pg_proc.oid=v_oid;
 source:=replace(pg_get_functiondef(v_oid),body,E'BEGIN\nPERFORM 1 FROM public.game_systems WHERE id=p_game_system_id FOR UPDATE;IF NOT private.system_module_enabled(p_game_system_id,''daily_rewards'') THEN RETURN false;END IF;\n'||regexp_replace(body,'[[:space:];]+$','','g')||E';\nEND;');EXECUTE source;
 v_oid:='private._take_daily_login_popup()'::regprocedure;SELECT prosrc INTO body FROM pg_proc WHERE pg_proc.oid=v_oid;
 source:=replace(pg_get_functiondef(v_oid),body,E'BEGIN\nIF NOT EXISTS(SELECT 1 FROM public.characters c JOIN public.game_systems s ON s.id=c.game_system_id WHERE c.user_id=auth.uid() AND c.status=''active'' AND s.is_active AND s.daily_login_rewards_enabled AND private.system_module_enabled(s.id,''daily_rewards'')) THEN RETURN false;END IF;\n'||regexp_replace(body,'[[:space:];]+$','','g')||E';\nEND;');EXECUTE source;
 source:=pg_get_functiondef('public.get_trade_offers(text,integer,integer)'::regprocedure);source:=replace(source,'WHERE private.system_participation_allowed(offer.game_system_id)','WHERE private.system_module_enabled(offer.game_system_id,''trading'') AND private.system_participation_allowed(offer.game_system_id)');EXECUTE source;
 -- Keep the legacy profile response synchronized with access and module metadata.
 FOR v_oid IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','private') AND p.proname IN ('_update_game_system_access_settings','update_game_system_profile','create_game_system_with_character_sheet') LOOP
  source:=pg_get_functiondef(v_oid);source:=replace(source,'''is_public'', v_system.is_public','''is_public'', v_system.is_public,''access_mode'',v_system.access_mode,''access_revision'',v_system.access_revision,''modules'',v_system.modules,''modules_revision'',v_system.modules_revision');EXECUTE source;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION private.valid_system_modules(JSONB),private.system_module_enabled(UUID,TEXT),private.require_system_module(UUID,TEXT,BOOLEAN),private.system_modules_preview(UUID,JSONB),private.guard_module_assets(),private.guard_module_configuration(),public.manage_system_modules(TEXT,UUID,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.system_module_enabled(UUID,TEXT),private.require_system_module(UUID,TEXT,BOOLEAN),public.manage_system_modules(TEXT,UUID,JSONB) TO authenticated;
COMMIT;
