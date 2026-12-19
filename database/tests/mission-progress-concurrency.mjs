import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';

const source = process.env.RPG_TEST_PG_MODULE;
const database = process.env.RPG_TEST_DATABASE;
if (!source || !/^rpg_phase3_tests_f0901_(clean|upgrade)(_[0-9]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F09-01 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(process.env.RPG_TEST_PG_PORT), user: 'postgres', database,
}));
const [admin, first, second] = clients;
const [owner, system, hero, ally, firstRequest, secondRequest] = Array.from({ length: 6 }, randomUUID);

async function call(client, expression, args) {
  return (await client.query('SELECT ' + expression + ' AS result', args)).rows[0].result;
}

async function authenticate(client) {
  await client.query('SET ROLE authenticated');
  await client.query("SET statement_timeout = '8s'");
  await client.query("SELECT set_config('request.jwt.claims',jsonb_build_object('sub',$1::TEXT,'role','authenticated','aal','aal2')::TEXT,false)", [owner]);
}

try {
  await Promise.all(clients.map(client => client.connect()));
  await admin.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [owner, owner + '@example.invalid']);
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES ($1,'mission-concurrent','Mission concurrency',$2)", [system, owner]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES ($1,$2)', [system, {
    version: 1,
    steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
    rule_events: [{ key: 'signal', label: 'Signal' }],
  }]);
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES ($1,$2,$3,'Hero'),($4,$2,$3,'Ally')",
    [hero, owner, system, ally]);
  await Promise.all([first, second].map(authenticate));

  const saved = await call(first, 'public.save_system_mission($1,$2)', [system, {
    id: null, expected_revision: 0, title: 'Two signals', description: '', kind: 'main',
    participation: 'collective', visibility: 'members', active: true, deadline: null, image_url: null,
    location_id: null, npc_id: null, minimum_level: null, dependencies: [],
    objectives: [{ title: 'Signal twice', source: 'rule_event', key: 'signal', required: 2, targeted: false }],
  }]);
  assert.equal(saved.status, 'ok');
  const enroll = id => call(first, "public.transition_system_mission($1,'assign',$2,$3)", [system, saved.id, id]);
  const run = await enroll(hero);
  assert.equal((await enroll(ally)).run_id, run.run_id);

  const signal = (client, character, request) => call(client, "public.emit_character_rule_event($1,$2,'signal',$3)",
    [system, character, request]);
  await first.query('BEGIN');
  const receipt = await signal(first, hero, firstRequest);
  assert.equal(receipt.status, 'ok');
  const inFlight = signal(second, ally, secondRequest).then(result => ({ result }), error => ({ error }));
  try {
    const deadline = Date.now() + 4000;
    while (!(await call(admin, '$1::integer = ANY(pg_blocking_pids($2))', [first.processID, second.processID]))) {
      assert.ok(Date.now() < deadline, 'Second source must wait for the shared mission run');
      await setTimeout(30);
    }
  } finally {
    await first.query('COMMIT');
  }
  const outcome = await inFlight;
  if (outcome.error) throw outcome.error;
  assert.equal(outcome.result.status, 'ok');
  assert.deepEqual(await signal(second, hero, firstRequest), receipt);
  const ledger = await call(second, 'public.read_system_missions($1,$2)', [system, ally]);
  assert.deepEqual(ledger.runs.map(record => [record.id, record.state, record.objectives[0].progress]),
    [[run.run_id, 'awaiting_review', 2]]);
  console.log('Observed a shared mission lock, two contributions and no duplicate on replay.');
} finally {
  await Promise.allSettled(clients.map(client => client.end()));
}
