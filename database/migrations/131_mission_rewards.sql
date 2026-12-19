BEGIN;

ALTER TABLE private.missions
    ADD COLUMN completion_mode TEXT NOT NULL DEFAULT 'approval' CHECK (completion_mode IN ('approval','automatic')),
    ADD COLUMN reward_plan JSONB,
    ADD COLUMN reward_item_id UUID GENERATED ALWAYS AS ((reward_plan->>'item_id')::UUID) STORED,
    ADD CONSTRAINT mission_reward_item_scope FOREIGN KEY (reward_item_id,game_system_id) REFERENCES public.items(id,game_system_id);
ALTER TABLE private.mission_runs
    ADD COLUMN completion_mode TEXT NOT NULL DEFAULT 'approval' CHECK (completion_mode IN ('approval','automatic')),
    ADD COLUMN reward_snapshot JSONB,
    ADD COLUMN reward_blocked BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN reward_item_id UUID GENERATED ALWAYS AS ((reward_snapshot->>'item_id')::UUID) STORED,
    ADD CONSTRAINT mission_run_reward_item_scope FOREIGN KEY (reward_item_id,game_system_id) REFERENCES public.items(id,game_system_id);

CREATE TABLE private.mission_reward_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID NOT NULL,
    game_system_id UUID NOT NULL,
    character_id UUID NOT NULL,
    character_name TEXT NOT NULL,
    snapshot JSONB NOT NULL,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (run_id,character_id),
    FOREIGN KEY (run_id,game_system_id) REFERENCES private.mission_runs(id,game_system_id) ON DELETE CASCADE,
    FOREIGN KEY (character_id,game_system_id) REFERENCES public.characters(id,game_system_id) ON DELETE CASCADE
);
ALTER TABLE private.mission_reward_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.mission_reward_grants FROM PUBLIC, anon, authenticated;

-- Callers lock their eligible characters and wallets before applying the frozen plan.
CREATE FUNCTION private.apply_frozen_campaign_reward(p_system UUID, p_character UUID, p_snapshot JSONB,
    p_grant UUID, p_origin TEXT, p_xp_event TEXT) RETURNS VOID
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    item_id_value UUID := (p_snapshot->>'item_id')::UUID;
    source_id_value UUID := (p_snapshot->>'xp_source_id')::UUID;
    quantity_value INTEGER := (p_snapshot->>'quantity')::INTEGER;
    money_value NUMERIC := (p_snapshot->>'currency_amount')::NUMERIC;
    xp_value INTEGER := (p_snapshot->>'xp_amount')::INTEGER;
    new_balance NUMERIC;
BEGIN
    IF money_value > 0 THEN
        UPDATE public.character_wallets w SET balance=w.balance+money_value
        WHERE w.character_id=p_character AND w.game_system_id=p_system AND w.balance+money_value<=99999999999999.99
        RETURNING w.balance INTO new_balance;
        IF NOT FOUND THEN RAISE EXCEPTION 'Wallet limit or unavailable wallet' USING ERRCODE='P0002'; END IF;
        INSERT INTO public.character_currency_ledger(character_id,game_system_id,amount,balance_after,source_type,source_id,
            currency_name_snapshot,item_id_snapshot,item_name_snapshot)
        VALUES (p_character,p_system,money_value,new_balance,p_origin,p_grant,
            p_snapshot->>'currency_name',item_id_value,p_snapshot->>'item_name');
    END IF;
    IF item_id_value IS NOT NULL THEN
        IF COALESCE((SELECT quantity FROM public.character_inventory
            WHERE character_id=p_character AND item_id=item_id_value AND metadata='{}'::JSONB),0)::BIGINT
            + quantity_value > 2147483647
            THEN RAISE EXCEPTION 'Inventory limit' USING ERRCODE='P0002'; END IF;
        INSERT INTO public.character_inventory(character_id,item_id,quantity) VALUES(p_character,item_id_value,quantity_value)
        ON CONFLICT(character_id,item_id,metadata) DO UPDATE SET quantity=public.character_inventory.quantity+EXCLUDED.quantity;
    END IF;
    IF source_id_value IS NOT NULL THEN
        IF (SELECT COALESCE(sum(l.amount),0)+xp_value FROM public.character_xp_ledger l WHERE l.character_id=p_character)
            > 9007199254740990 THEN RAISE EXCEPTION 'XP limit' USING ERRCODE='P0002'; END IF;
        INSERT INTO public.character_xp_ledger(game_system_id,character_id,source_id,source_type_snapshot,
            source_name_snapshot,event_key,amount)
        VALUES (p_system,p_character,source_id_value,p_snapshot->>'xp_type',p_snapshot->>'xp_name',p_xp_event,xp_value);
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.apply_frozen_campaign_reward(UUID,UUID,JSONB,UUID,TEXT,TEXT) FROM PUBLIC, anon, authenticated;

