import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';

const modulePath = process.env.RPG_TEST_PG_MODULE;
const database = process.env.RPG_TEST_DATABASE;
if (!modulePath || !/^rpg_phase3_tests_f1201_(clean|upgrade)(_[0-9]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F12-01 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(modulePath).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(process.env.RPG_TEST_PG_PORT), user: 'postgres', database,
}));
const [admin, first, second] = clients;
const [owner, system, room] = Array.from({ length: 3 }, randomUUID);

async function call(client, expression, args) {
  return (await client.query('SELECT ' + expression + ' AS result', args)).rows[0].result;
}

async function authenticate(client) {
  await client.query('SET ROLE authenticated');
  await client.query("SET statement_timeout = '12s'");
  await client.query("SELECT set_config('request.jwt.claims',jsonb_build_object('sub',$1::TEXT,'role','authenticated','aal','aal2')::TEXT,false)", [owner]);
}

async function waitForLock(holder, waiter) {
  const deadline = Date.now() + 5000;
  while (!(await call(admin, '$1::integer = ANY(pg_blocking_pids($2))', [holder.processID, waiter.processID]))) {
    assert.ok(Date.now() < deadline, 'Both operations must serialize on the system lock');
    await setTimeout(30);
  }
}

try {
  await Promise.all(clients.map(client => client.connect()));
  await admin.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [owner, owner + '@example.invalid']);
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES ($1,$2,'Module concurrency',$3)",
    [system, 'module-concurrency-' + system, owner]);
  await admin.query("INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES ($1,$2,$3,'Combat room')", [room, system, owner]);
  await Promise.all([first, second].map(authenticate));
  const { data } = await call(first, "public.manage_system_modules('read',$1,'{}')", [system]);
  const disable = client => call(client, "public.manage_system_modules('save',$1,$2)", [system, {
    modules: { ...data.modules, combat: false }, expected_revision: data.revision,
  }]);
  const start = client => call(client, "public.manage_room_encounter($1,$2,'start',$3)", [system, room, { title: 'Concurrent encounter' }]);

  await first.query('BEGIN');
  const started = await start(first);
  assert.equal(started.status, 'ok');
  const attemptToDisable = disable(second).then(result => ({ result }), error => ({ error }));
  try { await waitForLock(first, second); }
  finally { await first.query('COMMIT'); }
  const rejected = await attemptToDisable;
  if (rejected.error) throw rejected.error;
  assert.equal(rejected.result.status, 'conflict');
  assert.equal(rejected.result.data.counts.active_encounters, 1);

  assert.equal((await call(first, "public.manage_room_encounter($1,$2,'end',$3)", [system, room, {
    encounter_id: started.data.encounter.id, expected_revision: started.data.encounter.revision,
  }])).status, 'ok');
  await first.query('BEGIN');
  assert.equal((await disable(first)).status, 'ok');
  const attemptToStart = start(second).then(result => ({ result }), error => ({ error }));
  try { await waitForLock(first, second); }
  finally { await first.query('COMMIT'); }
  const prevented = await attemptToStart;
  assert.equal(prevented.error?.message, 'SYSTEM_MODULE_DISABLED');
  assert.equal(await call(admin, "(SELECT count(*)::integer FROM private.room_encounters WHERE chat_id=$1 AND status<>'ended')", [room]), 0);
  console.log('Concurrent starts and flag changes serialize in both orders without losing encounter history.');
} finally {
  await Promise.allSettled(clients.map(client => client.end()));
}
