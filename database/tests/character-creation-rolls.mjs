import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseSheetExpression } from '../../packages/contracts/dist/sheet-expressions.js';

const { RPG_TEST_DATABASE: database, RPG_TEST_PG_MODULE: module, RPG_TEST_PG_PORT: port = '55439' } = process.env;
if (!module || !/^rpg_phase5_tests_creation_rolls(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable creation-roll test database.');
}
const { default: pg } = await import(pathToFileURL(module).href);
const clients = Array.from({ length: 4 }, () => new pg.Client({ host: '127.0.0.1', port: Number(port), database, user: 'postgres' }));
const [admin, player, parallel, other] = clients;
const [owner, guest, outsider, system, otherSystem] = Array.from({ length: 5 }, randomUUID);
const field = (key, position, shape = {}) => ({ key, position, label: key, width: 'full', required: true, show_on_card: false, type: 'number', ...shape });
const formula = parseSheetExpression('high + if(selected(ancestry, "elf"), 2, 0) + if(selected(talents, "climb"), 3, 0) - if(selected(talents, "lore"), 1, 0)');
const definition = {
  version: 1, steps: [{ key: 'identity', label: 'Ficha', position: 0, components: [
    field('high', 0), field('low', 1), field('simple', 2), field('final', 3, { formula }),
    field('ancestry', 4, { type: 'single_select', presentation: 'select', options: [{ value: 'elf', label: 'Elfo' }, { value: 'human', label: 'Humano' }] }),
    field('talents', 5, { type: 'single_select', presentation: 'select', selection_mode: 'multiple',
      options: [{ value: 'climb', label: 'Escalada' }, { value: 'lore', label: 'Saber' }] }),
  ] }],
  creation: { rolls: [
    { field_key: 'high', result_key: 'final', quantity: 4, faces: 6, modifier: 2, keep: { mode: 'highest', count: 3 }, attempts: 1, minimum: 5, maximum: 25 },
    { field_key: 'low', quantity: 3, faces: 8, modifier: -1, keep: { mode: 'lowest', count: 2 }, attempts: 1 },
    { field_key: 'simple', quantity: 1, faces: 4, modifier: 0, attempts: 1, bonuses: [
      { field_key: 'ancestry', option: 'elf', amount: 3 },
      { field_key: 'talents', option: 'lore', amount: -1 },
    ] },
  ] },
};
const scalar = async (client, sql, values) => (await client.query(`SELECT ${sql} AS value`, values)).rows[0].value;
const valid = (value) => scalar(admin, 'private.is_valid_character_sheet_definition($1)', [value]);
const clone = () => structuredClone(definition);
const getDraft = (client, publication, scope = system) => scalar(client, 'public.get_creation_roll_draft($1,$2)', [scope, publication]);
const roll = (client, draft, revision, key, request = randomUUID(), scope = system) =>
  scalar(client, 'public.roll_creation_attribute($1,$2,$3,$4,$5)', [scope, draft, revision, key, request]);
const submit = (client, answers, receipt) => scalar(client, 'public.create_sheet_character($1,$2,$3,NULL,$4)', [system, 'Heroína', answers, receipt]);

async function authenticate(client, user) {
  await client.query('SET ROLE authenticated');
  await client.query("SELECT set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims','{\"role\":\"authenticated\",\"aal\":\"aal2\"}',false)", [user]);
}

try {
  await Promise.all(clients.map((client) => client.connect()));
  assert.equal(await valid(definition), true);
  for (const mismatch of [{ amount: 101 }, { field_key: 'high' }, { option: 'missing' }]) {
    const invalid = clone();
    Object.assign(invalid.creation.rolls[2].bonuses[0], mismatch);
    assert.equal(await valid(invalid), false);
  }
  const duplicate = clone();
  duplicate.creation.rolls[2].bonuses.push(duplicate.creation.rolls[2].bonuses[0]);
  assert.equal(await valid(duplicate), false);
  const badReference = clone();
  badReference.creation.rolls[0].result_key = 'missing';
  assert.equal(await valid(badReference), false);
  const cycle = clone();
  cycle.steps[0].components[3].formula = parseSheetExpression('high + final');
  assert.equal(await valid(cycle), false);
  const keepTooMany = clone();
  keepTooMany.creation.rolls[0].keep.count = 5;
  assert.equal(await valid(keepTooMany), false);
  for (const user of [owner, guest, outsider]) await admin.query('INSERT INTO auth.users(id,email) VALUES($1,$2)', [user, user + '@example.invalid']);
  for (const scope of [system, otherSystem]) {
    await admin.query('INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES($1,$2,$3,$4)', [scope, 'rolls-' + scope, 'Rolagens', owner]);
    await admin.query('INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES($1,$2,\'user\'),($3,$2,\'user\')', [guest, scope, outsider]);
    await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES($1,$2)', [scope, definition]);
  }
  await Promise.all([authenticate(player, guest), authenticate(parallel, guest), authenticate(other, outsider)]);
  const created = await scalar(player, "public.create_game_system_with_metadata('Atributos',NULL,$1,ARRAY['text'],ARRAY[]::text[])", [definition]);
  const initial = await scalar(player, 'public.get_current_character_sheet($1)', [created.system.id]);
  assert.deepEqual(initial.definition.creation.rolls, definition.creation.rolls);
  const { publication_id: publication } = await scalar(player, 'public.get_current_character_sheet($1)', [system]);
  const { draft_id: draft } = await getDraft(player, publication);
  await assert.rejects(roll(other, draft, 0, 'high'), { code: 'P0002' });
  await assert.rejects(roll(player, draft, 0, 'high', randomUUID(), otherSystem), { code: 'P0002' });
  await assert.rejects(getDraft(player, publication, otherSystem), { code: 'P1390' });
  const request = randomUUID();
  const simultaneous = await Promise.allSettled([roll(player, draft, 0, 'high', request), roll(parallel, draft, 0, 'high')]);
  const drawn = simultaneous.find(({ status }) => status === 'fulfilled').value;
  assert.equal(simultaneous.find(({ status }) => status === 'rejected').reason.code, 'P1390');
  assert.deepEqual(drawn.result.kept, [...drawn.result.rolls].sort((a, b) => b - a).slice(0, 3));
  assert.equal(drawn.result.total, drawn.result.kept.reduce((sum, die) => sum + die, 2));
  assert.deepEqual(await roll(player, draft, 0, 'high', request).catch(({ code }) => code),
    simultaneous[0].status === 'fulfilled' ? drawn : 'P1390');
  const snapshot = await getDraft(parallel, publication);
  assert.equal(snapshot.draft_id, draft);
  assert.deepEqual(snapshot.results.high, drawn.result);
  await assert.rejects(roll(player, draft, 1, 'high'), { code: 'P1390' });
  const low = await roll(player, draft, 1, 'low');
  assert.deepEqual(low.result.kept, [...low.result.rolls].sort((a, b) => a - b).slice(0, 2));
  assert.equal(low.result.total, low.result.kept.reduce((sum, die) => sum + die, -1));
  const simpleRequest = randomUUID();
  const simple = await roll(player, draft, 2, 'simple', simpleRequest);
  assert.deepEqual(await roll(parallel, draft, 2, 'simple', simpleRequest), simple);
  assert.deepEqual(simple.result.rolls, [simple.result.total]);
  const receipt = { draft_id: draft, revision: 3, request_id: randomUUID() };
  const answers = { ancestry: 'elf', talents: ['climb', 'lore'] };
  await assert.rejects(submit(player, { ...answers, high: 999 }, receipt), { code: '22023' });
  await assert.rejects(submit(player, answers, null), { code: 'P1390' });
  await assert.rejects(submit(player, answers, { ...receipt, revision: 2 }), { code: 'P1390' });
  const { character } = await submit(player, answers, receipt);
  assert.equal(character.attributes.final, drawn.result.total + 4);
  assert.equal(character.attributes.high, drawn.result.total);
  assert.equal(character.attributes.simple, simple.result.total + 2);
  assert.deepEqual(await submit(parallel, answers, receipt), { character });
  const human = await submit(player, { ...answers, ancestry: 'human' }, { ...receipt, request_id: randomUUID() });
  assert.equal(human.character.attributes.final, drawn.result.total + 2);
  assert.equal(human.character.attributes.high, character.attributes.high);
  assert.equal(human.character.attributes.simple, simple.result.total - 1);
  const record = await scalar(player, 'public.get_character_sheet_record($1,$2)', [system, character.id]);
  assert.deepEqual(record.character.attributes, character.attributes);
  assert.equal((await getDraft(player, publication)).revision, 3);
  console.log('Creation roll validation, dice, isolation, concurrency, replay and persistence passed.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
