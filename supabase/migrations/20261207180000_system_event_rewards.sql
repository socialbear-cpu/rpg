BEGIN;
CREATE TABLE private.system_event_reward_plans(event_id UUID PRIMARY KEY,game_system_id UUID NOT NULL REFERENCES public.game_systems(id) ON DELETE CASCADE,plan JSONB NOT NULL,snapshot JSONB,frozen_at TIMESTAMPTZ,plan_item_id UUID GENERATED ALWAYS AS ((plan->>'item_id')::uuid) STORED,snapshot_item_id UUID GENERATED ALWAYS AS ((snapshot->>'item_id')::uuid) STORED,FOREIGN KEY(plan_item_id,game_system_id) REFERENCES public.items(id,game_system_id),FOREIGN KEY(snapshot_item_id,game_system_id) REFERENCES public.items(id,game_system_id),FOREIGN KEY(event_id,game_system_id) REFERENCES public.game_system_events(id,game_system_id));
CREATE TABLE private.system_event_reward_grants(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),event_id UUID NOT NULL,character_id UUID NOT NULL,game_system_id UUID NOT NULL,snapshot JSONB NOT NULL,granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(event_id,character_id),FOREIGN KEY(event_id,game_system_id) REFERENCES public.game_system_events(id,game_system_id),FOREIGN KEY(character_id,game_system_id) REFERENCES public.characters(id,game_system_id) ON DELETE CASCADE);
ALTER TABLE private.system_event_reward_plans ENABLE ROW LEVEL SECURITY;ALTER TABLE private.system_event_reward_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_event_reward_plans,private.system_event_reward_grants FROM PUBLIC,anon,authenticated;
ALTER TABLE public.notifications ADD COLUMN deduplication_key TEXT;
CREATE UNIQUE INDEX notification_deduplication ON public.notifications(recipient_user_id,deduplication_key) WHERE deduplication_key IS NOT NULL;
CREATE FUNCTION public.manage_event_rewards(p_action TEXT,p_system UUID,p_event UUID,p_payload JSONB) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE event public.game_system_events%ROWTYPE;v_plan JSONB;v_row private.system_event_reward_plans%ROWTYPE;v_before JSONB;v_item UUID;v_source UUID;v_amount NUMERIC;v_quantity INTEGER;
BEGIN
 IF private.system_lobby_user_id() IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
 IF private.system_lobby_user_id() IS NULL OR NOT private.has_system_role(p_system,ARRAY['owner']) THEN RETURN jsonb_build_object('status','forbidden');END IF;
 SELECT * INTO event FROM public.game_system_events e WHERE e.id=p_event AND e.game_system_id=p_system FOR UPDATE;IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found');END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 IF p_action='save' THEN
  IF event.status<>'scheduled' OR event.revision::text IS DISTINCT FROM p_payload->>'expected_revision' THEN RETURN jsonb_build_object('status','conflict');END IF;
  IF NOT p_payload ?& ARRAY['expected_revision','item_id','quantity','currency_amount','xp_source_id'] OR p_payload-ARRAY['expected_revision','item_id','quantity','currency_amount','xp_source_id']<>'{}'::jsonb OR jsonb_typeof(p_payload->'expected_revision')<>'number' OR jsonb_typeof(p_payload->'quantity') IS DISTINCT FROM 'number' OR (p_payload->>'quantity')::numeric<>trunc((p_payload->>'quantity')::numeric) OR (p_payload->>'quantity')::numeric NOT BETWEEN 0 AND 1000000 OR jsonb_typeof(p_payload->'currency_amount') IS DISTINCT FROM 'number' OR (p_payload->>'currency_amount')::numeric NOT BETWEEN 0 AND 9999999999.99 OR round((p_payload->>'currency_amount')::numeric,2)<>(p_payload->>'currency_amount')::numeric THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  v_item:=(p_payload->>'item_id')::uuid;v_source:=(p_payload->>'xp_source_id')::uuid;v_quantity:=(p_payload->>'quantity')::integer;v_amount:=(p_payload->>'currency_amount')::numeric;
  IF (v_item IS NULL AND v_quantity<>0) OR(v_item IS NOT NULL AND(v_quantity=0 OR NOT EXISTS(SELECT 1 FROM public.items i WHERE i.id=v_item AND i.game_system_id=p_system AND NOT i.is_archived))) OR(v_source IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.game_system_xp_sources x WHERE x.id=v_source AND x.game_system_id=p_system AND x.is_enabled)) THEN RETURN jsonb_build_object('status','invalid_input');END IF;
  SELECT plan INTO v_before FROM private.system_event_reward_plans WHERE event_id=p_event;
  v_plan:=p_payload-'expected_revision';
  INSERT INTO private.system_event_reward_plans(event_id,game_system_id,plan) VALUES(p_event,p_system,v_plan) ON CONFLICT(event_id) DO UPDATE SET plan=excluded.plan;
  UPDATE public.game_system_events SET updated_at=clock_timestamp() WHERE id=p_event RETURNING * INTO event;
  INSERT INTO private.system_event_history(game_system_id,event_id,actor_user_id,action,before_snapshot,after_snapshot) VALUES(p_system,p_event,private.system_lobby_user_id(),'reward_plan',jsonb_build_object('plan',v_before),jsonb_build_object('plan',v_plan));
 ELSIF p_action<>'get' OR p_payload<>'{}'::jsonb THEN RETURN jsonb_build_object('status','invalid_input');END IF;
 SELECT * INTO v_row FROM private.system_event_reward_plans WHERE event_id=p_event;
 RETURN jsonb_build_object('status','ok','data',jsonb_build_object('event_revision',event.revision,'editable',event.status='scheduled','plan',COALESCE(v_row.plan,'{"item_id":null,"quantity":0,"currency_amount":0,"xp_source_id":null}'::jsonb),'snapshot',v_row.snapshot,'grants',(SELECT count(*) FROM private.system_event_reward_grants WHERE event_id=p_event)));
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN jsonb_build_object('status','invalid_input');END $$;
CREATE FUNCTION private.freeze_event_rewards(event public.game_system_events) RETURNS VOID LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v_plan JSONB;v_snapshot JSONB;v_item public.items%ROWTYPE;v_source public.game_system_xp_sources%ROWTYPE;v_currency TEXT;
BEGIN
 SELECT plan INTO v_plan FROM private.system_event_reward_plans WHERE event_id=event.id FOR UPDATE;IF NOT FOUND THEN RETURN;END IF;
 IF v_plan->>'item_id' IS NOT NULL THEN SELECT * INTO v_item FROM public.items WHERE id=(v_plan->>'item_id')::uuid AND game_system_id=event.game_system_id AND NOT is_archived FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Reward item unavailable' USING ERRCODE='P0002';END IF;END IF;
 IF v_plan->>'xp_source_id' IS NOT NULL THEN SELECT * INTO v_source FROM public.game_system_xp_sources WHERE id=(v_plan->>'xp_source_id')::uuid AND game_system_id=event.game_system_id AND is_enabled FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Reward XP source unavailable' USING ERRCODE='P0002';END IF;END IF;
 SELECT currency_name INTO v_currency FROM public.game_systems WHERE id=event.game_system_id;
 v_snapshot:=v_plan||jsonb_build_object('item_name',v_item.name,'currency_name',v_currency,'xp_name',v_source.name,'xp_type',v_source.source_type,'xp_amount',COALESCE(v_source.award_amount,0));
 UPDATE private.system_event_reward_plans SET snapshot=v_snapshot,frozen_at=clock_timestamp() WHERE event_id=event.id;
