import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_PG_MODULE: source, RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port = '55447' } = process.env;
if (!source || !/^rpg_phase3_tests_f0307(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F03-07 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(port), user: 'postgres', database, statement_timeout: 8000,
}));
const [admin, firstSession, secondSession] = clients;
const [owner, player, system, character] = Array.from({ length: 4 }, randomUUID);

async function read(client, sql, parameters = []) {
  return (await client.query(sql, parameters)).rows[0].result;
}

async function race(first, second) {
  await firstSession.query('BEGIN');
  let pending;
  let winner;
  try {
    winner = await first();
    pending = second().then((result) => ({ result }), (error) => ({ error }));
    const deadline = Date.now() + 3000;
    while (!await read(admin, 'SELECT $1::int = ANY(pg_blocking_pids($2)) AS result',
      [firstSession.processID, secondSession.processID])) {
      assert.ok(Date.now() < deadline, 'The competing request did not wait for the character lock');
      await setTimeout(25);
    }
  } finally {
    await firstSession.query('COMMIT');
    if (pending) await pending;
  }
  const loser = await pending;
  if (loser.error) throw loser.error;
  return [winner, loser.result];
}

const execute = (client, request) => read(client,
  "SELECT public.execute_character_sheet_action($1,$2,'dash',$3) AS result", [system, character, request]);

const state = () => read(admin, `SELECT jsonb_build_object(
    'balance', (SELECT current_value FROM private.character_resources WHERE character_id=$1 AND resource_key='energy'),
    'spent', (SELECT spent FROM private.character_action_uses WHERE character_id=$1 AND action_key='dash'),
    'deadline', (SELECT recharges_at FROM private.character_action_uses WHERE character_id=$1 AND action_key='dash'),
    'receipts', (SELECT count(*) FROM private.character_sheet_action_executions WHERE character_id=$1 AND action_key='dash')
  ) AS result`, [character]);

try {
  await Promise.all(clients.map((client) => client.connect()));
  await admin.query("INSERT INTO auth.users(id,email) SELECT id,id || '@example.invalid' FROM unnest($1::uuid[]) id", [[owner, player]]);
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES ($1,'f0307-' || $1::uuid,'Recharge race',$2)",
    [system, owner]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES ($1,$2)', [system, {
    version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
    resources: [{ key: 'energy', label: 'Energia', minimum: 0, initial: 8, maximum: 8, edit_mode: 'player', spend_amount: 3 }],
    actions: [{ key: 'dash', label: 'Investida', resource_key: 'energy', uses_per_rest: 1, recharge_minutes: 1 }],
  }]);
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES ($1,$2,$3,'Hero')",
    [character, player, system]);
  for (const client of [firstSession, secondSession]) {
    await client.query('SET ROLE authenticated');
    await client.query(`SELECT set_config('request.jwt.claim.sub',$1,false),
      set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',false)`, [player]);
  }

  const firstRequest = randomUUID();
  const [accepted, denied] = await race(
    () => execute(firstSession, firstRequest), () => execute(secondSession, randomUUID()));
  assert.equal(accepted.status, 'ok');
  assert.equal(denied.status, 'recharging');
  const firstCycle = await state();
  assert.deepEqual(firstCycle, { balance: 5, spent: 1, deadline: firstCycle.deadline, receipts: 1 });
  assert.ok(Date.parse(firstCycle.deadline) > Date.now());

  await admin.query(`UPDATE private.character_action_uses SET recharges_at=clock_timestamp()-interval '1 second'
    WHERE character_id=$1 AND action_key='dash'`, [character]);
  const elapsed = await state();
  const replayed = await race(() => execute(firstSession, firstRequest), () => execute(secondSession, firstRequest));
  assert.deepEqual(replayed, [accepted, accepted]);
  assert.deepEqual(await state(), elapsed);

  const [newCycle, blocked] = await race(
    () => execute(firstSession, randomUUID()), () => execute(secondSession, randomUUID()));
  assert.equal(newCycle.status, 'ok');
  assert.equal(blocked.status, 'recharging');
  const final = await state();
  assert.deepEqual(final, { balance: 2, spent: 1, deadline: final.deadline, receipts: 2 });
  assert.ok(Date.parse(final.deadline) > Date.now());
  console.log('Timed recharge serialized both cycles and preserved concurrent replays without extra debits.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
