import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { migrationHash, verifyMigrations } from '../verify-migrations.mjs';

const fixture = mkdtempSync(join(tmpdir(), 'rpg-migration-test-'));
after(() => {
  if (!resolve(fixture).startsWith(resolve(tmpdir()) + sep + 'rpg-migration-test-')) throw new Error('Unsafe fixture cleanup path');
  rmSync(fixture, { recursive: true });
});
mkdirSync(join(fixture, 'database/migrations'), { recursive: true });
mkdirSync(join(fixture, 'supabase/migrations'), { recursive: true });
const sql = 'SELECT 1;\n';
writeFileSync(join(fixture, 'database/migrations/001_test.sql'), sql);
writeFileSync(join(fixture, 'supabase/migrations/001_test.sql'), sql);
writeFileSync(join(fixture, 'database/migration-map.json'), JSON.stringify({ entries: [{ canonical: '001_test.sql', supabase: '001_test.sql', sha256: migrationHash(sql) }] }));
test('accepts matching histories and detects a changed mirror or an unrecorded migration', () => {
  assert.deepEqual(verifyMigrations(fixture), { canonical: 1, supabase: 1 });
  writeFileSync(join(fixture, 'supabase/migrations/001_test.sql'), 'SELECT 2;');
  assert.throws(() => verifyMigrations(fixture), /content differs/);
  writeFileSync(join(fixture, 'supabase/migrations/001_test.sql'), sql);
  writeFileSync(join(fixture, 'supabase/migrations/002_unmapped.sql'), sql);
  assert.throws(() => verifyMigrations(fixture), /Unmapped migration/);
});
