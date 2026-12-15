import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterResourceUpdateSchema, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { formatSheetExpression, parseSheetExpression } from '@rpg/contracts/sheet-expressions';

const base = { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }] };
const resource = { key: 'energy', label: 'Energia', minimum: 0, initial: 5, maximum: 10, edit_mode: 'player' };

describe('resource references in sheet formulas', () => {
  function definition(source: string, capacity = '4') {
    return {
      ...base,
      steps: [{ ...base.steps[0], components: [{
        key: 'count', label: 'Total', type: 'number', required: true, position: 0, width: 'full', show_on_card: false,
        formula: parseSheetExpression(source),
      }] }],
      resources: [{ ...resource, maximum_formula: parseSheetExpression(capacity) }],
    };
  }

  it('uses effective initial values and ignores a forged calculated answer', () => {
    const sheet = characterSheetDefinitionSchema.parse(definition('resource_current(energy) + resource_max(energy)'));
    expect(formatSheetExpression(parseSheetExpression('resource_current(energy) + resource_max(energy)')))
      .toBe('(resource_current(energy) + resource_max(energy))');
    expect(characterAttributesSchemaFor(sheet).parse({ count: 900 })).toEqual({ count: 8 });
  });

  it.each([
    ['if(1, 2, resource_current(missing))', '4'],
    ['resource_max(energy)', 'count'],
    ['1', 'resource_current(energy)'],
  ])('rejects invalid resource dependencies (%s, %s)', (formula, capacity) => {
    expect(characterSheetDefinitionSchema.safeParse(definition(formula, capacity)).success).toBe(false);
  });

  it.each(['resource_max()', 'resource_current("energy")', 'resource_max(energy, energy)'])(
    'rejects malformed calls (%s)', (source) => expect(() => parseSheetExpression(source)).toThrow(),
  );
});