-- Preserve event eligibility and bookkeeping. Share only the financial mutations.
DO $$
DECLARE
    definition TEXT := pg_get_functiondef('private.grant_event_rewards(public.game_system_events)'::regprocedure);
    first_asset INTEGER := strpos(definition,'  IF v_money>0 THEN');
    end_loop INTEGER := strpos(definition,' END LOOP;');
BEGIN
    IF first_asset = 0 OR end_loop <= first_asset THEN RAISE EXCEPTION 'Unable to bind event reward engine'; END IF;
    definition := overlay(definition placing
        E'  PERFORM private.apply_frozen_campaign_reward(event.game_system_id,character.id,snapshot,grant_id,\'event_reward\',\'event:\'||event.id||\':character:\'||character.id);\n'
        FROM first_asset FOR end_loop-first_asset);
    EXECUTE replace(definition,'grant_id UUID;balance NUMERIC;','grant_id UUID;');
END;
$$;

CREATE FUNCTION private.mission_reward_modules(p_system UUID, p_plan JSONB) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT (COALESCE((p_plan->>'currency_amount')::NUMERIC,0)=0 OR private.system_module_enabled(p_system,'economy'))
       AND (p_plan->>'item_id' IS NULL OR private.system_module_enabled(p_system,'inventory'))
       AND (p_plan->>'xp_source_id' IS NULL OR private.system_module_enabled(p_system,'experience'));
$$;

