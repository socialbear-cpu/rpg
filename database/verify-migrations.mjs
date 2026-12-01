import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function migrationHash(sql) {
  return createHash('sha256').update(sql.replace(/\r\n/g, '\n').trim()).digest('hex');
}

export function verifyMigrations(root) {
  const manifest = JSON.parse(readFileSync(resolve(root, 'database/migration-map.json'), 'utf8'));
  const seen = { canonical: new Set(), supabase: new Set() };
  for (const entry of manifest.entries) {
    for (const [kind, folder] of [['canonical', 'database/migrations'], ['supabase', 'supabase/migrations']]) {
      const name = entry[kind];
      if (name === null) continue;
      if (!/^[\w.-]+\.sql$/.test(name) || seen[kind].has(name)) throw new Error(`Invalid or duplicate migration: ${name}`);
      seen[kind].add(name);
      const actual = migrationHash(readFileSync(resolve(root, folder, name), 'utf8'));
      if (actual !== entry.sha256) throw new Error(`Migration content differs: ${folder}/${name}`);
    }
  }
  for (const [kind, folder] of [['canonical', 'database/migrations'], ['supabase', 'supabase/migrations']]) {
    for (const name of readdirSync(resolve(root, folder)).filter((name) => name.endsWith('.sql'))) {
      if (!seen[kind].has(name)) throw new Error(`Unmapped migration: ${folder}/${name}`);
    }
  }
  return { canonical: seen.canonical.size, supabase: seen.supabase.size };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(verifyMigrations(process.cwd())));
}
