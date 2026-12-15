import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_PG_MODULE: source, RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port = '55439' } = process.env;
if (!source || !/^rpg_phase3_tests_f0304(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F03-04 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(port), user: 'postgres', database, statement_timeout: 8000,
}));
const [admin, actorSession, otherSession] = clients;
const [actor, other, outsider, system, foreignSystem, hero, target, foreignCharacter] = Array.from({ length: 8 }, randomUUID);

async function read(client, sql, params = []) {
  return (await client.query(sql, params)).rows[0].result;
}

async function authenticate(client, user) {
  await client.query('SET ROLE authenticated');
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false),
    set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', false)`, [user]);
}

const voice = (client, operation, character, table, payload = {}, systemId = system) =>
  read(client, 'SELECT public.voice_lobby($1, $2, $3, $4, $5) AS result',
    [operation, systemId, character, table, payload]);
const execute = (client, receipt, table, targetId) =>
  read(client, "SELECT public.execute_character_sheet_action($1,$2,'strike',$3,$4,$5) AS result",
    [system, hero, receipt, table, targetId]);

async function orderedRace(winner, loser, first, second) {
  await winner.query('BEGIN');
  const firstResult = await first();
  // Record rejection immediately and prove PostgreSQL actually blocked the other connection.
  const pending = second().then((result) => ({ result }), (error) => ({ error }));
  try {
    const deadline = Date.now() + 3000;
    while (!await read(admin, 'SELECT $1::int = ANY(pg_blocking_pids($2)) AS result',
      [winner.processID, loser.processID])) {
      assert.ok(Date.now() < deadline, 'Second transaction never waited for the first');
      await setTimeout(25);
    }
  } finally {
    await winner.query('COMMIT');
  }
  const { result, error } = await pending;
  if (error) throw error;
  return [firstResult, result];
}

async function state() {
  return read(admin, `SELECT jsonb_build_object(
    'balance', (SELECT current_value FROM private.character_resources WHERE character_id=$1 AND resource_key='energy'),
    'spent', (SELECT spent FROM private.character_action_uses WHERE character_id=$1 AND action_key='strike'),
    'receipts', (SELECT count(*) FROM private.character_sheet_action_executions WHERE character_id=$1 AND action_key='strike')
  ) AS result`, [hero]);
}

