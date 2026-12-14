import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { evaluateSheetState, formatSheetExpression, parseSheetExpression } from '@rpg/contracts/sheet-expressions';

const field = { key: 'bonus', label: 'Bônus', type: 'number', required: true, position: 0, width: 'full', show_on_card: false };
const definition = (formula: unknown) => ({
  version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [{ ...field, formula }] }],
});

describe('progression references in character sheets', () => {
  it('round-trips zero-argument references and calculates new characters at level one with zero XP', () => {
    const formula = parseSheetExpression('progression_level() + progression_xp()');
    expect(formatSheetExpression(formula)).toBe('(progression_level() + progression_xp())');
    const sheet = characterSheetDefinitionSchema.parse(definition(formula));
    expect(characterAttributesSchemaFor(sheet).parse({ bonus: 900 })).toEqual({ bonus: 1 });
    expect(characterAttributesSchemaFor(sheet).safeParse({ '@progression': { level: 100 } }).success).toBe(false);
  });

  it('uses trusted progression values in both capacities and calculated attributes', () => {
    const components = [{ ...field, formula: parseSheetExpression('resource_max(energy) + progression_xp()') }];
    const resources = [{
      key: 'energy', minimum: 0, initial: 10, maximum: 10, maximum_formula: parseSheetExpression('progression_level() * 2'),
    }];
    const state = evaluateSheetState(components, {}, undefined, undefined, resources, { level: 3, total_xp: 250 });
    expect(state.values).toEqual({ bonus: 256 });
    expect(state.resources.get('energy')).toEqual({ current: 6, maximum: 6 });
  });

  it.each(['progression_level(1)', 'progression_xp(level)', 'progression_xp("xp")'])(
    'rejects nonempty argument lists (%s)', (source) => expect(() => parseSheetExpression(source)).toThrow(),
  );

  it('rejects forged progression nodes and verifies the starting calculation', () => {
    expect(characterSheetDefinitionSchema.safeParse(definition({ kind: 'progression', reference: 'level', value: 9 })).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(definition(parseSheetExpression('1 / progression_xp()'))).success).toBe(false);
  });
});
