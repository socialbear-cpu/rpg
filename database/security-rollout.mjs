import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { verifyMigrations } from './verify-migrations.mjs';

const hardening = [
 '043_security_access_boundaries.sql', '044_security_mandatory_mfa.sql',
 '045_security_write_quotas.sql', '046_security_observability.sql',
 '047_security_account_recovery.sql', '048_security_quota_effects.sql',
 '049_security_profile_normalization.sql', '050_security_optional_mfa.sql',
 '054_security_voice_boundaries.sql',
];
function manifest(root) {
 verifyMigrations(root);
 return JSON.parse(readFileSync(resolve(root, 'database/migration-map.json'), 'utf8'));
}
export function legacyMigrationFiles(root) {
 const excluded = new Set(manifest(root).entries
  .filter(entry => hardening.includes(entry.canonical) || entry.canonical === '052_voice_system_lobby.sql')
  .map(entry => entry.supabase));
 return readdirSync(resolve(root,'supabase/migrations'))
  .filter(name => name.endsWith('.sql') && !excluded.has(name)).sort();
}
export function buildLegacySecurityUpgrade(root) {
 const map = manifest(root);
 const parts = hardening.map(name => {
  const entry = map.entries.find(item => item.canonical === name);
  if (!entry?.supabase) throw new Error('Missing hardening migration: '+name);
  let sql = readFileSync(resolve(root,'supabase/migrations',entry.supabase),'utf8').replace(/\r\n/g,'\n').trim();
  if (!sql.startsWith('BEGIN;') || !sql.endsWith('COMMIT;')) throw new Error('Expected explicit transaction: '+name);
  sql = sql.slice('BEGIN;'.length, -'COMMIT;'.length).trim();
  if (name === '044_security_mandatory_mfa.sql') {
   const declaration = 'CREATE FUNCTION public.get_my_security_status()';
   if (sql.split(declaration).length !== 2) throw new Error('Unexpected status RPC declaration');
   sql = sql.replace(declaration, 'CREATE OR REPLACE FUNCTION public.get_my_security_status()');
  }
  return '-- Source: '+entry.supabase+'; sha256: '+entry.sha256+'\n'+sql;
 });
 return `-- Rehearsal artifact only: no connection or remote execution is performed by this generator.
-- Historical files remain unchanged; all hardening including optional MFA commits atomically.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtextextended('rpg.phase1.legacy-security-upgrade',0));
DO $preflight$
BEGIN
 IF to_regprocedure('private.active_user_id()') IS NOT NULL
 OR to_regclass('private.request_quotas') IS NOT NULL
 OR to_regclass('private.security_audit_events') IS NOT NULL THEN
  RAISE EXCEPTION 'Legacy security upgrade requires an unhardened schema';
 END IF;
 IF to_regprocedure('public.get_my_security_status()') IS NULL
 OR to_regprocedure('private.voice_lobby_user_id()') IS NULL
 OR to_regprocedure('private.voice_lobby_consume_quota(text)') IS NULL
 OR to_regclass('public.voice_tables') IS NULL
 OR to_regclass('public.voice_table_tokens') IS NULL
 OR to_regclass('public.system_lobby_messages') IS NULL THEN
  RAISE EXCEPTION 'Preinstalled account-status and voice compatibility are required';
 END IF;
 IF (SELECT prorettype FROM pg_proc WHERE oid='public.get_my_security_status()'::regprocedure) <> 'jsonb'::regtype THEN
  RAISE EXCEPTION 'Unexpected existing account-status RPC contract';
 END IF;
END;
$preflight$;
${parts.join('\n\n')}
DO $postflight$
BEGIN
 IF NOT (public.get_my_security_status() ? 'mfa_required')
 OR to_regprocedure('private.mfa_satisfied()') IS NULL
 OR to_regprocedure('public.get_service_readiness()') IS NULL
 OR has_function_privilege('anon','public.get_my_security_status()','EXECUTE')
 OR has_column_privilege('authenticated','public.user_profiles','username_change_used','UPDATE') THEN
  RAISE EXCEPTION 'Security upgrade postflight failed';
 END IF;
END;
$postflight$;
COMMIT;
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
 if (process.argv.length !== 3 || process.argv[2] !== '--print') throw new Error('Usage: node database/security-rollout.mjs --print (SQL only; never connects)');
 process.stdout.write(buildLegacySecurityUpgrade(process.cwd()));
}