try {
  await Promise.all(clients.map((client) => client.connect()));
  assert.notEqual(actorSession.processID, otherSession.processID);
  await admin.query('CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions');
  assert.ok(await read(admin, 'SELECT extensions.pgtap_version() AS result'));
  await admin.query(`INSERT INTO auth.users(id,email)
    SELECT id, id || '@example.invalid' FROM unnest($1::uuid[]) id`, [[actor, other, outsider]]);
  await admin.query(`INSERT INTO public.game_systems(id,slug,name,owner_user_id,play_mode)
    VALUES ($1,'f0304-' || $1::uuid,'Pilot',$2,ARRAY['voice']),
           ($3,'f0304-' || $3::uuid,'Other system',$4,ARRAY['voice'])`, [system, actor, foreignSystem, outsider]);
  await admin.query(`INSERT INTO public.game_system_memberships(user_id,game_system_id,role)
    VALUES ($1,$2,'user') ON CONFLICT (user_id,game_system_id) DO NOTHING`, [other, system]);
  const definition = {
    version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
    resources: [{ key: 'energy', label: 'Energia', minimum: 0, initial: 8, maximum: 8, edit_mode: 'player', spend_amount: 3 }],
    actions: [{ key: 'strike', label: 'Golpe', requires_target: true, uses_per_rest: 1, resource_key: 'energy' },
      { key: 'wait', label: 'Aguardar' }],
  };
  assert.equal(await read(admin, 'SELECT private.is_valid_character_sheet_definition($1) AS result', [definition]), true);
  const invalid = structuredClone(definition);
  invalid.actions[0].requires_target = 'true';
  assert.equal(await read(admin, 'SELECT private.is_valid_character_sheet_definition($1) AS result', [invalid]), false);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES ($1,$2)', [system, definition]);
  await admin.query(`INSERT INTO public.characters(id,user_id,game_system_id,character_name,status)
    VALUES ($1,$2,$3,'Hero','active'), ($4,$5,$3,'Target','active'), ($6,$7,$8,'Outsider','active')`,
  [hero, actor, system, target, other, foreignCharacter, outsider, foreignSystem]);
  await authenticate(actorSession, actor);
  await authenticate(otherSession, outsider);
  const settings = { name: 'F03-04', max_players: 3 };
  const created = await voice(actorSession, 'create', hero, null, settings);
  assert.equal(created.status, 'ok');
  const table = created.table.chat.id;
  const foreignTable = (await voice(otherSession, 'create', foreignCharacter, null, settings, foreignSystem)).table.chat.id;
  await authenticate(otherSession, other);
  const joinActor = async () => assert.equal((await voice(actorSession, 'join', hero, table)).status, 'ok');
  const joinTarget = async () => assert.equal((await voice(otherSession, 'join', target, table)).status, 'ok');
  const leaveTarget = () => voice(otherSession, 'leave', target, table);
  await joinTarget();
  assert.equal((await execute(actorSession, randomUUID(), table, target)).status, 'target_unavailable');
  await joinActor();
  for (const [room, person] of [[null, null], [foreignTable, target], [table, foreignCharacter], [table, hero]]) {
    assert.equal((await execute(actorSession, randomUUID(), room, person)).status, 'target_unavailable');
  }
  await admin.query("INSERT INTO public.chat_user_permissions VALUES ($1,$2,false,false,false)", [table, actor]);
  assert.equal((await execute(actorSession, randomUUID(), table, target)).status, 'target_unavailable');
  await admin.query('DELETE FROM public.chat_user_permissions WHERE chat_id=$1 AND user_id=$2', [table, actor]);
  await admin.query("UPDATE public.characters SET status='archived' WHERE id=$1", [target]);
  assert.equal((await execute(actorSession, randomUUID(), table, target)).status, 'target_unavailable');
  await admin.query("UPDATE public.characters SET status='active' WHERE id=$1", [target]);

  const denied = randomUUID();
  const [left, refused] = await orderedRace(otherSession, actorSession, leaveTarget,
    () => execute(actorSession, denied, table, target));
  assert.equal(left.status, 'ok');
  assert.equal(refused.status, 'target_unavailable');
  assert.deepEqual(await state(), { balance: 8, spent: null, receipts: 0 });
  console.log('Departure first: refused with no debit, use or receipt.');

  await joinTarget();
  const receipt = randomUUID();
  const [accepted, departed] = await orderedRace(actorSession, otherSession,
    () => execute(actorSession, receipt, table, target), leaveTarget);
  assert.deepEqual(accepted, { status: 'ok', data: {
    action_key: 'strike', cost: 3, target: { character_id: target, character_name: 'Target' },
  } });
  assert.equal(departed.status, 'ok');
  assert.deepEqual(await state(), { balance: 5, spent: 1, receipts: 1 });

  await authenticate(otherSession, actor);
  const retransmit = (client) => execute(client, receipt, table, target);
  const retries = await orderedRace(actorSession, otherSession, () => retransmit(actorSession), () => retransmit(otherSession));
  assert.deepEqual(retries, [accepted, accepted]);
  assert.equal((await execute(actorSession, receipt, table, hero)).status, 'conflict');
  await authenticate(otherSession, other);
  await joinTarget();
  assert.equal((await execute(actorSession, randomUUID(), table, target)).status, 'uses_exhausted');
  assert.deepEqual(await state(), { balance: 5, spent: 1, receipts: 1 });
  const history = await read(actorSession, 'SELECT public.list_character_sheet_actions($1,$2) AS result', [system, hero]);
  assert.deepEqual(history.data.executions[0].target, accepted.data.target);
  const legacy = await read(actorSession, "SELECT public.execute_character_sheet_action($1,$2,'wait',$3) AS result", [system, hero, randomUUID()]);
  assert.deepEqual(legacy, { status: 'ok', data: { action_key: 'wait', cost: 0 } });
  console.log('Execution first: target recorded, departure completed, concurrent retries preserved the target and the single debit.');

  assert.equal((await read(actorSession, 'SELECT public.rest_character($1,$2,$3) AS result', [system, hero, randomUUID()])).status, 'ok');
  await authenticate(otherSession, actor);
  const [lastUse, exhausted] = await orderedRace(actorSession, otherSession,
    () => execute(actorSession, randomUUID(), table, target),
    () => execute(otherSession, randomUUID(), table, target));
  assert.deepEqual(lastUse, accepted);
  assert.equal(exhausted.status, 'uses_exhausted');
  assert.deepEqual(await state(), { balance: 2, spent: 1, receipts: 2 });
  console.log('Two different receipts competed for the last use; only one was executed and charged.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
