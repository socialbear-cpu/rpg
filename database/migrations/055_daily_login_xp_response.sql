BEGIN;

-- The SQL/CTE wrapper read the ledger with the snapshot from before the claim.
-- Separate volatile statements observe the XP written by the existing claim trigger.
-- Keep the invoker, grants, trigger, quota and ownership checks unchanged.
CREATE OR REPLACE FUNCTION public.claim_daily_login_reward(p_game_system_id UUID, p_character_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_result JSONB;
    v_xp INTEGER;
BEGIN
    v_result := private._claim_daily_login_reward(p_game_system_id, p_character_id);
    IF v_result->>'status' <> 'claimed' THEN
        RETURN v_result;
    END IF;

    SELECT ledger.amount INTO v_xp
    FROM public.character_xp_ledger AS ledger
    WHERE ledger.character_id = p_character_id
      AND ledger.game_system_id = p_game_system_id
      AND ledger.source_type_snapshot = 'daily_login'
      AND ledger.event_key = v_result->>'claim_id';

    RETURN v_result || jsonb_build_object('xp_awarded', COALESCE(v_xp, 0));
END;
$function$;

COMMIT;