CREATE FUNCTION public.configure_mission_rewards(p_system UUID, p_mission UUID, p_input JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    actor UUID := private.system_lobby_user_id();
    entry private.missions;
    revision_expected INTEGER;
    revision_value INTEGER;
    plan JSONB;
    mode_value TEXT;
    item_value UUID;
    source_value UUID;
    ability_value TEXT;
    amount_value NUMERIC;
    quantity_value NUMERIC;
BEGIN
    IF NOT private.mission_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    PERFORM 1 FROM public.game_systems WHERE id=p_system AND owner_user_id=actor FOR NO KEY UPDATE;
    IF NOT FOUND OR NOT private.mission_member(p_system,actor) THEN RETURN '{"status":"forbidden"}'; END IF;
    IF jsonb_typeof(p_input) IS DISTINCT FROM 'object'
        OR NOT p_input ?& ARRAY['completion_mode','expected_revision','plan']
        OR p_input-ARRAY['completion_mode','expected_revision','plan'] <> '{}'::JSONB
        OR jsonb_typeof(p_input->'expected_revision') IS DISTINCT FROM 'number'
        OR COALESCE(p_input->>'expected_revision','') !~ '^[1-9][0-9]{0,8}$'
        OR COALESCE(p_input->>'completion_mode','') NOT IN ('approval','automatic')
        OR jsonb_typeof(p_input->'plan') IS DISTINCT FROM 'object'
        THEN RETURN '{"status":"invalid_input"}'; END IF;

    plan := p_input->'plan';
    mode_value := p_input->>'completion_mode';
    revision_expected := (p_input->>'expected_revision')::INTEGER;
    IF NOT plan ?& ARRAY['item_id','quantity','currency_amount','xp_source_id','ability_key']
        OR plan-ARRAY['item_id','quantity','currency_amount','xp_source_id','ability_key'] <> '{}'::JSONB
        OR jsonb_typeof(plan->'quantity') IS DISTINCT FROM 'number'
        OR jsonb_typeof(plan->'currency_amount') IS DISTINCT FROM 'number'
        OR EXISTS (SELECT FROM jsonb_each(plan) e WHERE e.key IN ('xp_source_id','item_id','ability_key')
            AND jsonb_typeof(e.value) NOT IN ('null','string')) THEN RETURN '{"status":"invalid_input"}'; END IF;
    item_value := (plan->>'item_id')::UUID;
    source_value := (plan->>'xp_source_id')::UUID;
    ability_value := plan->>'ability_key';
    amount_value := (plan->>'currency_amount')::NUMERIC;
    quantity_value := (plan->>'quantity')::NUMERIC;
    IF amount_value NOT BETWEEN 0 AND 9999999999.99 OR trunc(amount_value,2) <> amount_value
        OR quantity_value NOT BETWEEN 0 AND 1000000 OR trunc(quantity_value) <> quantity_value
        OR (item_value IS NULL) <> (quantity_value=0) OR ability_value IS NOT NULL AND ability_value !~ '^[a-z][a-z0-9_]{0,39}$'
        THEN RETURN '{"status":"invalid_input"}'; END IF;
    IF NOT private.mission_reward_modules(p_system,plan) THEN RETURN '{"status":"reward_blocked"}'; END IF;
    SELECT * INTO entry FROM private.missions WHERE id=p_mission AND game_system_id=p_system FOR UPDATE;
    IF NOT FOUND THEN RETURN '{"status":"not_found"}'; END IF;
    IF entry.revision<>revision_expected THEN RETURN '{"status":"conflict"}'; END IF;
    IF (item_value IS NOT NULL AND NOT EXISTS (
            SELECT FROM public.items WHERE id=item_value AND game_system_id=p_system AND NOT is_archived
        )) OR (source_value IS NOT NULL AND NOT EXISTS (
            SELECT FROM public.game_system_xp_sources WHERE id=source_value AND game_system_id=p_system AND is_enabled
        )) OR (ability_value IS NOT NULL AND NOT EXISTS (
            SELECT FROM private.sheet_publications p CROSS JOIN LATERAL jsonb_array_elements(p.definition->'abilities') a
            WHERE p.game_system_id=p_system AND a->>'key'=ability_value
        )) THEN RETURN '{"status":"not_found"}'; END IF;

    UPDATE private.missions SET completion_mode=mode_value,reward_plan=plan,revision=revision+1
    WHERE id=p_mission RETURNING revision INTO revision_value;
    PERFORM private.write_system_audit(p_system,'save_mission_rewards','mission',p_mission,
        jsonb_build_object('revision',revision_expected),jsonb_build_object('revision',revision_value));
    RETURN jsonb_build_object('status','ok','id',p_mission,'revision',revision_value);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN '{"status":"invalid_input"}';
END;
$$;

CREATE FUNCTION private.freeze_mission_rewards() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    entry private.missions;
    item public.items;
    source public.game_system_xp_sources;
    currency_label TEXT;
    ability_label TEXT;
BEGIN
    SELECT * INTO entry FROM private.missions WHERE id=NEW.mission_id AND game_system_id=NEW.game_system_id;
    NEW.completion_mode := entry.completion_mode;
    IF entry.reward_plan IS NULL OR (entry.reward_plan->>'item_id' IS NULL AND entry.reward_plan->>'xp_source_id' IS NULL
        AND entry.reward_plan->>'ability_key' IS NULL AND (entry.reward_plan->>'currency_amount')::NUMERIC=0) THEN RETURN NEW; END IF;
    IF NOT private.mission_reward_modules(entry.game_system_id,entry.reward_plan)
        THEN RAISE EXCEPTION 'Reward module unavailable' USING ERRCODE='P0002'; END IF;
    IF entry.reward_item_id IS NOT NULL THEN
        SELECT * INTO item FROM public.items WHERE id=entry.reward_item_id AND game_system_id=entry.game_system_id AND NOT is_archived FOR SHARE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Reward item unavailable' USING ERRCODE='P0002'; END IF;
    END IF;
    IF entry.reward_plan->>'xp_source_id' IS NOT NULL THEN
        SELECT * INTO source FROM public.game_system_xp_sources
        WHERE id=(entry.reward_plan->>'xp_source_id')::UUID AND game_system_id=entry.game_system_id AND is_enabled FOR SHARE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Reward XP source unavailable' USING ERRCODE='P0002'; END IF;
    END IF;
    SELECT currency_name INTO currency_label FROM public.game_systems WHERE id=entry.game_system_id;
    SELECT a->>'label' INTO ability_label FROM private.sheet_publications p
    CROSS JOIN LATERAL jsonb_array_elements(p.definition->'abilities') a
    WHERE p.game_system_id=entry.game_system_id AND a->>'key'=entry.reward_plan->>'ability_key'
    ORDER BY p.revision DESC LIMIT 1;
    NEW.reward_snapshot := entry.reward_plan || jsonb_build_object('item_name',item.name,'currency_name',currency_label,
        'xp_name',source.name,'xp_type',source.source_type,'xp_amount',COALESCE(source.award_amount,0),'ability_name',ability_label);
    RETURN NEW;
END;
$$;
CREATE TRIGGER freeze_mission_rewards BEFORE INSERT ON private.mission_runs FOR EACH ROW EXECUTE FUNCTION private.freeze_mission_rewards();

CREATE FUNCTION private.check_mission_reward_participant() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    ability_value TEXT;
BEGIN
    SELECT reward_snapshot->>'ability_key' INTO ability_value FROM private.mission_runs WHERE id=NEW.run_id;
    IF ability_value IS NOT NULL AND NOT EXISTS (
        SELECT FROM public.characters c JOIN private.sheet_publications p ON p.id=c.sheet_publication_id
        CROSS JOIN LATERAL jsonb_array_elements(p.definition->'abilities') a
        WHERE c.id=NEW.character_id AND c.game_system_id=NEW.game_system_id AND a->>'key'=ability_value
    ) THEN RAISE EXCEPTION 'Reward ability unavailable for this participant' USING ERRCODE='P0002'; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER check_mission_reward_participant BEFORE INSERT ON private.mission_participants
FOR EACH ROW EXECUTE FUNCTION private.check_mission_reward_participant();

CREATE FUNCTION private.issue_mission_rewards(p_run private.mission_runs) RETURNS VOID
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    snapshot JSONB := p_run.reward_snapshot;
    character RECORD;
    grant_id UUID;
    ability_value TEXT := snapshot->>'ability_key';
BEGIN
    IF snapshot IS NULL THEN RETURN; END IF;
    -- Upgrading a source action's system/character locks must not deadlock with another contributor.
    PERFORM 1 FROM public.game_systems WHERE id=p_run.game_system_id FOR UPDATE NOWAIT;
    IF NOT private.mission_reward_modules(p_run.game_system_id,snapshot)
        THEN RAISE EXCEPTION 'Reward module unavailable' USING ERRCODE='P0002'; END IF;
    IF snapshot->>'item_id' IS NOT NULL THEN
        PERFORM 1 FROM public.items WHERE id=(snapshot->>'item_id')::UUID
            AND game_system_id=p_run.game_system_id AND NOT is_archived FOR SHARE NOWAIT;
        IF NOT FOUND THEN RAISE EXCEPTION 'Reward item unavailable' USING ERRCODE='P0002'; END IF;
    END IF;
    IF snapshot->>'xp_source_id' IS NOT NULL THEN
        PERFORM 1 FROM public.game_system_xp_sources WHERE id=(snapshot->>'xp_source_id')::UUID
            AND game_system_id=p_run.game_system_id AND is_enabled FOR SHARE NOWAIT;
        IF NOT FOUND THEN RAISE EXCEPTION 'Reward XP source unavailable' USING ERRCODE='P0002'; END IF;
    END IF;
    PERFORM c.id FROM private.mission_participants p JOIN public.characters c ON c.id=p.character_id
    WHERE p.run_id=p_run.id ORDER BY c.id FOR NO KEY UPDATE OF c NOWAIT;
    IF NOT FOUND THEN RAISE EXCEPTION 'Mission participants unavailable' USING ERRCODE='P0002'; END IF;
    IF (snapshot->>'currency_amount')::NUMERIC>0 THEN
        PERFORM w.character_id FROM private.mission_participants p JOIN public.character_wallets w ON w.character_id=p.character_id
        WHERE p.run_id=p_run.id ORDER BY w.character_id FOR UPDATE OF w NOWAIT;
    END IF;
    FOR character IN
        SELECT c.id,c.user_id,c.status,c.character_name
        FROM private.mission_participants p JOIN public.characters c ON c.id=p.character_id
        WHERE p.run_id=p_run.id ORDER BY c.id
    LOOP
        IF character.status<>'active' OR NOT private.mission_member(p_run.game_system_id,character.user_id)
            THEN RAISE EXCEPTION 'Mission participant unavailable' USING ERRCODE='P0002'; END IF;
        PERFORM 1 FROM public.users WHERE id=character.user_id AND is_active FOR SHARE NOWAIT;
        IF NOT FOUND THEN RAISE EXCEPTION 'Mission participant account unavailable' USING ERRCODE='P0002'; END IF;
        INSERT INTO private.mission_reward_grants(run_id,game_system_id,character_id,character_name,snapshot)
        VALUES (p_run.id,p_run.game_system_id,character.id,character.character_name,snapshot)
        ON CONFLICT (run_id,character_id) DO NOTHING RETURNING id INTO grant_id;
        IF NOT FOUND THEN CONTINUE; END IF;
        PERFORM private.apply_frozen_campaign_reward(p_run.game_system_id,character.id,snapshot,grant_id,'mission_reward',
            'mission:'||p_run.id||':character:'||character.id);
        IF ability_value IS NOT NULL AND NOT private.set_character_ability_grant(
            p_run.game_system_id,character.id,ability_value,'reward','mission:'||p_run.id,true
        ) THEN RAISE EXCEPTION 'Reward ability unavailable' USING ERRCODE='P0002'; END IF;
    END LOOP;
END;
$$;

CREATE FUNCTION private.complete_mission_with_rewards() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    IF NEW.state IS NOT DISTINCT FROM OLD.state OR NEW.state NOT IN ('awaiting_review','completed') THEN RETURN NEW; END IF;
    IF NEW.state='awaiting_review' AND NEW.completion_mode<>'automatic' THEN RETURN NEW; END IF;
    BEGIN
        PERFORM private.issue_mission_rewards(NEW);
        NEW.state := 'completed';
        NEW.resolved_at := COALESCE(NEW.resolved_at,clock_timestamp());
        NEW.reward_blocked := false;
    EXCEPTION WHEN no_data_found OR numeric_value_out_of_range OR lock_not_available OR check_violation OR invalid_parameter_value THEN
        IF NEW.state='completed' THEN RAISE; END IF;
        -- Keep legitimate upstream progress. This subtransaction rolled back every grant.
        NEW.reward_blocked := true;
    END;
    RETURN NEW;
END;
$$;
CREATE TRIGGER complete_mission_with_rewards BEFORE UPDATE OF state ON private.mission_runs
FOR EACH ROW EXECUTE FUNCTION private.complete_mission_with_rewards();

DO $patch$
DECLARE
    transition TEXT := pg_get_functiondef('public.transition_system_mission(uuid,text,uuid,uuid,uuid,integer)'::regprocedure);
    reader TEXT := pg_get_functiondef('public.read_system_missions(uuid,uuid)'::regprocedure);
    lock_anchor TEXT := '    SELECT owner_user_id = actor INTO owner_access FROM public.game_systems WHERE id = p_system FOR SHARE;';
    state_anchor TEXT := '        IF attempt.revision <> p_revision THEN RETURN ''{"status":"conflict"}''; END IF;';
    return_anchor TEXT := E'\n    RETURN jsonb_build_object(''status'',''ok'',''run_id'',attempt.id,''revision'',attempt.revision,''state'',attempt.state);\nEND;';
    read_anchor TEXT := '''deadline'',r.deadline,''accepted_at'',r.accepted_at,''period'',r.period,';
BEGIN
    IF strpos(transition,lock_anchor)=0 OR strpos(transition,state_anchor)=0
        OR strpos(transition,return_anchor)=0 OR strpos(reader,read_anchor)=0 THEN
        RAISE EXCEPTION 'Unable to bind mission reward transitions';
    END IF;
    transition := replace(transition,lock_anchor,$insert$
    IF p_action='complete' THEN
        SELECT true INTO owner_access FROM public.game_systems WHERE id=p_system AND owner_user_id=actor FOR UPDATE;
        IF NOT FOUND THEN RETURN '{"status":"forbidden"}'; END IF;
    ELSE
        SELECT owner_user_id = actor INTO owner_access FROM public.game_systems WHERE id = p_system FOR SHARE;
    END IF;
$insert$);
    transition := replace(transition,state_anchor,$insert$
        IF p_action='complete' AND attempt.state='completed' AND p_revision IN (attempt.revision,attempt.revision-1) THEN
            RETURN jsonb_build_object('status','ok','run_id',attempt.id,'revision',attempt.revision,'state',attempt.state);
        END IF;
$insert$ || state_anchor);
    transition := replace(transition,return_anchor,replace(return_anchor,E'\nEND;','') || $insert$
EXCEPTION WHEN no_data_found OR numeric_value_out_of_range OR lock_not_available OR check_violation OR invalid_parameter_value THEN
    RETURN '{"status":"reward_blocked"}';
END;
$insert$);
    EXECUTE transition;
    reader := replace(reader,'(to_jsonb(m) - ''game_system_id'')','(to_jsonb(m) - ARRAY[''game_system_id'',''reward_item_id''])');
    reader := replace(reader,'''rule_events'',COALESCE', $options$
            'reward_abilities',COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.key) FROM (
                SELECT DISTINCT ON (a->>'key') a->>'key' AS key, a->>'label' AS label
                FROM private.sheet_publications p CROSS JOIN LATERAL jsonb_array_elements(p.definition->'abilities') a
                WHERE p.game_system_id=p_system ORDER BY a->>'key',p.revision DESC
            ) d),'[]'),
            'rule_events',COALESCE$options$);
    EXECUTE replace(reader,read_anchor,read_anchor || $insert$
        'completion_mode',r.completion_mode,'reward_snapshot',r.reward_snapshot,'reward_blocked',r.reward_blocked,
        'reward_grants',COALESCE((
            SELECT jsonb_agg(to_jsonb(g)-ARRAY['game_system_id','run_id']
                ORDER BY g.granted_at,g.id)
            FROM private.mission_reward_grants g WHERE g.run_id=r.id AND (managing OR g.character_id=p_character)
        ),'[]'::JSONB),
$insert$);
END;
$patch$;

