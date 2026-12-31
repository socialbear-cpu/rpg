BEGIN;

CREATE TABLE private.system_moderator_permissions (
 game_system_id uuid PRIMARY KEY REFERENCES public.game_systems(id) ON DELETE CASCADE,
 permissions jsonb NOT NULL,
 revision integer NOT NULL CHECK (revision > 0)
);
ALTER TABLE private.system_moderator_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.system_moderator_permissions FROM PUBLIC, anon, authenticated;

-- Extend the existing RPC in place, preserving its current validation and audit hooks.
DO $migration$
DECLARE
 source text := replace(pg_get_functiondef('private.system_administration(text,uuid,uuid,jsonb)'::regprocedure), E'\r\n', E'\n');
 patch record;
BEGIN
 FOR patch IN SELECT * FROM (VALUES
 ($old$v_user UUID:=private.system_lobby_user_id();$old$,
  $new$v_permissions JSONB; v_revision INTEGER;
 v_user UUID:=private.system_lobby_user_id();$new$),
 ($old$ SELECT role INTO v_role FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=v_user AND status='active';$old$,
  $new$ IF p_action IN ('save_moderation','save_location','archive_location','restore_location','remove_participant','reorder_locations') THEN
  PERFORM 1 FROM public.game_systems WHERE id=p_system FOR UPDATE;
 END IF;
 SELECT role INTO v_role FROM public.game_system_memberships WHERE game_system_id=p_system AND user_id=v_user AND status='active';
 SELECT permissions, revision INTO v_permissions, v_revision FROM private.system_moderator_permissions WHERE game_system_id=p_system;
 v_permissions:=COALESCE(v_permissions,'[]'::jsonb);
 v_revision:=COALESCE(v_revision,0);
 IF p_action='save_moderation' THEN
  IF v_role IS DISTINCT FROM 'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
  IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload - ARRAY['permissions','revision'] <> '{}'
     OR jsonb_typeof(p_payload->'permissions') IS DISTINCT FROM 'array'
     OR jsonb_typeof(p_payload->'revision') IS DISTINCT FROM 'number' THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  v_permissions:=p_payload->'permissions';
  IF NOT v_permissions <@ '["edit","order","archive","remove"]'::jsonb
     OR jsonb_array_length(v_permissions)<>(SELECT count(DISTINCT value) FROM jsonb_array_elements(v_permissions)) THEN
   RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF p_payload->'revision'<>to_jsonb(v_revision) THEN RETURN jsonb_build_object('status','conflict'); END IF;
  INSERT INTO private.system_moderator_permissions VALUES(p_system,v_permissions,v_revision+1)
   ON CONFLICT(game_system_id) DO UPDATE SET permissions=excluded.permissions,revision=excluded.revision;
  INSERT INTO private.system_administration_events(game_system_id,actor_user_id,action) VALUES(p_system,v_user,p_action);
  RETURN jsonb_build_object('status','ok','data',jsonb_build_object('permissions',v_permissions,'revision',v_revision+1));
 END IF;$new$),
 ($old$IF v_role='mod' AND (btrim(p_payload->>'name') IS DISTINCT FROM v_room.name
     OR NULLIF(btrim(p_payload->>'description'),'') IS DISTINCT FROM v_room.description$old$,
  $new$IF v_role='mod' AND ((NOT (v_permissions ? 'edit') AND (btrim(p_payload->>'name') IS DISTINCT FROM v_room.name
     OR NULLIF(btrim(p_payload->>'description'),'') IS DISTINCT FROM v_room.description))$new$),
 ($old$ELSIF p_action='remove_participant' THEN
   IF v_role IS DISTINCT FROM 'owner' THEN$old$,
  $new$ELSIF p_action='remove_participant' THEN
   IF v_role IS DISTINCT FROM 'owner' AND NOT (v_role='mod' AND v_permissions ? 'remove') THEN$new$),
 ($old$   IF v_target_role='owner' THEN$old$,
  $new$   IF v_target_role='owner' OR (v_role='mod' AND v_target_role IS DISTINCT FROM 'user') THEN$new$),
 ($old$IF v_role<>'owner' THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   IF p_action='delete_location' THEN$old$,
  $new$IF v_role<>'owner' AND NOT (v_role='mod' AND p_action IN ('archive_location','restore_location') AND v_permissions ? 'archive') THEN RETURN jsonb_build_object('status','forbidden'); END IF;
   IF p_action='delete_location' THEN$new$),
 ($old$ELSIF p_action='reorder_locations' THEN
  IF v_role<>'owner' THEN$old$,
  $new$ELSIF p_action='reorder_locations' THEN
  IF v_role<>'owner' AND NOT (v_role='mod' AND v_permissions ? 'order') THEN$new$),
 ($old$ RETURN jsonb_build_object('status','ok','data',v_data);$old$,
  $new$ IF (p_action='members' AND v_role='owner') OR (p_action='locations' AND v_role='mod') THEN
  v_data:=v_data||jsonb_build_object('moderation',jsonb_build_object('permissions',v_permissions,'revision',v_revision));
 END IF;
 RETURN jsonb_build_object('status','ok','data',v_data);$new$)
 ) AS replacements(original, replacement) LOOP
  IF array_length(string_to_array(source,patch.original),1) IS DISTINCT FROM 2 THEN
   RAISE EXCEPTION 'Unexpected administration RPC definition at %', left(patch.original,55);
  END IF;
  source:=replace(source,patch.original,patch.replacement);
 END LOOP;
 EXECUTE source;
END;
$migration$;

COMMIT;
