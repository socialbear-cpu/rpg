import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterResourceUpdateSchema, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { parseSheetExpression } from '@rpg/contracts/sheet-expressions';

const base = { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }] };
const resource = { key: 'energy', label: 'Energia', minimum: 0, initial: 5, maximum: 10, edit_mode: 'player' };

describe('versioned sheet resources', () => {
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
    const configured = { ...resource, spend_amount: 3, recovery: { mode: 'fixed', amount: 4 } };
    expect(characterSheetDefinitionSchema.parse({ ...base, resources: [configured] }).resources).toEqual([configured]);
    for (const patch of [{ value: 2 }, { operation: 'spend' }, { operation: 'recover' }]) {
      expect(characterResourceUpdateSchema.safeParse({ ...patch, expected_revision: 1 }).success).toBe(true);
    }
  });

  it.each([
    { spend_amount: 0 }, { spend_amount: 11 }, { spend_amount: 1.5 },
    { recovery: { mode: 'fixed', amount: 0 } }, { recovery: { mode: 'fixed' } },
    { recovery: { mode: 'full', amount: 1 } }, { recovery: { mode: 'daily' } },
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
