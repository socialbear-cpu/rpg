CREATE TABLE private.campaign_profiles(
 hero uuid PRIMARY KEY REFERENCES public.characters ON DELETE CASCADE,
 published boolean NOT NULL DEFAULT false, bio text NOT NULL CHECK(length(bio)<=800),
 gallery text[] NOT NULL CHECK(cardinality(gallery)<=6),
 guild text NOT NULL CHECK(length(guild)<=40),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE private.profile_history(
 hero uuid REFERENCES public.characters ON DELETE CASCADE,
 saved timestamptz NOT NULL DEFAULT clock_timestamp(),
 bio text NOT NULL,guild text NOT NULL,published boolean NOT NULL,
 PRIMARY KEY(hero,saved)
);
REVOKE ALL ON private.campaign_profiles,private.profile_history FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.campaign_directory(p_hero uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 world uuid; actor uuid:=private.system_lobby_user_id(); photos text[]; team text;
BEGIN
 SELECT c.game_system_id INTO world FROM public.characters c
 JOIN public.game_system_memberships m ON m.game_system_id=c.game_system_id AND m.user_id=c.user_id
 JOIN public.game_systems g ON g.id=c.game_system_id
 WHERE c.id=p_hero AND c.user_id=actor AND c.status='active' AND m.status='active' AND g.is_active;
 IF NOT FOUND OR NOT private.system_entry_allowed(world,actor) THEN RETURN jsonb_build_object('status','forbidden'); END IF;
 IF p_input->>'action'='save' THEN
  PERFORM private.system_lobby_consume_quota('mutations');
  IF jsonb_typeof(p_input->'gallery') IS DISTINCT FROM 'array' OR jsonb_typeof(p_input->'published') IS DISTINCT FROM 'boolean'
    OR jsonb_typeof(p_input->'bio') IS DISTINCT FROM 'string' OR jsonb_typeof(p_input->'guild') IS DISTINCT FROM 'string'
    OR jsonb_array_length(p_input->'gallery')>6 OR length(p_input->>'bio')>800 OR length(p_input->>'guild')>40
   THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  photos:=ARRAY(SELECT jsonb_array_elements_text(p_input->'gallery'));
  IF EXISTS(SELECT FROM unnest(photos) url WHERE url IS NULL OR url !~ '^https://[^[:space:]]+$' OR length(url)>1024)
   THEN RETURN jsonb_build_object('status','invalid_input'); END IF;
  team:=btrim(p_input->>'guild');
  INSERT INTO private.campaign_profiles(hero,published,bio,gallery,guild)
   VALUES(p_hero,(p_input->>'published')::boolean,btrim(p_input->>'bio'),photos,team)
   ON CONFLICT(hero) DO UPDATE SET published=excluded.published,bio=excluded.bio,gallery=excluded.gallery,guild=excluded.guild,updated_at=clock_timestamp();
  INSERT INTO private.profile_history(hero,bio,guild,published) SELECT hero,bio,guild,published FROM private.campaign_profiles WHERE hero=p_hero;
  DELETE FROM private.profile_history WHERE hero=p_hero AND saved IN
   (SELECT saved FROM private.profile_history WHERE hero=p_hero ORDER BY saved DESC OFFSET 20);
 END IF;
 RETURN jsonb_build_object('status','ok','profiles',coalesce((
  SELECT jsonb_agg(row_data ORDER BY own DESC,name) FROM (
   SELECT c.id=p_hero own,c.character_name name,coalesce(p.published,false) published,
    coalesce(p.bio,'') bio,coalesce(p.guild,'') guild,coalesce(p.gallery,'{}') gallery,
    (SELECT count(*) FROM private.mission_participants mp JOIN private.mission_runs r ON mp.run_id=r.id
      JOIN private.missions q ON q.id=r.mission_id AND q.visibility='members'
      WHERE mp.character_id=c.id AND r.state='completed' AND private.system_module_enabled(world,'missions')) quests,
    (SELECT count(*) FROM private.arena_matches a WHERE a.ranked AND a.winner=c.id) victories
   FROM public.characters c LEFT JOIN private.campaign_profiles p ON p.hero=c.id
   JOIN public.game_system_memberships m ON m.user_id=c.user_id AND m.game_system_id=world AND m.status='active'
   JOIN public.users u ON u.id=c.user_id AND u.is_active
   WHERE c.game_system_id=world AND c.status='active' AND (c.id=p_hero OR p.published)
   ORDER BY own DESC,name,c.id LIMIT 100
  ) row_data),'[]'::jsonb),
  'history',coalesce((SELECT jsonb_agg(to_jsonb(h)-'hero' ORDER BY saved DESC) FROM private.profile_history h WHERE hero=p_hero),'[]'::jsonb));
END $$;
CREATE FUNCTION public.campaign_directory(p_hero uuid,p_input jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.campaign_directory(p_hero,p_input) $$;
REVOKE ALL ON FUNCTION private.campaign_directory(uuid,jsonb),public.campaign_directory(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.campaign_directory(uuid,jsonb),public.campaign_directory(uuid,jsonb) TO authenticated;
