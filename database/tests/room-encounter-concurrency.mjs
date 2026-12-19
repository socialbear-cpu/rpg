import assert from 'node:assert/strict';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';

const database = process.env.RPG_TEST_DATABASE;
const pgModule = process.env.RPG_TEST_PG_MODULE;
if (!/^rpg_phase[345]_tests(?:_[a-z0-9_]+)?$/.test(database ?? '') || !pgModule) {
  throw Error('Set a disposable RPG_TEST_DATABASE and the local RPG_TEST_PG_MODULE.');
}
const pg = await import(isAbsolute(pgModule) ? pathToFileURL(pgModule).href : pgModule);
const Client = pg.default?.Client ?? pg.Client;
const options = { host: '127.0.0.1', port: Number(process.env.RPG_TEST_PG_PORT ?? 55439), user: 'postgres', database };
const [observer, first, second] = Array.from({ length: 3 }, () => new Client(options));
const system = 'ef200000-0000-4000-8000-000000000001';
const room = 'ef400000-0000-4000-8000-000000000001';
const owner = 'ef100000-0000-4000-8000-000000000001';
const moderator = 'ef100000-0000-4000-8000-000000000002';
const player = 'ef100000-0000-4000-8000-000000000003';
const character = 'ef300000-0000-4000-8000-000000000003';

async function beginAs(client, user) {
  await client.query('BEGIN; SET LOCAL ROLE authenticated; SET LOCAL statement_timeout = 8000');
  await client.query("SELECT set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [
    user, JSON.stringify({ role: 'authenticated', aal: 'aal2' }),
  ]);
}
async function act(client, action, payload = {}) {
  const { rows } = await client.query(
    'SELECT public.manage_room_encounter($1, $2, $3, $4) AS result',
    [system, room, action, payload],
  );
  return rows[0].result;
}
async function waitForRoomLock() {
  const deadline = Date.now() + 5000;
  do {
    const { rows } = await observer.query('SELECT $1::integer = ANY(pg_blocking_pids($2)) AS blocked', [first.processID, second.processID]);
    if (rows[0].blocked) return;
    await setTimeout(30);
  } while (Date.now() < deadline);
  throw Error('Second encounter command did not block on the first transaction.');
}
function concurrentCommand(action, payload) {
  const pending = act(second, action, payload);
  pending.catch(() => {});
  return pending;
}

try {
  await Promise.all([observer.connect(), first.connect(), second.connect()]);
  await observer.query(
    "INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ($1,'race-owner@test.invalid','{}'),($2,'race-mod@test.invalid','{}'),($3,'race-player@test.invalid','{}')",
    [owner, moderator, player],
  );
  await observer.query(
    "INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode) VALUES ($1,'encounter-race','Encounter Race',$2,ARRAY['text'])",
    [system, owner],
  );
  await observer.query(
    "INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES ($1,$4,'owner'),($2,$4,'mod'),($3,$4,'user') ON CONFLICT (user_id,game_system_id) DO UPDATE SET role=excluded.role",
    [owner, moderator, player, system],
  );
  await observer.query(
    "INSERT INTO public.characters(id,user_id,game_system_id,character_name,status) VALUES ($1,$2,$3,'Player','active')",
    [character, player, system],
  );
  await observer.query("INSERT INTO public.chats(id,game_system_id,owner_user_id,name) VALUES ($1,$2,$3,'Race room')", [room, system, owner]);
  await observer.query("INSERT INTO public.chat_role_permissions(chat_id,role,can_view,can_enter,can_write) VALUES ($1,'user',true,true,true)", [room]);
  await beginAs(second, player);
  const admission = await second.query("SELECT public.room_operation('join',$1,$2,'{}') AS result", [room, character]);
  assert.equal(admission.rows[0].result.status, 'ok');
  await second.query('COMMIT');

  await beginAs(first, owner);
  await beginAs(second, moderator);
  const started = await act(first, 'start', { title: 'First' });
  assert.equal(started.status, 'ok');
  const secondStart = concurrentCommand('start', { title: 'Racing start' });
  await waitForRoomLock();
  await first.query('COMMIT');
  assert.equal((await secondStart).status, 'conflict');
  await second.query('COMMIT');

  const expected = { encounter_id: started.data.encounter.id, expected_revision: 1 };
  await beginAs(first, owner);
  await beginAs(second, moderator);
  const added = await act(first, 'add_participant', { ...expected, character_id: character });
  assert.equal(added.status, 'ok');
  const stalePause = concurrentCommand('pause', expected);
  await waitForRoomLock();
  await beginAs(observer, player);
  const beforeCommit = (await act(observer, 'read')).data.encounter;
  assert.equal(beforeCommit.revision, 1);
  assert.deepEqual(beforeCommit.participants, []);
  assert.deepEqual(beforeCommit.history.map(item => item.action), ['start']);
  await first.query('COMMIT');
  assert.equal((await stalePause).status, 'conflict');
  await second.query('COMMIT');
  const afterCommit = (await act(observer, 'read')).data.encounter;
  assert.equal(afterCommit.id, expected.encounter_id);
  assert.equal(afterCommit.revision, 2);
  assert.equal(afterCommit.status, 'active');
  assert.deepEqual(afterCommit.participants.map(item => item.character_id), [character]);
  assert.deepEqual(afterCommit.history.map(item => item.action), ['add_participant', 'start']);
  await observer.query('COMMIT');
  console.log('Passed: concurrent starts, stale revision rejection, and atomic read of roster and revision.');

  if (process.argv.includes('--combat')) {
    const round = { ...expected, expected_revision: 2, request_id: 'ef500000-0000-4000-8000-000000000001' };
    await beginAs(first, owner);
    await beginAs(second, moderator);
    await beginAs(observer, owner);
    const advanced = await act(first, 'advance_combat', round);
    assert.equal(advanced.data.encounter.combat.round, 1);
    const replay = concurrentCommand('advance_combat', round);
    await waitForRoomLock();
    const other = act(observer, 'advance_combat', { ...round, request_id: 'ef500000-0000-4000-8000-000000000002' })
      .finally(() => observer.query('COMMIT'));
    other.catch(() => {});
    await first.query('COMMIT');
    assert.equal((await replay).data.encounter.revision, 3);
    await second.query('COMMIT');
    assert.equal((await other).status, 'conflict');
    await beginAs(observer, owner);
    const final = (await act(observer, 'read')).data.encounter;
    assert.equal(final.combat.round, 1);
    assert.deepEqual(final.history.map(item => item.action), ['advance_combat', 'add_participant', 'start']);
    await observer.query('COMMIT');
    console.log('Passed: concurrent advance, idempotent replay, and one round transition.');
  }
} finally {
  await Promise.allSettled([first.end(), second.end(), observer.end()]);
}
