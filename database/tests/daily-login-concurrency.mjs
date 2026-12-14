import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const source = process.env.RPG_TEST_PG_MODULE;
const database = process.env.RPG_TEST_DATABASE;
if (!source || !/^rpg_phase5_tests_bifrost(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable Bifrost PostgreSQL test database and the local pg client.');
}

const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: 55439, user: 'postgres', database,
}));
const [admin, playerSession, secondSession] = clients;
const [owner, player, outsider, system, hero, secondHero, otherHero] = Array.from({ length: 7 }, randomUUID);

async function authenticate(client, user) {
  await client.query('SET ROLE authenticated');
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false),
    set_config('request.jwt.claims', jsonb_build_object('sub', $1::text, 'role', 'authenticated', 'aal', 'aal2')::text, false)`,
  [user]);
}

async function claim(client, character) {
  const { rows: [{ reward }] } = await client.query(
    'SELECT public.claim_daily_login_reward($1, $2) AS reward', [system, character],
  );
  return reward;
}

try {
  await Promise.all(clients.map((client) => client.connect()));
  await admin.query(`INSERT INTO auth.users (id, email) VALUES
    ($1, $1::uuid::text || '@example.invalid'), ($2, $2::uuid::text || '@example.invalid'), ($3, $3::uuid::text || '@example.invalid')`,
  [owner, player, outsider]);
  await admin.query(`INSERT INTO public.game_systems (id, slug, name, owner_user_id, daily_login_timezone, daily_login_rewards_enabled)
    VALUES ($1, 'daily-' || $1::uuid::text, 'Daily reward concurrency', $2, 'UTC', true)`, [system, owner]);
  await admin.query(`INSERT INTO public.daily_login_rewards (game_system_id, weekday, item_id, quantity, currency_amount)
    SELECT $1, weekday, NULL, 0, 5 FROM generate_series(1, 7) weekday`, [system]);
  await admin.query(`INSERT INTO public.characters (id, user_id, game_system_id, character_name) VALUES
    ($1, $4, $6, 'First hero'), ($2, $4, $6, 'Second hero'), ($3, $5, $6, 'Other player')`,
  [hero, secondHero, otherHero, player, outsider, system]);
  await Promise.all([authenticate(playerSession, player), authenticate(secondSession, player)]);

  const claims = await Promise.all([claim(playerSession, hero), claim(secondSession, hero)]);
  assert.deepEqual(claims.map(({ status }) => status).sort(), ['already_claimed', 'claimed']);
  const granted = claims.find(({ status }) => status === 'claimed');
  assert.equal(granted.item_id, null);
  assert.equal(granted.quantity, 0);
  assert.equal(granted.currency_awarded, 5);
  assert.equal((await claim(playerSession, otherHero)).status, 'invalid_character');
  assert.equal((await claim(playerSession, secondHero)).status, 'claimed');

  const { rows } = await admin.query(`SELECT
    (SELECT balance::text FROM public.character_wallets WHERE character_id = $1) AS balance,
    (SELECT count(*)::integer FROM public.daily_login_claims WHERE character_id = $1) AS claims,
    (SELECT count(*)::integer FROM public.character_inventory WHERE character_id = $1) AS items`, [hero]);
  assert.equal(Number(rows[0].balance), 5);
  assert.equal(rows[0].claims, 1);
  assert.equal(rows[0].items, 0);
  console.log('Concurrent monetary reward claims credited each eligible character once.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
