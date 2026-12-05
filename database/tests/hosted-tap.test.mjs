import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHostedTapQuery, splitSqlStatements } from './hosted-tap.mjs';

test('splits SQL without splitting quoted bodies, strings, or nested comments', () => {
  const statements = splitSqlStatements("BEGIN; -- ignored ;\nSELECT lives_ok($q$SELECT ';';$q$, 'a'';b'); /* one; /* two; */ */ ROLLBACK;");
  assert.equal(statements.length, 3);
  assert.match(statements[1], /SELECT lives_ok/);
  assert.match(statements[2], /ROLLBACK/);
});

test('captures assertions and enforces failures before rolling back', () => {
  const query = buildHostedTapQuery("BEGIN; CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions; SELECT no_plan(); SET LOCAL ROLE authenticated; SELECT is(1,2,'failure'); SELECT * FROM finish(); ROLLBACK;");
  assert.match(query, /INSERT INTO pg_temp\.hosted_tap_output SELECT is\(1,2,'failure'\)/);
  assert.match(query, /GRANT INSERT ON pg_temp\.hosted_tap_output TO authenticated/);
  assert.match(query, /SELECT \* FROM finish\(\)/);
  assert.match(query, /RAISE EXCEPTION.*HOSTED_TAP_FAILED/s);
  assert.match(query, /ROLLBACK;\s*$/);
});

test('refuses scripts without one rollback-only transaction or with unterminated quotes', () => {
  for (const sql of ['SELECT 1;', 'BEGIN; SELECT 1; COMMIT;', 'BEGIN; COMMIT; ROLLBACK;', "BEGIN; SELECT 'unterminated; ROLLBACK;"]) {
    assert.throws(() => buildHostedTapQuery(sql));
  }
});

test('supports self-checking voice tests and a literal verification after rollback', () => {
  const query = buildHostedTapQuery("BEGIN; SELECT pg_temp.require_ok(ok(true,'voice')); SELECT * FROM finish(true); ROLLBACK; SELECT 'rolled back' AS verification;");
  assert.match(query, /INSERT INTO pg_temp.hosted_tap_output SELECT pg_temp.require_ok/);
  assert.match(query, /ROLLBACK;\s*SELECT 'rolled back' AS verification;\s*$/);
  assert.throws(() => buildHostedTapQuery('BEGIN; SELECT 1; ROLLBACK; DELETE FROM public.users;'));
});

test('keeps migration bodies literal inside the outer rollback transaction', () => {
  const migration = "BEGIN; SELECT 'regex$' AS sample; COMMIT;";
  const query = buildHostedTapQuery('BEGIN; SELECT ok(true); SELECT * FROM finish(); ROLLBACK;', [migration]);
  assert.match(query, /SELECT 'regex\$' AS sample/);
  assert.equal((query.match(/^COMMIT;/gm) ?? []).length, 0);
  assert.throws(() => buildHostedTapQuery('BEGIN; SELECT ok(true); ROLLBACK;', ['BEGIN; COMMIT; COMMIT;']));
});

test('supports escaped quotes in PostgreSQL escape strings', () => {
  const statements = splitSqlStatements(String.raw`BEGIN; SELECT lives_ok(E'SELECT \'one;two\';', 'escape string'); ROLLBACK;`);
  assert.equal(statements.length, 3);
  assert.match(statements[1], /one;two/);
});

test('requires finish so an unrecognized assertion cannot fail silently', () => {
  assert.throws(() => buildHostedTapQuery('BEGIN; SELECT ok(true); SELECT cmp_ok(1,\'>\',2); ROLLBACK;'));
});
