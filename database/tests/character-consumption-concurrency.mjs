import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_PG_MODULE: source, RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port = '55451' } = process.env;
if (!source || !/^rpg_phase3_tests_f0403(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F04-03 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(port), user: 'postgres', database, statement_timeout: 8000,
}));
const [admin, first, second] = clients;
const [player, system, character, item, stack, receipt] = Array.from({ length: 6 }, randomUUID);
const consume = async (session, request) => (await session.query(
  'SELECT public.consume_character_item($1,$2,$3,$4) AS result', [system, character, stack, request],
)).rows[0].result;

try {
  await Promise.all(clients.map((client) => client.connect()));
  await admin.query('INSERT INTO auth.users(id,email) VALUES($1,$2)', [player, player + '@example.invalid']);
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES($1,'race-'||$1::uuid,'Consumption race',$2)", [system, player]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES($1,$2)', [system, {
    version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
    resources: [{ key: 'energy', label: 'Energia', minimum: 0, initial: 1, maximum: 10, edit_mode: 'player' }],
  }]);
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES($1,$2,$3,'Hero')", [character, player, system]);
  await admin.query("INSERT INTO public.items(id,game_system_id,slug,name,item_type,item_rules) VALUES($1,$2,'potion','Potion','consumable',$3)",
    [item, system, { consumable: { recover: { resource_key: 'energy', amount: 2 } } }]);
  await admin.query('INSERT INTO public.character_inventory(id,character_id,item_id) VALUES($1,$2,$3)', [stack, character, item]);
  for (const client of [first, second]) {
    await client.query('SET ROLE authenticated');
    await client.query("SELECT set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",
      [player, JSON.stringify({ role: 'authenticated', aal: 'aal2' })]);
  }
  await first.query('BEGIN');
  let pending;
  try {
    assert.deepEqual(await consume(first, receipt), { status: 'ok', data: { quantity: 0, recovered: 2 } });
    pending = consume(second, receipt).then((result) => ({ result }), (error) => ({ error }));
    const deadline = Date.now() + 3000;
    while (!(await admin.query('SELECT $1::int=ANY(pg_blocking_pids($2)) AS waiting', [first.processID, second.processID])).rows[0].waiting) {
      assert.ok(Date.now() < deadline, 'Second consumption never waited for the character lock');
      await setTimeout(25);
    }
  } finally {
    await first.query('COMMIT');
  }
  const replay = await pending;
  if (replay.error) throw replay.error;
  assert.deepEqual(replay.result, { status: 'ok', data: { quantity: 0, recovered: 2 } });
  assert.deepEqual(await consume(second, randomUUID()), { status: 'unavailable' });
  assert.equal((await admin.query('SELECT current_value FROM private.character_resources WHERE character_id=$1', [character])).rows[0].current_value, 3);
  assert.equal((await admin.query('SELECT count(*)::int AS count FROM private.character_consumption_requests WHERE character_id=$1', [character])).rows[0].count, 1);
  console.log('Concurrent consumption serialized before replay and credited the resource once.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