describe('versioned sheet resources', () => {
  it('publishes actions only with unique keys and valid configured player costs', () => {
    const action = { key: 'dash', label: 'Investida', resource_key: 'energy' };
    const configured = { ...base, resources: [{ ...resource, spend_amount: 3 }], actions: [action] };
    expect(characterSheetDefinitionSchema.parse(configured).actions).toEqual([action]);
    expect(characterSheetDefinitionSchema.safeParse({ ...configured, actions: [action, action] }).success).toBe(false);
    for (const resources of [[resource], [{ ...resource, spend_amount: 3, edit_mode: 'system_owner' }], []]) {
      expect(characterSheetDefinitionSchema.safeParse({ ...configured, resources }).success).toBe(false);
    }
  });

  it('accepts published dice and rejects unsupported or client-resolved rolls', () => {
    const roll = { faces: 20, quantity: 2, modifier: -3 };
    const action = { key: 'dash', label: 'Investida', roll };
    expect(characterSheetDefinitionSchema.parse({ ...base, actions: [action] }).actions).toEqual([action]);
    for (const invalid of [{ faces: 7 }, { quantity: 0 }, { quantity: 2.5 }, { modifier: 101 }, { rolls: [1, 2], total: 0 }]) {
      expect(characterSheetDefinitionSchema.safeParse({ ...base, actions: [{ ...action, roll: { ...roll, ...invalid } }] }).success)
        .toBe(false);
    }
  });

  it('only links action rolls to a published numeric field', () => {
    const field = { key: 'strength', label: 'Força', type: 'number', required: false, position: 0, width: 'full', show_on_card: false };
    const roll = { faces: 20, quantity: 1, modifier: 0, attribute_key: field.key };
    const actions = [{ key: 'dash', label: 'Investida', roll }];
    const makeSheet = (components: unknown[]) => ({ ...base, steps: [{ ...base.steps[0], components }], actions });
    expect(characterSheetDefinitionSchema.parse(makeSheet([field])).actions).toEqual(actions);
    expect(characterSheetDefinitionSchema.safeParse(makeSheet([{ ...field, type: 'short_text' }])).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(makeSheet([])).success).toBe(false);
  });

  it('only keeps a whole number of highest or lowest dice within the rolled quantity', () => {
    const roll = { faces: 6, quantity: 3, modifier: 0 };
    const makeSheet = (keep: unknown) => ({
      ...base, actions: [{ key: 'dash', label: 'Investida', roll: { ...roll, keep } }],
    });
    for (const mode of ['highest', 'lowest']) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet({ mode, count: 2 })).success).toBe(true);
    }
    for (const keep of [{ mode: 'average', count: 1 }, { mode: 'highest', count: 0 }, { mode: 'lowest', count: 4 },
      { mode: 'lowest', count: 1.5 }, { mode: 'highest', count: 1, rolls: [6] }]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(keep)).success).toBe(false);
    }
  });

  it('only publishes a reroll trigger with an inclusive threshold on the die', () => {
    const roll = { faces: 6, quantity: 3, modifier: 0 };
    const makeSheet = (reroll: unknown) => ({
      ...base, actions: [{ key: 'dash', label: 'Investida', roll: { ...roll, reroll } }],
    });
    for (const reroll of [{ direction: 'at_or_below', threshold: 1 }, { direction: 'at_or_above', threshold: 6 }]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(reroll)).success).toBe(true);
    }
    for (const reroll of [{ direction: 'at_or_above', threshold: 7 }, { direction: 'at_or_below', threshold: 0 },
      { direction: 'at_or_above', threshold: 1.5 }, { direction: 'equal', threshold: 1 },
      { direction: 'at_or_below', threshold: 1, maximum_repeats: 2 }]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(reroll)).success).toBe(false);
    }
  });

  it('requires critical thresholds on the chosen die and rejects overlapping outcomes', () => {
    const roll = { faces: 6, quantity: 3, modifier: 0 };
    const makeSheet = (critical: unknown) => ({
      ...base, actions: [{ key: 'dash', label: 'Investida', roll: { ...roll, critical } }],
    });
    for (const critical of [{ success_at_or_above: 6 }, { failure_at_or_below: 1 },
      { success_at_or_above: 4, failure_at_or_below: 3 }]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(critical)).success).toBe(true);
    }
    for (const critical of [{}, { success_at_or_above: 7 }, { failure_at_or_below: 0 },
      { failure_at_or_below: 1.5 }, { success_at_or_above: 3, failure_at_or_below: 3 },
      { success_at_or_above: 2, failure_at_or_below: 5 }]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(critical)).success).toBe(false);
    }
  });

  it('accepts signed integer difficulties and only publishes the threshold', () => {
    const roll = { faces: 6, quantity: 1, modifier: 0 };
    const makeSheet = (patch: Record<string, unknown>) => ({
      ...base, actions: [{ key: 'dash', label: 'Investida', roll: { ...roll, ...patch } }],
    });
    for (const difficulty of [0, -3, 20, Number.MAX_SAFE_INTEGER]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet({ difficulty })).success).toBe(true);
    }
    for (const patch of [{ difficulty: 2.5 }, { difficulty: '2' }, { difficulty: Number.MAX_SAFE_INTEGER + 1 },
      { difficulty: 1, outcome: 'success' }]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(patch)).success).toBe(false);
    }
  });

  it('links the two outcomes only to conditions in the same published sheet', () => {
    const roll = { faces: 6, quantity: 1, modifier: 0, difficulty: 4 };
    const effects = [{ key: 'focus', label: 'Foco' }, { key: 'fatigue', label: 'Fadiga' }];
    const makeSheet = (patch: Record<string, unknown>) => ({
      ...base, effects, actions: [{ key: 'dash', label: 'Investida', roll: { ...roll, ...patch } }],
    });
    expect(characterSheetDefinitionSchema.safeParse(makeSheet({ outcome_effects: { success: 'focus', failure: 'fatigue' } })).success)
      .toBe(true);
    for (const patch of [
      { outcome_effects: { success: 'missing' } },
      { outcome_effects: { success: 'focus' }, difficulty: undefined },
      { outcome_effects: {} },
      { outcome_effects: { success: 'focus' }, applied_effect_key: 'focus' },
    ]) {
      expect(characterSheetDefinitionSchema.safeParse(makeSheet(patch)).success).toBe(false);
    }
  });

  it('allows limits of 1 to 100 uses per rest on actions with or without dice', () => {
    const free = { key: 'observe', label: 'Observar', uses_per_rest: 1 };
    const rolled = { key: 'dash', label: 'Investida', uses_per_rest: 100, roll: { faces: 6, quantity: 1, modifier: 0 } };
    expect(characterSheetDefinitionSchema.parse({ ...base, actions: [free, rolled] }).actions).toEqual([free, rolled]);
    for (const uses_per_rest of [0, 101, -1, 2.5, '3', null]) {
      expect(characterSheetDefinitionSchema.safeParse({ ...base, actions: [{ ...free, uses_per_rest }] }).success).toBe(false);
    }
  });

  it('preserves optional resource definitions and accepts legacy sheets', () => {
    expect(characterSheetDefinitionSchema.parse(base)).toEqual(base);
    const definition = characterSheetDefinitionSchema.parse({ ...base, resources: [resource] });
    expect(definition.resources).toEqual([resource]);
    expect(characterAttributesSchemaFor(definition).safeParse({ energy: 6 }).success).toBe(false);
  });

  it.each([
    [{ ...resource, initial: -1 }],
    [{ ...resource, maximum: 4 }],
    [{ ...resource, minimum: 6 }],
    [{ ...resource, initial: 4.5 }],
    [{ ...resource, edit_mode: 'anyone' }],
    [{ ...resource, current: 10 }],
    [resource, resource],
    Array.from({ length: 21 }, (_, index) => ({ ...resource, key: 'resource_' + index })),
  ].map((resources) => [resources]))('rejects invalid resource definitions', (resources) => {
    expect(characterSheetDefinitionSchema.safeParse({ ...base, resources }).success).toBe(false);
  });
});

