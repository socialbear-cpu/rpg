BEGIN;
-- Legacy RPC signatures and version-1 templates still use this column.
-- A system always supports both chats and voice tables, regardless of legacy input.
ALTER TABLE public.game_systems ALTER COLUMN play_mode SET DEFAULT ARRAY['text','voice']::text[];

CREATE FUNCTION private.unify_game_channels() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.play_mode:=ARRAY['text','voice']::text[];
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.unify_game_channels() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER unify_game_channels BEFORE INSERT OR UPDATE OF play_mode ON public.game_systems
FOR EACH ROW EXECUTE FUNCTION private.unify_game_channels();

UPDATE public.game_systems SET play_mode=DEFAULT
WHERE play_mode IS DISTINCT FROM ARRAY['text','voice']::text[];
COMMIT;
