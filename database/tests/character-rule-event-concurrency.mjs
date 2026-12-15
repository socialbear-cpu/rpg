import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_PG_MODULE: source, RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port = '55439' } = process.env;
if (!source || !/^rpg_phase3_tests_f0104(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F01-04 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(port), user: 'postgres', database, statement_timeout: 8000,
}));
const [admin, first, second] = clients;
const [owner, system, character, requestId] = Array.from({ length: 4 }, randomUUID);
const definition = {
  version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
  rule_events: [{ key: 'start_scene', label: 'Iniciar cena' }],
  effects: [{ key: 'inspired', label: 'Inspirado', activate_on: { event: 'custom_event', event_key: 'start_scene' } }],
};

async function emit(client) {
  const { rows } = await client.query("SELECT public.emit_character_rule_event($1, $2, 'start_scene', $3) AS result",
    [system, character, requestId]);
  return rows[0].result;
}

try {
  await Promise.all(clients.map((client) => client.connect()));
  await admin.query("INSERT INTO auth.users(id,email) VALUES ($1, $1::uuid || '@example.invalid')", [owner]);
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES ($1,'rule-events-' || $1::uuid,'Rule events',$2)", [system, owner]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES ($1,$2)', [system, definition]);
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES ($1,$2,$3,'Hero')", [character, owner, system]);
  for (const client of [first, second]) {
    await client.query('SET ROLE authenticated');
    await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false),
      set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',false)`, [owner]);
  }

  await first.query('BEGIN');
  const expected = await emit(first);
  assert.deepEqual(expected, { status: 'ok', data: { event_key: 'start_scene', activated: true, expired: 0 } });
  const pending = emit(second).then((result) => ({ result }), (error) => ({ error }));
  try {
    const deadline = Date.now() + 3000;
    for (;;) {
      const { rows } = await admin.query('SELECT $1::int = ANY(pg_blocking_pids($2)) AS blocked', [first.processID, second.processID]);
      if (rows[0].blocked) break;
      assert.ok(Date.now() < deadline, 'The second connection never waited for the first');
      await setTimeout(25);
    }
  } finally {
    await first.query('COMMIT');
  }
  const { result, error } = await pending;
  if (error) throw error;
  assert.deepEqual(result, expected);
  const { rows } = await admin.query(`SELECT
    (SELECT count(*)::int FROM private.character_rule_events WHERE character_id = $1) AS events,
    (SELECT revision::int FROM private.character_effect_states WHERE character_id = $1 AND effect_key = 'inspired') AS revision`, [character]);
  assert.deepEqual(rows[0], { events: 1, revision: 1 });
  console.log('Concurrent rule event replay persisted one event and one activation');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
