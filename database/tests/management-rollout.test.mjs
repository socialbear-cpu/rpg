import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildManagementRollout } from '../management-rollout.mjs';

test('reconciles legacy prerequisites and management in one data-preserving transaction', () => {
  const sql = buildManagementRollout(fileURLToPath(new URL('../../', import.meta.url)));
  assert.equal((sql.match(/^BEGIN;$/gm) ?? []).length, 1);
  assert.equal((sql.match(/^COMMIT;$/gm) ?? []).length, 1);
  assert.equal((sql.match(/^-- Source:/gm) ?? []).length, 30);
  assert.ok(sql.indexOf('CREATE TABLE public.game_system_lobby_presence') < sql.indexOf('CREATE FUNCTION private.active_user_id()'));
  assert.ok(sql.indexOf('CREATE FUNCTION private.mfa_satisfied()') < sql.indexOf('CREATE FUNCTION private.manage_system_localities'));
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.get_my_security_status()'));
  assert.ok(sql.includes('Legacy game data changed unexpectedly'));
  assert.ok(!sql.includes('DROP TABLE public.'));
});
