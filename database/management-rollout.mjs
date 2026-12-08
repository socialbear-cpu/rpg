import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildLegacySecurityUpgrade } from './security-rollout.mjs';
import { verifyMigrations } from './verify-migrations.mjs';

function transactionBody(sql) {
  if (!/^BEGIN;\s*$/m.test(sql) || !sql.trimEnd().endsWith('COMMIT;')) throw new Error('Expected explicit transaction');
  return sql.replace(/^BEGIN;\s*$/m, '').trimEnd().slice(0, -'COMMIT;'.length);
}

export function buildManagementRollout(root) {
  verifyMigrations(root);
  const manifest = JSON.parse(readFileSync(resolve(root, 'database/migration-map.json'), 'utf8'));
  const entries = manifest.entries.filter(entry => entry.supabase === '20261117013820_system_lobby_presence.sql'
    || entry.canonical === '055_daily_login_xp_response.sql'
    || /^(05[89]|06[0-9]|07[0-6])_/.test(entry.canonical ?? '')).sort((a, b) => a.supabase.localeCompare(b.supabase));
  if (entries.length !== 21) throw new Error('Unexpected management rollout source count');
  // Flush deferred constraint triggers before the next migration alters tables.
  const source = entry => `-- Source: ${entry.supabase}; sha256: ${entry.sha256}\nSET CONSTRAINTS ALL IMMEDIATE;\n${transactionBody(readFileSync(resolve(root, 'supabase/migrations', entry.supabase), 'utf8'))}`;
  return `-- Reconciled legacy production rollout; no connection or execution by this generator.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtextextended('rpg.production.management-rollout',0));
CREATE FUNCTION pg_temp.management_legacy_fingerprint() RETURNS JSONB LANGUAGE sql AS $fingerprint$
 SELECT jsonb_build_object(
 'systems',(SELECT md5(COALESCE(jsonb_agg(jsonb_build_array(id,slug,name,description,is_active,is_public,owner_user_id,access_password_hash,play_mode,tags) ORDER BY id)::text,'')) FROM public.game_systems),
 'characters',(SELECT md5(COALESCE(jsonb_agg(jsonb_build_array(id,user_id,game_system_id,character_name,attributes,status) ORDER BY id)::text,'')) FROM public.characters),
 'memberships',(SELECT md5(COALESCE(jsonb_agg(jsonb_build_array(user_id,game_system_id,role,created_at) ORDER BY game_system_id,user_id)::text,'')) FROM public.game_system_memberships),
 'wallets',(SELECT md5(COALESCE(jsonb_agg(to_jsonb(w) ORDER BY character_id)::text,'')) FROM public.character_wallets w),
 'chats',(SELECT count(*) FROM public.chats),'events',(SELECT count(*) FROM public.game_system_events),
 'accounts',(SELECT count(*) FROM public.users));
$fingerprint$;
CREATE TEMP TABLE management_legacy_before ON COMMIT DROP AS SELECT pg_temp.management_legacy_fingerprint() value;
${entries.slice(0, 2).map(source).join('\n')}
${transactionBody(buildLegacySecurityUpgrade(root))}
${entries.slice(2).map(source).join('\n')}
DO $postflight$
BEGIN
 IF (SELECT value FROM management_legacy_before) IS DISTINCT FROM pg_temp.management_legacy_fingerprint() THEN
  RAISE EXCEPTION 'Legacy game data changed unexpectedly during management rollout';
 END IF;
 IF EXISTS(SELECT 1 FROM public.game_systems WHERE access_mode<>CASE WHEN is_public THEN 'public' ELSE 'password' END
  OR NOT private.valid_system_modules(modules) OR modules_revision<>1) THEN
  RAISE EXCEPTION 'Legacy access or module backfill failed';
 END IF;
END;
$postflight$;
NOTIFY pgrst,'reload schema';
COMMIT;
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3 || process.argv[2] !== '--print') throw new Error('Usage: node database/management-rollout.mjs --print');
  process.stdout.write(buildManagementRollout(process.cwd()));
}
