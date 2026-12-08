BEGIN;
ALTER TABLE public.daily_login_rewards ALTER COLUMN item_id DROP NOT NULL;
ALTER TABLE public.daily_login_rewards DROP CONSTRAINT daily_login_rewards_quantity_check;
ALTER TABLE public.daily_login_rewards ADD CONSTRAINT daily_login_rewards_contents_check CHECK(
 (item_id IS NOT NULL AND quantity BETWEEN 1 AND 1000000) OR (item_id IS NULL AND quantity=0 AND currency_amount>0));
ALTER TABLE public.daily_login_claims ALTER COLUMN item_id DROP NOT NULL,ALTER COLUMN item_name_snapshot DROP NOT NULL;
ALTER TABLE public.daily_login_claims DROP CONSTRAINT daily_login_claims_quantity_check;
ALTER TABLE public.daily_login_claims ADD CONSTRAINT daily_login_claims_contents_check CHECK(
 (item_id IS NOT NULL AND quantity BETWEEN 1 AND 1000000) OR (item_id IS NULL AND quantity=0 AND currency_awarded>0));

CREATE OR REPLACE FUNCTION private._set_daily_login_reward_schedule(p_game_system_id UUID,p_rewards JSONB,p_is_active BOOLEAN) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE reward JSONB; weekdays INTEGER[]:='{}'; day INTEGER; item UUID; quantity INTEGER; amount NUMERIC;
BEGIN
 IF private.system_lobby_user_id() IS NULL THEN RETURN jsonb_build_object('status','unauthorized'); END IF;
 IF NOT private.has_system_role(p_game_system_id,ARRAY['owner']) THEN RETURN jsonb_build_object('status','not_owner'); END IF;
 IF p_is_active IS NULL OR jsonb_typeof(p_rewards) IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('status','invalid_calendar'); END IF;
 IF jsonb_array_length(p_rewards)>7 OR (p_is_active AND jsonb_array_length(p_rewards)<>7) THEN RETURN jsonb_build_object('status','invalid_calendar'); END IF;
 -- Same parent lock as claims; item/currency snapshots cannot straddle publication.
 PERFORM 1 FROM public.game_systems WHERE id=p_game_system_id FOR UPDATE;
 FOR reward IN SELECT value FROM jsonb_array_elements(p_rewards) LOOP
  IF jsonb_typeof(reward) IS DISTINCT FROM 'object' OR NOT reward ?& ARRAY['weekday','item_id','quantity']
   OR reward-ARRAY['weekday','item_id','quantity','currency_amount']<>'{}'::jsonb
   OR jsonb_typeof(reward->'weekday') IS DISTINCT FROM 'number' OR reward->>'weekday' !~ '^[1-7]$'
   OR jsonb_typeof(reward->'quantity') IS DISTINCT FROM 'number' OR reward->>'quantity' !~ '^[0-9]+$'
   OR (reward->>'quantity')::numeric>1000000
   OR jsonb_typeof(reward->'item_id') NOT IN ('string','null')
   OR (reward ? 'currency_amount' AND jsonb_typeof(reward->'currency_amount') IS DISTINCT FROM 'number')
  THEN RETURN jsonb_build_object('status','invalid_calendar'); END IF;
  day:=(reward->>'weekday')::integer; item:=(reward->>'item_id')::uuid; quantity:=(reward->>'quantity')::integer;
  amount:=COALESCE((reward->>'currency_amount')::numeric,0);
  IF day=ANY(weekdays) OR amount<0 OR amount>9999999999.99 OR amount<>round(amount,2)
   OR (item IS NULL AND (quantity<>0 OR amount<=0)) OR (item IS NOT NULL AND (quantity<1 OR NOT EXISTS(SELECT 1 FROM public.items WHERE id=item AND game_system_id=p_game_system_id)))
  THEN RETURN jsonb_build_object('status','invalid_calendar'); END IF;
  weekdays:=array_append(weekdays,day);
 END LOOP;
 DELETE FROM public.daily_login_rewards WHERE game_system_id=p_game_system_id;
 INSERT INTO public.daily_login_rewards(game_system_id,weekday,item_id,quantity,currency_amount)
  SELECT p_game_system_id,r.weekday,r.item_id,r.quantity,COALESCE(r.currency_amount,0)
  FROM jsonb_to_recordset(p_rewards) r(weekday INTEGER,item_id UUID,quantity INTEGER,currency_amount NUMERIC);
 UPDATE public.game_systems SET daily_login_rewards_enabled=p_is_active,updated_at=now() WHERE id=p_game_system_id;
 RETURN jsonb_build_object('status','updated');
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR check_violation THEN RETURN jsonb_build_object('status','invalid_calendar');
END $$;

-- Preserve the latest claim's access/quota/sanction gates and per-character key.
DO $$ DECLARE source TEXT; BEGIN
 source:=pg_get_functiondef('private._claim_daily_login_reward(uuid,uuid)'::regprocedure);
 IF position('ON CONFLICT (character_id, game_system_id, local_claim_date)' IN source)=0 OR position('    INSERT INTO public.character_inventory' IN source)=0 THEN RAISE EXCEPTION 'Unexpected legacy claim body'; END IF;
 source:=replace(source,'WHERE system.id = p_game_system_id;','WHERE system.id = p_game_system_id FOR SHARE;');
 source:=replace(source,'JOIN public.items AS item ON item.id = reward.item_id','LEFT JOIN public.items AS item ON item.id = reward.item_id');
 source:=replace(source,'    INSERT INTO public.character_inventory','    IF v_item_id IS NOT NULL THEN INSERT INTO public.character_inventory');
 source:=replace(source,E'    RETURN jsonb_build_object(\n        ''status'', ''claimed''',E'    END IF;\n    RETURN jsonb_build_object(\n        ''status'', ''claimed''');
 EXECUTE source;
 source:=pg_get_functiondef('public.get_daily_login_reward_state(uuid)'::regprocedure);
 IF position('JOIN public.items AS item' IN source)=0 THEN RAISE EXCEPTION 'Unexpected legacy reward preview'; END IF;
 source:=replace(source,'JOIN public.items AS item','LEFT JOIN public.items AS item');
 EXECUTE source;
END $$;
COMMIT;