END $$;
CREATE FUNCTION private.grant_event_rewards(event public.game_system_events) RETURNS VOID LANGUAGE plpgsql SET search_path='' AS $$
DECLARE snapshot JSONB;registration private.system_event_registrations%ROWTYPE;character public.characters%ROWTYPE;grant_id UUID;balance NUMERIC;v_item UUID;v_source UUID;v_quantity INTEGER;v_money NUMERIC;v_xp INTEGER;
BEGIN
 IF EXISTS(SELECT 1 FROM private.system_event_registrations r WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='unvalidated') THEN RAISE EXCEPTION 'Validate attendance first' USING ERRCODE='P0002';END IF;
 SELECT p.snapshot INTO snapshot FROM private.system_event_reward_plans p WHERE p.event_id=event.id;
 IF snapshot IS NULL THEN RETURN;END IF;
 v_item:=(snapshot->>'item_id')::uuid;v_source:=(snapshot->>'xp_source_id')::uuid;v_quantity:=(snapshot->>'quantity')::integer;v_money:=(snapshot->>'currency_amount')::numeric;v_xp:=(snapshot->>'xp_amount')::integer;
 IF v_item IS NULL AND v_money=0 AND v_source IS NULL THEN RETURN;END IF;
 IF v_source IS NOT NULL THEN PERFORM 1 FROM public.game_system_xp_sources s WHERE s.id=v_source AND s.game_system_id=event.game_system_id AND s.is_enabled FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Reward source disabled' USING ERRCODE='P0002';END IF;END IF;
 IF v_item IS NOT NULL THEN PERFORM 1 FROM public.items i WHERE i.id=v_item AND i.game_system_id=event.game_system_id AND NOT i.is_archived FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Reward item unavailable' USING ERRCODE='P0002';END IF;END IF;
 -- Stable wallet order across participants; all effects share the caller's transaction.
 PERFORM w.character_id FROM public.character_wallets w JOIN private.system_event_registrations r ON r.character_id=w.character_id WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='present' ORDER BY w.character_id FOR UPDATE OF w;
 FOR registration IN SELECT * FROM private.system_event_registrations r WHERE r.event_id=event.id AND r.status='registered' AND r.attendance='present' ORDER BY r.character_id LOOP
  SELECT * INTO character FROM public.characters c WHERE c.id=registration.character_id AND c.user_id=registration.user_id AND c.game_system_id=event.game_system_id AND c.status='active' FOR SHARE;
  IF NOT FOUND OR NOT private.system_participation_allowed(event.game_system_id,registration.user_id) OR NOT EXISTS(SELECT 1 FROM public.game_system_memberships m JOIN public.users u ON u.id=m.user_id WHERE m.game_system_id=event.game_system_id AND m.user_id=registration.user_id AND m.status='active' AND u.is_active) THEN RAISE EXCEPTION 'Participant unavailable' USING ERRCODE='P0002';END IF;
  PERFORM 1 FROM public.users u WHERE u.id=registration.user_id AND u.is_active FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE='P0002';END IF;
  INSERT INTO private.system_event_reward_grants(event_id,character_id,game_system_id,snapshot) VALUES(event.id,character.id,event.game_system_id,snapshot) ON CONFLICT(event_id,character_id) DO NOTHING RETURNING id INTO grant_id;
  IF NOT FOUND THEN CONTINUE;END IF;
  IF v_money>0 THEN
   UPDATE public.character_wallets w SET balance=w.balance+v_money WHERE w.character_id=character.id AND w.balance+v_money<=99999999999999.99 RETURNING w.balance INTO balance;
   IF NOT FOUND THEN RAISE EXCEPTION 'Wallet limit' USING ERRCODE='P0002';END IF;
   INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,currency_name_snapshot,item_id_snapshot,item_name_snapshot) VALUES(character.id,event.game_system_id,v_money,balance,'event_reward',grant_id,snapshot->>'currency_name',v_item,snapshot->>'item_name');
  END IF;
  IF v_item IS NOT NULL THEN
   IF COALESCE((SELECT i.quantity FROM public.character_inventory i WHERE i.character_id=character.id AND i.item_id=v_item AND i.metadata='{}'::jsonb),0)::bigint+v_quantity>2147483647 THEN RAISE EXCEPTION 'Inventory limit' USING ERRCODE='P0002';END IF;
   INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES(character.id,v_item,v_quantity) ON CONFLICT(character_id,item_id,metadata) DO UPDATE SET quantity=public.character_inventory.quantity+EXCLUDED.quantity;
  END IF;
  IF v_source IS NOT NULL THEN
   IF (SELECT COALESCE(sum(l.amount),0)+v_xp FROM public.character_xp_ledger l WHERE l.character_id=character.id)>9007199254740990 THEN RAISE EXCEPTION 'XP limit' USING ERRCODE='P0002';END IF;
   INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,source_name_snapshot,event_key,amount) VALUES(event.game_system_id,character.id,v_source,snapshot->>'xp_type',snapshot->>'xp_name','event:'||event.id||':character:'||character.id,v_xp);
  END IF;
 END LOOP;
