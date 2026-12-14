import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const source = process.env.RPG_TEST_PG_MODULE;
const database = process.env.RPG_TEST_DATABASE;
if (!source || !/^rpg_phase5_tests_sheet_resources(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable sheet resource test database and a local PostgreSQL client.');
}

const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: 55439, user: 'postgres', database,
}));
const [admin, firstSession, secondSession] = clients;
const [user, system, character] = Array.from({ length: 3 }, randomUUID);

async function authenticate(client) {
  await client.query('SET ROLE authenticated');
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false),
    set_config('request.jwt.claims', jsonb_build_object('sub', $1::text, 'role', 'authenticated', 'aal', 'aal2')::text, false)`,
  [user]);
}

async function update(client, value) {
  const { rows } = await client.query(
    "SELECT public.character_resource_state($1, $2, 'energy', $3, 1) AS result", [system, character, value],
  );
  return rows[0].result.status;
}

try {
  await Promise.all(clients.map((client) => client.connect()));
  await admin.query('INSERT INTO auth.users(id, email) VALUES ($1, $1::uuid::text || $2)',
    [user, '@example.invalid']);
  await admin.query("INSERT INTO public.game_systems(id, slug, name, owner_user_id) VALUES ($1, 'resources-' || $1::uuid::text, 'Resource concurrency', $2)", [system, user]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES ($1, $2)', [
    system, { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [{
      key: 'energy_total', label: 'Total de energia', type: 'number', required: true, position: 0, width: 'full', show_on_card: false,
      formula: { kind: 'resource', key: 'energy', reference: 'resource_current' },
    }] }],
      resources: [{ key: 'energy', label: 'Energia', minimum: 0, initial: 5, maximum: 10, edit_mode: 'player', spend_amount: 3 }] },
  ]);
  await admin.query("INSERT INTO public.characters(id, user_id, game_system_id, character_name) VALUES ($1, $2, $3, 'Concurrent hero')",
    [character, user, system]);
  await Promise.all([authenticate(firstSession), authenticate(secondSession)]);

  const values = [7, 8];
  const results = await Promise.all([update(firstSession, values[0]), update(secondSession, values[1])]);
  assert.deepEqual([...results].sort(), ['conflict', 'ok']);
  const { rows } = await admin.query(`SELECT state.current_value, history.previous_value, history.current_value AS recorded,
      state.revision::integer, history.revision::integer AS recorded_revision
    FROM private.character_resources state
    JOIN private.character_resource_history history USING (character_id, resource_key)
    WHERE state.character_id = $1`, [character]);
  const winner = values[results.indexOf('ok')];
  assert.deepEqual(rows, [{ current_value: winner, previous_value: 5, recorded: winner, revision: 2, recorded_revision: 2 }]);
  console.log('Concurrent writes accepted only one revision and recorded exactly one change.');

  const spending = await Promise.all([firstSession, secondSession].map((client) => client.query(
    "SELECT public.character_resource_action($1, $2, 'energy', 'spend', 2) AS result", [system, character],
  )));
  assert.deepEqual(spending.map(({ rows }) => rows[0].result.status).sort(), ['conflict', 'ok']);
  const { rows: spent } = await admin.query(`SELECT previous_value, current_value, operation
    FROM private.character_resource_history WHERE character_id = $1 AND revision = 3`, [character]);
  assert.deepEqual(spent, [{ previous_value: winner, current_value: winner - 3, operation: 'spend' }]);
  const { rows: saved } = await admin.query('SELECT attributes FROM public.characters WHERE id = $1', [character]);
  assert.deepEqual(saved, [{ attributes: { energy_total: winner - 3 } }]);
  console.log('Concurrent configured spends consumed points exactly once.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
