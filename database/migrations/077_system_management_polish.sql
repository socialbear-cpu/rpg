BEGIN;
-- Fail closed when an earlier textual patch was only partially applied or has drifted.
-- All checks precede mutations, and BEGIN/COMMIT make the whole migration atomic.
DO $migration$
DECLARE source TEXT; needle TEXT; expected INTEGER; signature TEXT; actual INTEGER;
BEGIN
 FOR signature,needle,expected IN VALUES
 ('public.manage_community_participation(text,uuid,uuid,jsonb)', $needle$VALUES(p_system,'poll',poll.id,actor,p_action,poll.revision,v_data->'poll')$needle$,1),
 ('private.manage_store_administration(text,uuid,uuid,jsonb)', 'to_jsonb(paged)',1),
 ('public.manage_system_settings(text,uuid,uuid,jsonb)', $needle$ARRAY['page','page_size','status','user_id','search']$needle$,1),
 ('public.manage_system_settings(text,uuid,uuid,jsonb)', $needle$IF p_payload ? 'search' AND(jsonb_typeof(p_payload->'search')<>'string' OR length(btrim(p_payload->>'search')) NOT BETWEEN 1 AND 80) THEN RETURN jsonb_build_object('status','invalid_input');END IF;$needle$,1),
 ('public.manage_system_settings(text,uuid,uuid,jsonb)', $needle$i.game_system_id=p_system AND(v_target IS NULL OR i.invitee_user_id=v_target) AND(p_payload->>'search' IS NULL OR EXISTS(SELECT 1 FROM public.user_profiles profile WHERE profile.user_id=i.invitee_user_id AND position(lower(btrim(p_payload->>'search')) IN lower(COALESCE(profile.display_name,'')||' '||COALESCE(profile.username,'')))>0))$needle$,1),
 ('public.manage_system_settings(text,uuid,uuid,jsonb)', $needle$'total',(SELECT count(*) FROM filtered)$needle$,1),
 ('public.create_rpg_invitation(uuid,uuid,uuid)', $needle$SET status=CASE WHEN revoked_at IS NOT NULL THEN 'cancelled' ELSE 'expired' END WHERE game_system_id=p_game_system_id AND invitee_user_id=p_friend_user_id$needle$,1),
 ('private.capture_system_audit()', $needle$WHEN new_data->>'status'='expired' THEN 'expire_invite'$needle$,1)
 LOOP
  source:=pg_get_functiondef(signature::regprocedure);
  actual:=(length(source)-length(replace(source,needle,'')))/length(needle);
  IF actual<>expected THEN RAISE EXCEPTION 'Management polish precondition failed: % expected % occurrences, found %',signature,expected,actual; END IF;
 END LOOP;
 source:=pg_get_functiondef('public.manage_community_participation(text,uuid,uuid,jsonb)'::regprocedure);
 EXECUTE replace(source,$needle$VALUES(p_system,'poll',poll.id,actor,p_action,poll.revision,v_data->'poll')$needle$,$replacement$VALUES(p_system,'poll',poll.id,actor,p_action,poll.revision,(v_data->'poll')-ARRAY['own_choice','own_vote_revision'])$replacement$);
 -- Keep the deployed strict response shape unless the new backend explicitly opts in.
 source:=pg_get_functiondef('private.manage_store_administration(text,uuid,uuid,jsonb)'::regprocedure);
 EXECUTE replace(source,'to_jsonb(paged)',$replacement$(to_jsonb(paged)||CASE WHEN paged.type='stock_adjustment' AND p_payload->'include_stock_balances'='true'::jsonb THEN (SELECT jsonb_build_object('previous_stock',a.previous_stock,'next_stock',a.next_stock) FROM private.store_stock_adjustments a WHERE a.game_system_id=p_system AND a.id=paged.id) ELSE '{}'::jsonb END)$replacement$);
END $migration$;
COMMIT;