describe('resource use and recovery policies', () => {
  it('accepts optional policies and keeps the legacy absolute update', () => {
    const configured = { ...resource, spend_amount: 3, recovery: { mode: 'fixed', amount: 4 }, rest_recovery: { mode: 'full' } };
    expect(characterSheetDefinitionSchema.parse({ ...base, resources: [configured] }).resources).toEqual([configured]);
    for (const patch of [{ value: 2 }, { operation: 'spend' }, { operation: 'recover' }]) {
      expect(characterResourceUpdateSchema.safeParse({ ...patch, expected_revision: 1 }).success).toBe(true);
    }
  });

  it.each([
    { spend_amount: 0 }, { spend_amount: 11 }, { spend_amount: 1.5 },
    { recovery: { mode: 'fixed', amount: 0 } }, { recovery: { mode: 'fixed' } },
    { recovery: { mode: 'full', amount: 1 } }, { recovery: { mode: 'daily' } },
    { rest_recovery: { mode: 'fixed', amount: 2.5 } }, { rest_recovery: { mode: 'full', amount: 1 } },
  ])('rejects unusable or malformed published policies (%j)', (policy) => {
    expect(characterSheetDefinitionSchema.safeParse({ ...base, resources: [{ ...resource, ...policy }] }).success).toBe(false);
  });

  it('rejects a client-supplied amount on a configured action', () => {
    expect(characterResourceUpdateSchema.safeParse({ operation: 'spend', expected_revision: 1, value: 1 }).success).toBe(false);
    expect(characterResourceUpdateSchema.safeParse({ operation: 'recover', expected_revision: 1, amount: 1 }).success).toBe(false);
  });
});

describe('calculated resource capacity', () => {
  const withFields = {
    version: 1, steps: [{
      key: 'main', label: 'Ficha', position: 0, components: [{
        key: 'level', label: 'Nível', type: 'number', required: false, position: 0, width: 'full', show_on_card: false,
      }],
    }],
  };

  it('accepts a capacity formula and validates it against actual character answers', () => {
    const maximum_formula = parseSheetExpression('12 / level');
    const definition = characterSheetDefinitionSchema.parse({ ...withFields, resources: [{ ...resource, maximum_formula }] });
    expect(definition.resources?.[0]?.maximum_formula).toEqual(maximum_formula);
    const attributes = characterAttributesSchemaFor(definition);
    expect(attributes.safeParse({ level: 3 }).success).toBe(true);
    expect(attributes.safeParse({ level: 0 }).success).toBe(false);
    expect(attributes.safeParse({}).success).toBe(false);
  });

  it.each(['unknown + 1', '1 / 0', 'if(1, 2, selected(level, "bad"))'])(
    'rejects invalid capacity formula %s at publication', (source) => {
      expect(characterSheetDefinitionSchema.safeParse({
        ...withFields, resources: [{ ...resource, maximum_formula: parseSheetExpression(source) }],
      }).success).toBe(false);
    },
  );
});
