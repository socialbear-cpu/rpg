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
    field('class', 6, { type: 'single_select', presentation: 'select', options: [{ label: 'Mago' }, { label: 'Guerreiro' }] }),
    field('talents', 5, { type: 'single_select', presentation: 'select', selection_mode: 'multiple',
      options: [{ value: 'climb', label: 'Escalada' }, { value: 'lore', label: 'Saber' }] }),
  ] }],
  resources: [{ key: 'life', label: 'Vida', minimum: 0, initial: 13, maximum: 13, edit_mode: 'player',
    maximum_formula: parseSheetExpression('simple') }],
  creation: { rolls: [
    { field_key: 'high', result_key: 'final', quantity: 4, faces: 6, modifier: 2, keep: { mode: 'highest', count: 3 }, attempts: 1, minimum: 5, maximum: 25 },
    { field_key: 'low', quantity: 3, faces: 8, modifier: -1, keep: { mode: 'lowest', count: 2 }, attempts: 1 },
    { field_key: 'simple', quantity: 1, faces: 4, modifier: 0, attempts: 1,
      dice_by_choice: { field_key: 'class', options: [{ option: 'Mago', faces: 6 }, { option: 'Guerreiro', faces: 10 }] },
      bonuses: [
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
  for (const mismatch of [{ faces: 5 }, { option: 'missing' }, { option: 'Guerreiro' }]) {
    const invalid = clone();
    Object.assign(invalid.creation.rolls[2].dice_by_choice.options[0], mismatch);
    assert.equal(await valid(invalid), false);
  }
  const creationOnly = clone();
  creationOnly.creation.rolls[2].dice_by_choice.level_up = false;
  assert.equal(await valid(creationOnly), true);
  creationOnly.creation.rolls[2].dice_by_choice.level_up = 'false';
  assert.equal(await valid(creationOnly), false);
  creationOnly.creation.rolls[2].dice_by_choice.level_up = false;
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
    await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES($1,$2)', [scope, scope === otherSystem ? creationOnly : definition]);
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
  await assert.rejects(roll(player, draft, 2, 'simple'), { code: '22023' });
  const classRoll = (client, choice) => scalar(client, "public.roll_creation_attribute($1,$2,2,'simple',$3,$4)",
    [system, draft, simpleRequest, choice]);
  await assert.rejects(classRoll(player, 'missing'), { code: '22023' });
  const simple = await classRoll(player, 'Guerreiro');
  assert.equal(simple.result.choice, 'Guerreiro');
  assert.ok(simple.result.total >= 1 && simple.result.total <= 10);
  assert.deepEqual(await classRoll(parallel, 'Guerreiro'), simple);
  await assert.rejects(classRoll(player, 'Mago'), { code: 'P1390' });
  assert.deepEqual(simple.result.rolls, [simple.result.total]);
  const receipt = { draft_id: draft, revision: 3, request_id: randomUUID() };
  const answers = { class: 'Guerreiro', ancestry: 'elf', talents: ['climb', 'lore'] };
  await assert.rejects(submit(player, { ...answers, high: 999 }, receipt), { code: '22023' });
  await assert.rejects(submit(player, answers, null), { code: 'P1390' });
  await assert.rejects(submit(player, answers, { ...receipt, revision: 2 }), { code: 'P1390' });
  await assert.rejects(submit(player, { ...answers, class: 'Mago' }, receipt), { code: '22023' });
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
  const state = await scalar(player, 'public.character_resource_state($1,$2)', [system, character.id]);
  assert.equal(state.data.resources[0].maximum, character.attributes.simple);
  assert.equal(state.data.resources[0].current, character.attributes.simple);
  const mage = await scalar(player, "public.roll_creation_attribute($1,$2,3,'simple',$3,'Mago')",
    [system, draft, randomUUID()]);
  assert.ok(mage.result.total >= 1 && mage.result.total <= 6);
  const restored = await getDraft(player, publication);
  assert.equal(restored.revision, 4);
  assert.deepEqual(restored.results['simple:Guerreiro'], simple.result);
  assert.deepEqual(restored.results['simple:Mago'], mage.result);
  const second = await submit(player, { ...answers, class: 'Mago' }, { ...receipt, revision: 4, request_id: randomUUID() });
  assert.equal(second.character.attributes.simple, mage.result.total + 2);
  await assert.rejects(scalar(player, "public.roll_creation_attribute($1,$2,4,'simple',$3,'Guerreiro')",
    [system, draft, randomUUID()]), { code: 'P1390' });
  const { rows: [source] } = await admin.query(
    "UPDATE public.game_system_xp_sources SET award_amount=50, is_enabled=true WHERE game_system_id=$1 AND source_type='mission' RETURNING id",
    [system]);
  const credit = (hero, event) => scalar(admin, 'private.grant_character_xp($1,$2,$3)', [hero.id, source.id, event]);
  const life = async hero => (await scalar(player, 'public.character_resource_state($1,$2)', [system, hero.id])).data.resources[0];
  await credit(character, 'half');
  assert.deepEqual(await life(character), state.data.resources[0]);
  await credit(character, 'finish');
  const levelTwo = await life(character);
  assert.equal(levelTwo.level_gain.faces, 10);
  assert.equal(levelTwo.level_gain.level, 2);
  assert.equal(levelTwo.level_gain.count, 1);
  assert.ok(levelTwo.level_gain.amount >= 1 && levelTwo.level_gain.amount <= 10);
  assert.equal(levelTwo.maximum, character.attributes.simple + levelTwo.level_gain.amount);
  assert.equal(levelTwo.current, character.attributes.simple);
  await credit(character, 'finish');
  assert.deepEqual(await life(character), levelTwo);
  await admin.query('UPDATE public.game_system_xp_sources SET award_amount=1200 WHERE id=$1', [source.id]);
  await credit(character, 'jump');
  const jump = await life(character);
  assert.equal(jump.level_gain.count, 12);
  assert.ok(jump.level_gain.amount >= 12 && jump.level_gain.amount <= 120);
  assert.equal(jump.maximum, levelTwo.maximum + jump.level_gain.amount);
  assert.equal(jump.maximum, character.attributes.simple + jump.level_gain.total);
  assert.ok(jump.maximum > 13);
  assert.equal(jump.current, character.attributes.simple);
  await admin.query('UPDATE public.characters SET attributes=attributes WHERE id=$1', [character.id]);
  assert.deepEqual(await life(character), jump);
  await credit(second.character, 'mage');
  const mageLife = await life(second.character);
  assert.equal(mageLife.level_gain.faces, 6);
  assert.equal(mageLife.level_gain.count, 12);
  assert.equal(mageLife.maximum, second.character.attributes.simple + mageLife.level_gain.amount);
  const noGainId = randomUUID();
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name,attributes) VALUES($1,$2,$3,'Sem ganho',$4)",
    [noGainId, guest, otherSystem, character.attributes]);
  const { rows: [otherSource] } = await admin.query(
    "UPDATE public.game_system_xp_sources SET award_amount=200, is_enabled=true WHERE game_system_id=$1 AND source_type='mission' RETURNING id",
    [otherSystem]);
  await scalar(admin, 'private.grant_character_xp($1,$2,$3)', [noGainId, otherSource.id, 'no-gain']);
  const unchanged = await scalar(player, 'public.character_resource_state($1,$2)', [otherSystem, noGainId]);
  assert.equal(unchanged.data.resources[0].maximum, character.attributes.simple);
  assert.equal(unchanged.data.resources[0].level_gain, undefined);
  for (const kind of ['ability', 'modifier', 'value']) {
    const scope = randomUUID();
    const config = clone();
    config.steps[0].components = [field('simple', 0), field('con', 1),
      { ...config.steps[0].components.find(f => f.key === 'class'), position: 2 }];
    config.modifiers = [{ key: 'fortitude', label: 'Fortitude', target_key: 'con', amount: 0,
      formula: parseSheetExpression('floor((con - 10) / 2)') }];
    const rule = config.creation.rolls[2];
    config.creation.rolls = [rule];
    delete rule.bonuses;
    rule.dice_by_choice.adjustment = { kind, key: kind === 'modifier' ? 'fortitude' : 'con' };
    assert.equal(await valid(config), true);
    const invalid = structuredClone(config);
    invalid.creation.rolls[0].dice_by_choice.adjustment.key = 'simple';
    assert.equal(await valid(invalid), false);
    await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES($1,$2,'Vida',$3)",
      [scope, 'hp-' + scope, owner]);
    await admin.query("INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES($1,$2,'user')", [guest, scope]);
    await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES($1,$2)', [scope, config]);
    const published = await scalar(player, 'public.get_current_character_sheet($1)', [scope]);
    const fresh = await getDraft(player, published.publication_id, scope);
    const raw = await scalar(player, "public.roll_creation_attribute($1,$2,0,'simple',$3,'Mago')",
      [scope, fresh.draft_id, randomUUID()]);
    const create = con => scalar(player, "public.create_sheet_character($1,'Herói',$2,NULL,$3)", [scope,
      { class: 'Mago', con }, { draft_id: fresh.draft_id, revision: 1, request_id: randomUUID() }]);
    const { character: hero } = await create(kind === 'value' ? 2 : 15);
    assert.equal(hero.attributes.simple, raw.result.total + 2);
    const negative = kind === 'value' ? -5 : 0;
    assert.equal((await create(negative)).character.attributes.simple, 1);
    const read = async () => (await scalar(player, 'public.character_resource_state($1,$2)', [scope, hero.id])).data.resources[0];
    const { rows: [xp] } = await admin.query(
      "UPDATE public.game_system_xp_sources SET award_amount=200, is_enabled=true WHERE game_system_id=$1 AND source_type='mission' RETURNING id",
      [scope]);
    await scalar(admin, 'private.grant_character_xp($1,$2,$3)', [hero.id, xp.id, 'positive']);
    const positive = await read();
    assert.equal(positive.level_gain.adjustment, 2);
    assert.ok(positive.level_gain.amount >= 6 && positive.level_gain.amount <= 16);
    assert.equal(positive.maximum, hero.attributes.simple + positive.level_gain.amount);
    await admin.query("UPDATE public.characters SET attributes=jsonb_set(attributes,'{con}',to_jsonb($2::integer)) WHERE id=$1",
      [hero.id, negative]);
    assert.deepEqual(await read(), positive);
    await scalar(admin, 'private.grant_character_xp($1,$2,$3)', [hero.id, xp.id, 'penalty']);
    const penalty = await read();
    assert.equal(penalty.level_gain.adjustment, -5);
    assert.equal(penalty.maximum, positive.maximum + 2);
    assert.equal(penalty.current, hero.attributes.simple);
  }
  console.log('Class die adjustments passed for ability scores, saved formulas and direct values.');
  console.log('Level dice by class, replay, multi-level gains and persistent maximum passed.');
  console.log('Creation roll validation, dice, isolation, concurrency, replay and persistence passed.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
