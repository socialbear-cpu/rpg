BEGIN;

-- A successful deletion removes the membership used by the normal Storage policies.
CREATE TABLE private.deleted_system_covers (
    path text PRIMARY KEY,
    actor uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
CREATE INDEX deleted_system_covers_expiry ON private.deleted_system_covers (expires_at);
ALTER TABLE private.deleted_system_covers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.deleted_system_covers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON private.deleted_system_covers TO authenticated;
CREATE POLICY own_pending_cover_cleanup ON private.deleted_system_covers
    FOR SELECT TO authenticated
    USING (actor = (SELECT private.active_user_id()) AND expires_at > statement_timestamp());

-- Runs as the existing lifecycle RPC. A rollback also discards the cleanup permission.
CREATE FUNCTION private.remember_deleted_system_cover() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    actor_id uuid := auth.uid();
BEGIN
    DELETE FROM private.deleted_system_covers WHERE expires_at <= statement_timestamp();
    IF actor_id IS NOT NULL AND OLD.cover_image_path IS NOT NULL
       AND split_part(OLD.cover_image_path, '/', 1) = OLD.id::text THEN
        INSERT INTO private.deleted_system_covers (path, actor, expires_at)
        VALUES (OLD.cover_image_path, actor_id, clock_timestamp() + interval '15 minutes')
        ON CONFLICT (path) DO UPDATE SET actor = EXCLUDED.actor, expires_at = EXCLUDED.expires_at;
    END IF;
    RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION private.remember_deleted_system_cover() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER remember_deleted_system_cover AFTER DELETE ON public.game_systems
    FOR EACH ROW EXECUTE FUNCTION private.remember_deleted_system_cover();

-- Storage requires both SELECT and DELETE. No permission to upload or overwrite.
CREATE POLICY deleted_system_cover_read ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'game-system-covers' AND name IN (SELECT path FROM private.deleted_system_covers));
CREATE POLICY deleted_system_cover_remove ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'game-system-covers' AND name IN (SELECT path FROM private.deleted_system_covers));

COMMIT;
