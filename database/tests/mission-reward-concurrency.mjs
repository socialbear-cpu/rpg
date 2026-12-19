import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';

const source = process.env.RPG_TEST_PG_MODULE;
const database = process.env.RPG_TEST_DATABASE;
if (!source || !/^rpg_phase3_tests_f0902_(clean|upgrade)(_[0-9]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F09-02 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(process.env.RPG_TEST_PG_PORT), user: 'postgres', database,
}));
const [admin, first, second] = clients;
const [owner, system, character] = Array.from({ length: 3 }, randomUUID);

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
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES ($1,'reward-concurrent','Reward concurrency',$2)", [system, owner]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES ($1,$2)', [system, {
    version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
    rule_events: [{ key: 'signal', label: 'Signal' }],
  }]);
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES ($1,$2,$3,'Reward hero')",
    [character, owner, system]);
  await Promise.all([first, second].map(authenticate));

  async function createMission(mode) {
    const { id } = await call(first, 'public.save_system_mission($1,$2)', [system, {
      id: null, expected_revision: 0, title: 'Reward on signal', description: '', kind: 'side',
      participation: 'individual', visibility: 'members', active: true, deadline: null, image_url: null,
      location_id: null, npc_id: null, minimum_level: null, dependencies: [],
      objectives: [{ title: 'Signal', source: 'rule_event', key: 'signal', required: 1, targeted: false }],
    }]);
    assert.equal((await call(first, 'public.configure_mission_rewards($1,$2,$3)', [system, id, {
      completion_mode: mode, expected_revision: 1,
      plan: { item_id: null, quantity: 0, currency_amount: 2.75, xp_source_id: null, ability_key: null },
    }])).status, 'ok');
    const run = await call(first, "public.transition_system_mission($1,'accept',$2,$3)", [system, id, character]);
    return { id, run: run.run_id };
  }

  const manual = await createMission('approval');
  const fire = () => call(first, "public.emit_character_rule_event($1,$2,'signal',$3)", [system, character, randomUUID()]);
  assert.equal((await fire()).status, 'ok');
  const approve = (client, mission) => call(client, "public.transition_system_mission($1,'complete',$2,NULL,$3,2)",
    [system, mission.id, mission.run]);

  await first.query('BEGIN');
  const receipt = await approve(first, manual);
  assert.equal(receipt.state, 'completed');
  const inFlight = approve(second, manual).then(result => ({ result }), error => ({ error }));
  try {
    const deadline = Date.now() + 4000;
    while (!(await call(admin, '$1::integer = ANY(pg_blocking_pids($2))', [first.processID, second.processID]))) {
      assert.ok(Date.now() < deadline, 'Second approval must wait for the first transaction');
      await setTimeout(30);
    }
  } finally {
    await first.query('COMMIT');
  }
  const outcome = await inFlight;
  if (outcome.error) throw outcome.error;
  assert.deepEqual(outcome.result, receipt);
  assert.equal(await call(admin, '(SELECT count(*)::integer FROM private.mission_reward_grants WHERE run_id=$1)', [manual.run]), 1);

  const automatic = await createMission('automatic');
  await second.query('BEGIN');
  try {
    await second.query('SELECT id FROM public.game_systems WHERE id=$1 FOR SHARE', [system]);
    assert.equal((await fire()).status, 'ok');
    const snapshot = await call(first, 'public.read_system_missions($1,$2)', [system, character]);
    const blocked = snapshot.runs.find(run => run.id === automatic.run);
    assert.equal(blocked.state, 'awaiting_review');
    assert.equal(blocked.reward_blocked, true);
    assert.equal(blocked.reward_grants.length, 0);
  } finally {
    await second.query('ROLLBACK');
  }
  assert.equal((await approve(first, automatic)).state, 'completed');
  assert.equal(await call(admin, '(SELECT balance::text FROM public.character_wallets WHERE character_id=$1)', [character]), '5.50');
  assert.equal(await call(admin, "(SELECT count(*)::integer FROM public.character_currency_ledger WHERE character_id=$1 AND source_type='mission_reward')",
    [character]), 2);
  console.log('Concurrent approval credited once. Contended automatic completion retained progress and paid once after retry.');
} finally {
  await Promise.allSettled(clients.map(client => client.end()));
}