END $$;
CREATE FUNCTION private.event_rewards_transition() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status='in_progress' THEN PERFORM private.freeze_event_rewards(NEW);
 ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status='finished' THEN PERFORM private.grant_event_rewards(NEW);END IF;RETURN NEW;
END $$;
CREATE TRIGGER system_event_rewards AFTER UPDATE OF status ON public.game_system_events FOR EACH ROW EXECUTE FUNCTION private.event_rewards_transition();
CREATE FUNCTION private.notify_event_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE event public.game_system_events%ROWTYPE;target UUID;v_revision BIGINT;v_key TEXT;
BEGIN
 IF NEW.action NOT IN ('create','update','start','cancel','finish','register','cancel_registration','attendance') THEN RETURN NEW;END IF;
 SELECT * INTO event FROM public.game_system_events WHERE id=NEW.event_id;IF NOT FOUND THEN RETURN NEW;END IF;
 IF NEW.action='update' AND NEW.before_snapshot->>'starts_at' IS NOT DISTINCT FROM NEW.after_snapshot->>'starts_at' AND NEW.before_snapshot->>'ends_at' IS NOT DISTINCT FROM NEW.after_snapshot->>'ends_at' THEN RETURN NEW;END IF;
 IF NEW.action IN ('register','cancel_registration','attendance') THEN target:=(NEW.after_snapshot#>>'{registration,user_id}')::uuid;v_revision:=(NEW.after_snapshot#>>'{registration,revision}')::bigint;ELSE v_revision:=event.revision;END IF;
 v_key:='event:'||NEW.event_id||':'||NEW.action||':'||v_revision;
 INSERT INTO public.notifications(recipient_user_id,game_system_id,type,payload,deduplication_key)
 SELECT m.user_id,NEW.game_system_id,'system_event',jsonb_build_object('event_id',event.id,'title',event.title,'action',NEW.action,'revision',v_revision,'starts_at',event.starts_at),v_key FROM public.game_system_memberships m JOIN public.users u ON u.id=m.user_id WHERE m.game_system_id=NEW.game_system_id AND m.status='active' AND u.is_active AND(target IS NULL OR m.user_id=target)
 ON CONFLICT(recipient_user_id,deduplication_key) WHERE deduplication_key IS NOT NULL DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER system_event_history_notifications AFTER INSERT ON private.system_event_history FOR EACH ROW EXECUTE FUNCTION private.notify_event_history();
DO $$ DECLARE source TEXT;BEGIN source:=pg_get_functiondef('public.manage_system_event(text,uuid,uuid,jsonb)'::regprocedure);source:=replace(source,'EXCEPTION WHEN invalid_text_representation','EXCEPTION WHEN SQLSTATE ''P0002'' THEN RETURN jsonb_build_object(''status'',''reward_blocked''); WHEN invalid_text_representation');EXECUTE source;END $$;
REVOKE ALL ON FUNCTION public.manage_event_rewards(TEXT,UUID,UUID,JSONB),private.freeze_event_rewards(public.game_system_events),private.grant_event_rewards(public.game_system_events),private.event_rewards_transition(),private.notify_event_history() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_event_rewards(TEXT,UUID,UUID,JSONB) TO authenticated;
COMMIT;
