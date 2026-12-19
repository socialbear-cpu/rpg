import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';

const source = process.env.RPG_TEST_PG_MODULE;
const database = process.env.RPG_TEST_DATABASE;
if (!source || !/^rpg_phase3_tests_f0801_(clean|upgrade)(_[0-9]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F08-01 database and a local PostgreSQL client.');
}

const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(process.env.RPG_TEST_PG_PORT), user: 'postgres', database,
}));
const [admin, first, second] = clients;
const [user, system, character, entry, origin, firstId, secondId] = [1, 2, 3, 4, 5, 6, 7].map(
  suffix => '89000000-0000-4000-8000-00000000000' + suffix,
);

async function seed() {
  await admin.query("INSERT INTO auth.users(id, email) VALUES ($1, 'wallet-concurrency@example.test')", [user]);
  await admin.query(`INSERT INTO public.game_systems(id, slug, name, owner_user_id, currency_name)
    VALUES ($1,'currency-concurrency','Concurrent Wallet',$2,$3)`,
  [system, user, ' '.repeat(81) + 'Credits']);
  await admin.query("INSERT INTO public.characters(id, user_id, game_system_id, character_name) VALUES ($1,$2,$3,'Concurrent Trader')", [character, user, system]);
  await admin.query('UPDATE public.character_wallets SET balance=10 WHERE character_id=$1', [character]);
  await admin.query(`INSERT INTO public.character_currency_ledger(
      id, character_id, game_system_id, amount, balance_after, source_type, source_id, currency_name_snapshot, created_at
    ) VALUES ($1,$2,$3,10,10,'daily_login',$4,'Original Credits','2020-01-02T00:00:00Z')`, [entry, character, system, origin]);
}

async function authenticate(client) {
  await client.connect();
  await client.query('SET ROLE authenticated');
  await client.query("SELECT set_config('request.jwt.claims', jsonb_build_object('sub', $1::text, 'role', 'authenticated', 'aal', 'aal2')::text, false)", [user]);
  await client.query("SET statement_timeout = '8s'");
}

async function call(client, query, params) {
  return (await client.query('SELECT ' + query + ' AS result', params)).rows[0].result;
}

try {
  await admin.connect();
  if (process.argv.includes('--before-migration')) {
    assert.ok(database.includes('_upgrade'));
    await seed();
    console.log('Legacy balance and receipt seeded before migration 128.');
  } else {
    if (database.includes('_clean')) await seed();
    await Promise.all([authenticate(first), authenticate(second)]);
    const readWallet = client => call(client, 'public.read_system_currencies($1,$2)', [system, character]);
    const initial = await readWallet(first);
    const primary = initial.currencies[0].id;
    assert.equal(initial.currencies[0].balance, '10');
    assert.equal(initial.currencies[0].name, ' '.repeat(81) + 'Credits');
    assert.deepEqual(initial.entries, [{
      id: entry, currency_id: primary, amount: '10', balance_after: '10', source_type: 'daily_login',
      source_id: origin, currency_name_snapshot: 'Original Credits', item_name_snapshot: null,
      created_at: initial.entries[0].created_at,
    }]);
    assert.equal(new Date(initial.entries[0].created_at).toISOString(), '2020-01-02T00:00:00.000Z');
    const config = (type, input) => call(first, 'public.configure_system_currency($1,$2,$3)', [system, type, input]);
    assert.equal((await config('currency', {
      code: 'ruby', name: 'Ruby', symbol: 'R', image_url: null, precision: 3, active: true, expected_revision: 0,
    })).status, 'ok');
    const ruby = (await readWallet(first)).currencies[1].id;
    assert.equal((await config('rate', {
      from_currency_id: primary, to_currency_id: ruby, rate: '0.1234', active: true, expected_revision: 0,
    })).status, 'ok');

    const input = { from_currency_id: primary, to_currency_id: ruby, rate_revision: 1, amount: '8' };
    const exchange = (session, request_id) => call(session, 'public.exchange_character_currency($1,$2,$3)',
      [system, character, { ...input, request_id }]);
    await first.query('BEGIN');
    const winner = await exchange(first, firstId);
    assert.equal(winner.status, 'exchanged');
    const pending = exchange(second, secondId).then(result => ({ result }), error => ({ error }));
    try {
      const deadline = Date.now() + 4000;
      while (!(await call(admin, '$1::integer = ANY(pg_blocking_pids($2))', [first.processID, second.processID]))) {
        assert.ok(Date.now() < deadline, 'Second conversion should wait on the first wallet transaction');
        await setTimeout(30);
      }
    } finally {
      await first.query('COMMIT');
    }
    const loser = await pending;
    if (loser.error) throw loser.error;
    assert.equal(loser.result.status, 'insufficient_funds');
    assert.deepEqual(await exchange(second, firstId), winner);

    const finalWallet = await readWallet(second);
    assert.deepEqual(finalWallet.currencies.map(currency => currency.balance), ['2', '0.987']);
    assert.deepEqual(finalWallet.entries.map(movement => movement.amount).sort(), ['-8', '0.987', '10']);
    console.log('Preserved legacy receipt and exact balances. Observed wallet lock, refused competing debit and replayed the winner.');
  }
} finally {
  await Promise.allSettled(clients.map(client => client.end()));
}
