import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function splitSqlStatements(source) {
  const statements = [];
  let buffer = '', quote = '', dollar = '', comment = 0, lineComment = false, escapeString = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i], next = source[i + 1];
    if (lineComment) { if (c === '\n') { lineComment = false; buffer += '\n'; } continue; }
    if (comment) {
      if (c === '/' && next === '*') { comment++; i++; }
      else if (c === '*' && next === '/') { comment--; i++; buffer += ' '; }
      continue;
    }
    if (dollar) {
      if (source.startsWith(dollar, i)) { buffer += dollar; i += dollar.length - 1; dollar = ''; }
      else buffer += c;
      continue;
    }
    if (quote) {
      buffer += c;
      if (escapeString && c === '\\' && next !== undefined) { buffer += next; i++; continue; }
      if (c === quote) { if (next === quote) { buffer += next; i++; } else quote = ''; }
      continue;
    }
    if (c === '-' && next === '-') { lineComment = true; i++; buffer += ' '; continue; }
    if (c === '/' && next === '*') { comment = 1; i++; buffer += ' '; continue; }
    if (c === "'" || c === '"') { escapeString = c === "'" && /(?:^|[^a-z0-9_])e$/i.test(buffer); quote = c; buffer += c; continue; }
    if (c === '$') {
      const tag = /^(\$(?:[a-z_][a-z0-9_]*)?\$)/i.exec(source.slice(i))?.[1];
      if (tag) { dollar = tag; buffer += tag; i += tag.length - 1; continue; }
    }
    if (c === ';') { if (buffer.trim()) statements.push(buffer.trim()); buffer = ''; }
    else buffer += c;
  }
  if (quote || dollar || comment) throw new Error('Unterminated SQL string or comment');
  if (buffer.trim()) statements.push(buffer.trim());
  return statements;
}

export function buildHostedTapQuery(source, migrations = []) {
  const statements = splitSqlStatements(source);
  const rollback = statements.findIndex(statement => statement.toUpperCase() === 'ROLLBACK');
  const tail = statements.slice(rollback + 1);
  if (statements[0]?.toUpperCase() !== 'BEGIN' || rollback < 2
    || statements.slice(1, rollback).some(statement => /^(?:BEGIN|COMMIT|END|ROLLBACK)\b/i.test(statement))
    || tail.some(statement => !/^SELECT\s+'[^']*'\s+AS\s+verification$/i.test(statement))) {
    throw new Error('Expected exactly one BEGIN/ROLLBACK transaction');
  }
  const capture = 'INSERT INTO pg_temp.hosted_tap_output ';
  const finish = /^SELECT\s+(?:\*\s+FROM\s+)?finish\s*\(/i;
  if (!statements.slice(1, rollback).some(statement => finish.test(statement))) throw new Error('Expected pgTAP finish');
  const overlays = migrations.flatMap(sql => {
    const parts = splitSqlStatements(sql);
    if (parts[0]?.toUpperCase() !== 'BEGIN' || parts.at(-1)?.toUpperCase() !== 'COMMIT'
      || parts.slice(1, -1).some(statement => /^(?:BEGIN|COMMIT|END|ROLLBACK)\b/i.test(statement))) throw new Error('Expected a single migration transaction');
    return parts.slice(1, -1);
  });
  const assertion = /^SELECT\s+(?:is|isnt|ok|lives_ok|throws_ok|results_eq|has_table|has_column|has_function|pg_temp\.require(?:_ok)?)\s*\(/i;
  const body = statements.slice(1, rollback).map(statement => assertion.test(statement)
    || finish.test(statement) || /^SELECT\s+'(?:not )?ok\s+\d/i.test(statement)
    ? capture + statement : statement);
  const extension = body.findIndex(statement => /^CREATE EXTENSION\b/i.test(statement));
  body.splice(extension + 1, 0, 'CREATE TEMP TABLE hosted_tap_output (line text) ON COMMIT DROP', 'GRANT INSERT ON pg_temp.hosted_tap_output TO authenticated, anon');
  return ['BEGIN', ...overlays, ...body, 'RESET ROLE', `DO $hosted_tap_check$
DECLARE output text;
BEGIN
  SELECT string_agg(line, E'\\n') INTO output FROM pg_temp.hosted_tap_output;
  IF output IS NULL OR output !~ '(not )?ok [0-9]+' THEN RAISE EXCEPTION 'HOSTED_TAP_NO_ASSERTIONS'; END IF;
  IF output ~ 'not ok [0-9]+|Looks like you (failed|planned)' THEN
    RAISE EXCEPTION 'HOSTED_TAP_FAILED: %', output;
  END IF;
END $hosted_tap_check$`, 'ROLLBACK', ...tail].join(';\n') + ';\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!/^supabase[\\/]tests[\\/][\w.-]+\.sql$/.test(file ?? '')) throw new Error('Expected a repository SQL test path');
  const migrations = process.argv.slice(3).map(path => {
    if (!/^(?:supabase|database)[\\/]migrations[\\/][\w.-]+\.sql$/.test(path)) throw new Error('Expected a repository migration path');
    return readFileSync(path, 'utf8');
  });
  process.stdout.write(buildHostedTapQuery(readFileSync(file, 'utf8'), migrations) + '-- HOSTED_TAP_END\n');
}
