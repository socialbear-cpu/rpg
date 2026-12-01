import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// This runner only addresses the explicitly named disposable container/database.
const container = 'rpg-security-verification-db';
const mode = process.argv[2];
const baseline = mode === 'setup-baseline' || mode === 'test-baseline';
const database = baseline ? 'rpg_security_baseline' : 'rpg_security_verification';
const root = fileURLToPath(new URL('../../', import.meta.url));
function sql(source, db = database) {
  const result = spawnSync('docker', ['exec', '-i', container, 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', db], {
    input: source, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) throw new Error(result.error?.message ?? `${result.stdout}\n${result.stderr}`);
  return result.stdout;
}
if (mode === 'setup' || mode === 'setup-baseline') {
  sql(`CREATE DATABASE ${database};`, 'postgres');
  sql(readFileSync(`${root}/database/tests/local-auth-storage-bootstrap.sql`, 'utf8'));
  for (const name of readdirSync(`${root}/supabase/migrations`).filter((name) => name.endsWith('.sql')).sort()) {
    if (baseline && name.includes('security_')) continue;
    try { sql(readFileSync(`${root}/supabase/migrations/${name}`, 'utf8')); }
    catch (error) { throw new Error(`Migration ${name}: ${error.message}`); }
  }
  console.log('Disposable schema initialized.');
} else if (mode === 'apply') {
  const path = process.argv[3];
  if (!path || !/^supabase\/migrations\/[\w.-]+\.sql$/.test(path)) throw new Error('Expected a local migration path.');
  sql(readFileSync(`${root}/${path}`, 'utf8'));
  console.log(`Applied locally: ${path}`);
} else if (mode === 'test' || mode === 'test-baseline') {
  const files = process.argv.slice(3);
  if (!files.length) throw new Error('Name at least one SQL test.');
  let failed = false;
  for (const path of files) {
    if (!/^supabase\/tests\/[\w.-]+\.sql$/.test(path)) throw new Error('Expected local SQL test paths.');
    let output;
    try {
      const original = baseline ? spawnSync('git', ['show', `HEAD:${path}`], { cwd: root, encoding: 'utf8' }) : null;
      if (original && original.status !== 0) throw new Error(original.stderr);
      output = sql(original ? original.stdout : readFileSync(`${root}/${path}`, 'utf8'));
    } catch (error) {
      console.log(JSON.stringify({ file: path, passed: false, executionError: true }));
      console.log(error.message);
      failed = true;
      continue;
    }
    const assertions = [...output.matchAll(/(?:^|\n)\s*(?:not )?ok \d+/g)].length;
    const unsuccessful = /not ok \d|Looks like you failed|Looks like you planned/.test(output);
    console.log(JSON.stringify({ file: path, assertions, passed: !unsuccessful }));
    if (unsuccessful) { console.log(output); failed = true; }
  }
  if (failed) process.exitCode = 1;
} else throw new Error('Usage: run-local-security.mjs setup | apply <migration> | test <SQL tests...>');
