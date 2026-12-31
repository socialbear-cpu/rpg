import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_PG_MODULE: source, RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port } = process.env;
if (!source || !port || !/^rpg_phase3_tests_map169_\d+$/.test(database ?? '')) {
  throw Error('Use a fresh disposable map169 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 2 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(port), user: 'postgres', database, statement_timeout: 10000,
}));
const [archive, editor] = clients;
const owner = randomUUID(), world = randomUUID();
const draft = { expected_revision: 0, parent_id: null, secret: false, minimum_level: null,
  entry_mode: 'free', map_x: 0, map_y: 45, connections: [] };
try {
  await Promise.all(clients.map(client => client.connect()));
  await archive.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [owner, owner + '@example.invalid']);
  await archive.query(`INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES ($1,$2,'Archive test',$3,ARRAY['text'])`, [world, 'archive-' + world, owner]);
  for (const client of clients) {
    await client.query("SELECT set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",
      [owner, JSON.stringify({ role: 'authenticated', aal: 'aal2' })]);
    await client.query('SET ROLE authenticated');
  }
  const admin = async (action, id, data = {}) => (await archive.query(
    'SELECT public.system_administration($1,$2,$3,$4) AS result', [action, world, id, data])).rows[0].result;
  const create = async name => admin('save_location', null, {
    name, kind: 'locality', description: null, max_players: 4, sort_order: 0,
    featured: false, is_visible: true, image_path: null, users: [],
    roles: ['owner', 'mod', 'user'].map(role => ({ role, view: true, enter: true, write: true })),
  });
  const created = await create('Praça');
  assert.equal(created.status, 'ok');
  const room = created.data.location_id;
  const save = (input = draft) => editor.query('SELECT public.save_locality_navigation($1,$2,$3) AS result', [world, room, input]);
  async function race(action, target, input) {
    await archive.query('BEGIN');
    assert.equal((await admin(action, target)).status, 'ok');
    const pending = save(input);
    try {
      let blocked = false;
      for (let i = 0; i < 80 && !blocked; i++) {
        blocked = (await archive.query('SELECT pg_backend_pid() = ANY(pg_blocking_pids($1)) AS waiting',
          [editor.processID])).rows[0].waiting;
        if (!blocked) await delay(25);
      }
      assert.ok(blocked, 'Expected the pending save to wait for ' + action);
      await archive.query('COMMIT');
    } catch (error) {
      await archive.query('ROLLBACK');
      await pending.catch(() => {});
      throw error;
    }
    return (await pending).rows[0].result.status;
  }
  assert.equal(await race('archive_location', room, draft), 'archived');
  assert.equal((await admin('restore_location', room)).status, 'ok');
  assert.deepEqual((await save()).rows[0].result, { status: 'ok', id: room, revision: 1 });
  console.log('Concurrent archive blocks save, restoration accepts original revision.');
  const target = (await create('Refúgio')).data.location_id;
  const removed = (await create('Passagem')).data.location_id;
  const route = { ...draft, expected_revision: 1, connections: [target] };
  assert.equal(await race('archive_location', target, route), 'not_found');
  assert.equal((await save({ ...route, connections: [], parent_id: target })).rows[0].result.status, 'not_found');
  assert.equal(await race('delete_location', removed, { ...route, connections: [removed] }), 'not_found');
  assert.equal((await admin('restore_location', target)).status, 'ok');
  assert.equal((await save(route)).rows[0].result.revision, 2);
  assert.equal((await admin('archive_location', target)).status, 'ok');
  assert.equal((await save({ ...route, expected_revision: 2, minimum_level: 4 })).rows[0].result.revision, 3);
  const map = (await editor.query('SELECT public.read_locality_navigation($1,NULL) AS result', [world])).rows[0].result;
  assert.deepEqual(map.rooms.find(item => item.id === room).connections, [target]);
  console.log('Concurrent archive and deletion reject new routes, existing routes survive.');
} finally {
  await Promise.all(clients.map(client => client.end()));
}
