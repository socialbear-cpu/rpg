import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildLegacySecurityUpgrade, legacyMigrationFiles } from '../security-rollout.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
test('builds one atomic upgrade preserving the preinstalled status RPC and optional MFA', () => {
  const sql = buildLegacySecurityUpgrade(root);
  assert.equal((sql.match(/^BEGIN;$/gm) ?? []).length, 1);
  assert.equal((sql.match(/^COMMIT;$/gm) ?? []).length, 1);
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.get_my_security_status()'));
  assert.ok(!sql.includes('CREATE FUNCTION public.get_my_security_status()'));
  const optionalMfa = sql.indexOf('CREATE FUNCTION private.mfa_satisfied()');
  assert.ok(optionalMfa > 0);
  assert.ok(optionalMfa < sql.lastIndexOf('COMMIT;'));
  assert.ok(sql.includes("Legacy security upgrade requires an unhardened schema"));
  assert.ok(sql.includes("Preinstalled account-status and voice compatibility are required"));
  assert.ok(sql.includes('private.consume_transaction_quota(p_bucket)'));
  assert.ok(sql.includes("'system_lobby_messages'"));
});
test('legacy setup retains compatibility repairs but excludes dependent voice and hardening installers', () => {
  const files = legacyMigrationFiles(root);
  assert.ok(files.includes('20261201174701_security_status_compatibility.sql'));
  assert.ok(files.includes('20261204001212_voice_lobby_legacy_compatibility.sql'));
  assert.ok(!files.includes('20261203234709_voice_system_lobby.sql'));
  assert.ok(!files.some(file => file.includes('security_access_boundaries')));
  assert.ok(!files.some(file => file.includes('security_voice_boundaries')));
});