DO $$
DECLARE
    definition TEXT := pg_get_functiondef('private.system_modules_preview(uuid,jsonb)'::regprocedure);
    anchor TEXT := ' RETURN jsonb_build_object(''blocked'',jsonb_array_length(reasons)>0';
BEGIN
    IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'Unable to bind mission reward module dependencies'; END IF;
    EXECUTE replace(definition,anchor,$insert$
 SELECT count(*) FILTER (WHERE plan->>'item_id' IS NOT NULL),
        count(*) FILTER (WHERE COALESCE((plan->>'currency_amount')::numeric,0)>0),
        count(*) FILTER (WHERE plan->>'xp_source_id' IS NOT NULL)
 INTO item_count,money_count,xp_count
 FROM (
     SELECT m.reward_plan plan FROM private.missions m WHERE m.game_system_id=p_system AND m.active
         AND (m.deadline IS NULL OR m.deadline>statement_timestamp())
     UNION ALL
     SELECT r.reward_snapshot FROM private.mission_runs r WHERE r.game_system_id=p_system
         AND private.mission_state(r,statement_timestamp()) IN ('accepted','in_progress','awaiting_review')
 ) rewards;
 IF item_count>0 AND NOT(flags->>'inventory')::boolean THEN reasons:=reasons||jsonb_build_array('As recompensas de missões exigem Inventário.'); END IF;
 IF money_count>0 AND NOT(flags->>'economy')::boolean THEN reasons:=reasons||jsonb_build_array('As recompensas de missões exigem Economia.'); END IF;
 IF xp_count>0 AND NOT(flags->>'experience')::boolean THEN reasons:=reasons||jsonb_build_array('As recompensas de missões exigem Experiência/Progressão.'); END IF;
$insert$ || anchor);
END;
$$;

REVOKE ALL ON FUNCTION private.mission_reward_modules(UUID,JSONB),private.freeze_mission_rewards(),
    private.check_mission_reward_participant(),private.issue_mission_rewards(private.mission_runs),
    private.complete_mission_with_rewards(),public.configure_mission_rewards(UUID,UUID,JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.configure_mission_rewards(UUID,UUID,JSONB) TO authenticated;

COMMIT;
