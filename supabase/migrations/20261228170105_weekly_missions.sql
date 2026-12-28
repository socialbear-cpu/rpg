ALTER TABLE private.missions DROP CONSTRAINT missions_kind_check,
 ADD CONSTRAINT missions_kind_check CHECK(kind IN ('main','side','daily','weekly','recurring','narrative'));
DO $migration$
DECLARE
 save text:=pg_get_functiondef('public.save_system_mission(uuid,jsonb)'::regprocedure);
 transition text:=pg_get_functiondef('public.transition_system_mission(uuid,text,uuid,uuid,uuid,integer)'::regprocedure);
BEGIN
 IF strpos(save,'''daily'',''recurring''')=0 OR strpos(transition,'IF entry.kind = ''daily''')=0 THEN
  RAISE EXCEPTION 'Missing mission period hooks';
 END IF;
 EXECUTE replace(save,'''daily'',''recurring''','''daily'',''weekly'',''recurring''');
 EXECUTE replace(transition,'IF entry.kind = ''daily''',$body$IF entry.kind = 'weekly' THEN
            day_key := date_trunc('week',stamp AT TIME ZONE 'UTC')::date;
        ELSIF entry.kind = 'daily'$body$);
END $migration$;
