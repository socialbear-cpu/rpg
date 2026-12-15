import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';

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
  await admin.query("INSERT INTO public.game_systems(id, slug, name, owner_user_id, play_mode) VALUES ($1, 'resources-' || $1::uuid::text, 'Resource concurrency', $2, ARRAY['text','voice'])", [system, user]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id, definition) VALUES ($1, $2)', [
    system, { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [{
      key: 'energy_total', label: 'Total de energia', type: 'number', required: true, position: 0, width: 'full', show_on_card: false,
      formula: {
        kind: 'binary', operator: '+',
        left: { kind: 'resource', key: 'energy', reference: 'resource_current' },
        right: {
          kind: 'binary', operator: '+',
          left: { kind: 'progression', reference: 'progression_xp' },
          right: { kind: 'condition', key: 'inspired' },
        },
      },
    }, { key: 'strength', label: 'Força', type: 'number', required: false, position: 1, width: 'full', show_on_card: false }] }],
      resources: [{ key: 'energy', label: 'Energia', minimum: 0, initial: 5, maximum: 10, edit_mode: 'player',
        spend_amount: 3, rest_recovery: { mode: 'fixed', amount: 2 } }],
      actions: [{ key: 'dash', label: 'Investida', resource_key: 'energy', uses_per_rest: 1,
        roll: { faces: 20, quantity: 3, modifier: 2, attribute_key: 'strength',
          keep: { mode: 'highest', count: 2 }, reroll: { direction: 'at_or_below', threshold: 20 },
          critical: { success_at_or_above: 1 }, difficulty: 1, outcome_effects: { success: 'resolved' } } },
        { key: 'observe', label: 'Observar', uses_per_rest: 1 }],
      effects: [{ key: 'inspired', label: 'Inspirado', duration_minutes: 1 },
        { key: 'momentum', label: 'Impulso', activate_on: 'level_up' },
        { key: 'depleted', label: 'Exaustão', activate_on: {
          event: 'resource_threshold', resource_key: 'energy', direction: 'at_or_below', threshold: 5,
        } },
        { key: 'strained', label: 'Esforço', activate_on: {
          event: 'attribute_threshold', attribute_key: 'strength', direction: 'at_or_below', threshold: 5,
        } },
        { key: 'rested', label: 'Descansado', duration_minutes: 5, activate_on: 'rest' },
        { key: 'resolved', label: 'Resoluto' }] },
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
  const { rows: triggeredBySpend } = await admin.query(`
    SELECT active, revision::integer FROM private.character_effect_states
    WHERE character_id = $1 AND effect_key = 'depleted'`, [character]);
  assert.deepEqual(triggeredBySpend, [{ active: true, revision: 1 }]);
  const { rows: saved } = await admin.query('SELECT attributes FROM public.characters WHERE id = $1', [character]);
  assert.deepEqual(saved, [{ attributes: { energy_total: winner - 3 } }]);
  console.log('Concurrent configured spends consumed points exactly once.');
  console.log('Concurrent spends activated the resource threshold condition only once.');

  const effects = await Promise.all([firstSession, secondSession].map((client) => client.query(
    "SELECT public.character_effect_state($1, $2, 'inspired', true, 0) AS result", [system, character],
  )));
  assert.deepEqual(effects.map(({ rows }) => rows[0].result.status).sort(), ['conflict', 'ok']);
  const { rows: applied } = await admin.query(`
    SELECT state.active, state.revision::integer, character.attributes
    FROM private.character_effect_states state JOIN public.characters character ON character.id = state.character_id
    WHERE state.character_id = $1 AND state.effect_key = 'inspired'`, [character]);
  assert.deepEqual(applied, [{ active: true, revision: 1, attributes: { energy_total: winner - 3 + 1 } }]);
  console.log('Concurrent effect applications advanced one revision and recalculated once.');

  const { rows: [{ id: sourceId }] } = await admin.query(`
    UPDATE public.game_system_xp_sources SET award_amount = 60, is_enabled = true
    WHERE game_system_id = $1 AND source_type = 'mission' RETURNING id`, [system]);
  await Promise.all([firstSession, secondSession].map((client) => client.query('RESET ROLE')));
  const credit = (client, eventKey) =>
    client.query('SELECT private.grant_character_xp($1, $2, $3) AS amount', [character, sourceId, eventKey]);

  await firstSession.query('BEGIN');
  await secondSession.query("SET statement_timeout = '8s'");
  assert.equal((await credit(firstSession, 'first-xp')).rows[0].amount, 60);
  const secondCredit = credit(secondSession, 'second-xp').then(
    ({ rows: [result] }) => result,
    (error) => ({ error }),
  );
  let waiting = false;
  try {
    const deadline = Date.now() + 4000;
    while (!waiting && Date.now() < deadline) {
      const { rows: [status] } = await admin.query('SELECT $1 = ANY(pg_blocking_pids($2)) AS waiting',
        [firstSession.processID, secondSession.processID]);
      waiting = status.waiting;
      if (!waiting) await setTimeout(25);
    }
  } finally {
    await firstSession.query('COMMIT');
  }
  assert.equal(waiting, true, 'Second credit must wait for the first character update');
  assert.deepEqual(await secondCredit, { amount: 60 });
  const { rows: [afterCredits] } = await admin.query(`
    SELECT attributes, (SELECT sum(amount)::integer FROM public.character_xp_ledger WHERE character_id = $1) AS xp
    FROM public.characters WHERE id = $1`, [character]);
  assert.deepEqual(afterCredits, { attributes: { energy_total: winner - 3 + 1 + 120 }, xp: 120 });
  const { rows: triggered } = await admin.query(`
    SELECT active, revision::integer FROM private.character_effect_states
    WHERE character_id = $1 AND effect_key = 'momentum'`, [character]);
  assert.deepEqual(triggered, [{ active: true, revision: 1 }]);
  console.log('Concurrent XP credits persisted both ledger entries and recalculated from the complete total.');
  console.log('The same credits activated the level-up condition only once.');

  await admin.query(`UPDATE private.character_effect_states SET expires_at = clock_timestamp() - interval '1 second'
    WHERE character_id = $1 AND effect_key = 'inspired'`, [character]);
  await Promise.all([authenticate(firstSession), authenticate(secondSession)]);
  const expiryReads = await Promise.all([firstSession, secondSession].map((client) => client.query(
    'SELECT public.character_effect_state($1, $2) AS result', [system, character],
  )));
  for (const { rows: [{ result }] } of expiryReads) {
    assert.equal(result.data.effects[0].active, false);
    assert.equal(result.data.effects[0].revision, 2);
  }
  const { rows: [afterExpiry] } = await admin.query('SELECT attributes FROM public.characters WHERE id = $1', [character]);
  assert.deepEqual(afterExpiry, { attributes: { energy_total: winner - 3 + 120 } });
  console.log('Concurrent reads recognized one expiration revision and the same updated attribute.');

  const { rows: [{ revision: sheetRevision }] } = await admin.query(`
    UPDATE public.characters SET attributes = jsonb_set(attributes, '{strength}', '10'::jsonb)
    WHERE id = $1 RETURNING sheet_revision::integer AS revision`, [character]);
  const edits = await Promise.all([firstSession, secondSession].map((client, index) => client.query(
    "SELECT public.set_character_base_attribute($1, $2, 'strength', $3, $4) AS result",
    [system, character, index + 3, sheetRevision],
  )));
  assert.deepEqual(edits.map(({ rows }) => rows[0].result.status).sort(), ['conflict', 'ok']);
  const winningAttribute = edits.findIndex(({ rows }) => rows[0].result.status === 'ok') + 3;
  const { rows: attributeRows } = await admin.query(`
    SELECT state.active, state.revision::integer, (character.attributes->>'strength')::integer AS strength,
        character.sheet_revision::integer
    FROM private.character_effect_states state JOIN public.characters character ON character.id = state.character_id
    WHERE state.character_id = $1 AND state.effect_key = 'strained'`, [character]);
  assert.deepEqual(attributeRows, [{ active: true, revision: 1, strength: winningAttribute, sheet_revision: sheetRevision + 1 }]);
  console.log('Concurrent attribute edits saved one base value and triggered one condition.');

  const requestId = randomUUID();
  const rests = await Promise.all([firstSession, secondSession].map((client) => client.query(
    'SELECT public.rest_character($1, $2, $3) AS result', [system, character, requestId],
  )));
  for (const { rows: [{ result }] } of rests) {
    assert.deepEqual(result, { status: 'ok', data: { applied: true, resources_recovered: 1, actions_restored: 0 } });
  }
  const { rows: restRows } = await admin.query(`
    SELECT state.active, state.revision::integer, receipt.applied
    FROM private.character_effect_states state JOIN private.character_rest_requests receipt USING (character_id)
    WHERE state.character_id = $1 AND state.effect_key = 'rested'`, [character]);
  assert.deepEqual(restRows, [{ active: true, revision: 1, applied: true }]);
  const { rows: recovered } = await admin.query(`
    SELECT previous_value, current_value, actor_user_id FROM private.character_resource_history
    WHERE character_id = $1 AND operation = 'rest'`, [character]);
  assert.deepEqual(recovered, [{ previous_value: winner - 3, current_value: winner - 1, actor_user_id: user }]);
  console.log('Concurrent rest retries returned the same result, recovered the resource and applied the condition once.');

  const actionId = randomUUID();
  const executions = await Promise.all([firstSession, secondSession].map((client) => client.query(
    "SELECT public.execute_character_sheet_action($1, $2, 'dash', $3) AS result", [system, character, actionId],
  )));
  const [execution, replay] = executions.map(({ rows }) => rows[0].result);
  assert.deepEqual(replay, execution);
  const { roll } = execution.data;
  assert.deepEqual(execution, { status: 'ok', data: { action_key: 'dash', cost: 3, roll } });
  assert.equal(roll.rolls.length, 3);
  assert.equal(roll.attribute_modifier, winningAttribute);
  assert.equal(roll.replacements.length, 3);
  assert.ok(roll.replacements.every((value) => Number.isInteger(value) && value >= 1 && value <= 20));
  assert.deepEqual(roll.kept, [...roll.replacements].sort((a, b) => b - a).slice(0, 2));
  assert.equal(roll.total, roll.kept.reduce((sum, value) => sum + value, 2) + winningAttribute);
  assert.equal(roll.critical_result, 'success');
  assert.equal(roll.outcome, 'success');
  assert.equal(roll.applied_effect_key, 'resolved');
  const { rows: [actionState] } = await admin.query(`
    SELECT state.current_value, (SELECT count(*)::integer FROM private.character_sheet_action_executions
        WHERE character_id = $1) AS execution_count
    FROM private.character_resources state WHERE state.character_id = $1 AND state.resource_key = 'energy'`, [character]);
  assert.deepEqual(actionState, { current_value: winner - 4, execution_count: 1 });
  const { rows: [resolved] } = await admin.query(`
    SELECT active, revision::integer FROM private.character_effect_states
    WHERE character_id = $1 AND effect_key = 'resolved'`, [character]);
  assert.deepEqual(resolved, { active: true, revision: 1 });
  const attempts = await Promise.all([firstSession, secondSession].map((client) => client.query(
    "SELECT public.execute_character_sheet_action($1, $2, 'observe', $3) AS result", [system, character, randomUUID()],
  )));
  assert.deepEqual(attempts.map(({ rows }) => rows[0].result.status).sort(), ['ok', 'uses_exhausted']);
  const { rows: [used] } = await admin.query(`
    SELECT count(*)::integer AS count FROM private.character_action_uses WHERE character_id = $1 AND spent = 1`, [character]);
  assert.deepEqual(used, { count: 2 });
  console.log('Concurrent retries paid the configured cost and applied the outcome condition once.');

  const { rows: [{ result: voiceTable }] } = await firstSession.query(
    `SELECT public.voice_lobby('create', $1, $2, NULL, '{"name":"Mesa concorrente","max_players":4}') AS result`,
    [system, character],
  );
  assert.equal(voiceTable.status, 'ok');
  const tableId = voiceTable.table.chat.id;
  assert.equal((await firstSession.query("SELECT public.voice_lobby('join', $1, $2, $3) AS result",
    [system, character, tableId])).rows[0].result.status, 'ok');
  const shares = await Promise.all([firstSession, secondSession].map((client) => client.query(
    'SELECT public.share_character_action_roll($1, $2, $3, $4) AS result', [system, character, tableId, actionId],
  )));
  const [firstShare, secondShare] = shares.map(({ rows }) => rows[0].result);
  assert.equal(firstShare.status, 'ok');
  assert.deepEqual(secondShare, firstShare);
  const { rows: [post] } = await admin.query('SELECT count(*)::integer, min(content) AS content FROM public.messages WHERE chat_id = $1', [tableId]);
  assert.equal(post.count, 1);
  assert.ok(post.content.includes(`Total ${roll.total}`));
  assert.ok(post.content.includes('Sucesso (dificuldade 1)'));
  console.log('Concurrent shares posted one message with the saved roll.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
