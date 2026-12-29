import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_DATABASE: database, RPG_TEST_PG_MODULE: source, RPG_TEST_PG_PORT: port } = process.env;
if (!source || !/^rpg_phase5_tests_org[a-z0-9_]*$/.test(database ?? '')) {
  throw Error('Use a disposable organization test database and a local pg client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const connect = () => new pg.Client({ host: '127.0.0.1', port: Number(port ?? 55439), database, user: 'postgres' });
const admin = connect();
const players = ['Guia', 'Luna', 'Sol'].map(name => ({ name, user: randomUUID(), character: randomUUID(), db: connect() }));
const [owner, luna, sol] = players;
const system = randomUUID(), other = randomUUID();
const clients = [admin, ...players.map(p => p.db)];
async function call(player, sql, values) {
  const { rows } = await player.db.query('select public.' + sql + ' as result', values);
  return rows[0].result;
}
const lobby = (p, id = system) => call(p, "system_lobby('lobby',$1,$2)", [id, p.character]);
const room = (p, action, id, content) => call(p, 'room_operation($1,$2,$3,$4)', [action, id, p.character, { content }]);

try {
  await Promise.all(clients.map(c => c.connect()));
  for (const p of players) {
    await admin.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,'{}')", [p.user, p.user + '@test.invalid']);
    await p.db.query('set role authenticated');
    await p.db.query(`select set_config('request.jwt.claim.sub',$1,false),
      set_config('request.jwt.claims',jsonb_build_object('sub',$1::text,'role','authenticated','aal','aal2')::text,false)`, [p.user]);
  }
  for (const id of [system, other]) {
    await admin.query("insert into public.game_systems(id,slug,name,owner_user_id) values($1,$2,'Vale',$3)", [id, 'vale-' + id, owner.user]);
  }
  for (const p of players) {
    await admin.query('insert into public.game_system_memberships(user_id,game_system_id,role) values($1,$2,$3) on conflict do nothing', [p.user, system, p === owner ? 'owner' : 'user']);
    await admin.query("insert into public.characters(id,user_id,game_system_id,character_name,status) values($1,$2,$3,$4,'active')", [p.character, p.user, system, p.name]);
  }
  const created = await call(owner, "system_lobby('create',$1,$2,null,$3)", [system, owner.character,
    { name: 'Praça', kind: 'locality', description: '', featured: true, open_to_members: true, max_players: null }]);
  assert.equal(created.status, 'ok');
  const id = created.room.chat.id;
  const command = { action: 'save', name: '/duelo', effect: 'duel', spectators: false, response: 'Desafio {alvo}!' };
  assert.equal((await call(owner, 'manage_chat_commands($1,$2)', [id, command])).status, 'ok');
  assert.equal((await call(sol, 'manage_chat_commands($1,$2)', [id, command])).status, 'forbidden');
  assert.equal((await lobby(luna, other)).status, 'forbidden');
  await admin.query("insert into public.game_system_memberships(user_id,game_system_id,role) values($1,$2,'user')", [luna.user, other]);
  assert.equal((await lobby(luna, other)).status, 'invalid_character');
  for (const result of await Promise.all([luna, sol].map(p => room(p, 'join', id)))) assert.equal(result.status, 'ok');
  assert.equal((await room(luna, 'send', id, '/duelo Sol')).status, 'ok');
  const arenas = await Promise.all([luna, sol].map(async p => (await lobby(p)).rooms.filter(r => r.kind === 'arena').map(r => r.chat.id)));
  assert.equal(arenas[0].length, 1);
  assert.deepEqual(arenas[0], arenas[1]);
  const [arena] = arenas[0];
  for (const result of await Promise.all([luna, sol].map(p => room(p, 'join', arena)))) assert.equal(result.status, 'ok');
  assert.equal((await room(owner, 'messages', arena)).status, 'not_found');
  await admin.query('delete from public.game_system_memberships where user_id=$1 and game_system_id=$2', [sol.user, system]);
  const [allowed, revoked] = await Promise.all([lobby(luna), lobby(sol)]);
  assert.equal(allowed.status, 'ok');
  assert.notEqual(revoked.status, 'ok');
  assert.equal(revoked.rooms, undefined);
  console.log('Concurrent lobby access, private duel, isolation and revocation passed');
} finally {
  await Promise.all(clients.map(c => c.end()));
}
