import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { evaluateSheetState, formatSheetExpression, parseSheetExpression } from '@rpg/contracts/sheet-expressions';

const base = { key: 'strength', label: 'Força', type: 'number', required: true, position: 0, width: 'full', show_on_card: false };
const bonus = { key: 'training', label: 'Treino', target_key: 'strength', amount: 3 };
const penalty = { key: 'strain', label: 'Esforço', target_key: 'strength', amount: -2 };
const definition = (source: string, modifiers = [bonus, penalty]) => ({
  version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
    base, { ...base, key: 'impact', label: 'Impacto', position: 1, formula: parseSheetExpression(source) },
  ] }], modifiers,
});

describe('permanent sheet modifiers', () => {
  it('adds signed amounts independently of order and preserves the base answer', () => {
    const sheet = characterSheetDefinitionSchema.parse(definition('effective(strength) + modifier(training)'));
    const attributes = characterAttributesSchemaFor(sheet);
    expect(attributes.parse({ strength: 10, impact: 500 })).toEqual({ strength: 10, impact: 14 });
    expect(characterAttributesSchemaFor({ ...sheet, modifiers: [penalty, bonus] }).parse({ strength: 10 }))
      .toEqual({ strength: 10, impact: 14 });
    expect(attributes.safeParse({ strength: 10, '@modifiers': { training: 900 } }).success).toBe(false);
  });

  it('uses effective values in capacity formulas and checks the safe numeric range', () => {
    const sheet = characterSheetDefinitionSchema.parse(definition('strength'));
    const fields = sheet.steps[0]!.components;
    const resources = [{
      key: 'energy', minimum: 0, maximum: 20, initial: 15, maximum_formula: parseSheetExpression('effective(strength)'),
    }];
    const state = evaluateSheetState(fields, { strength: 10 }, undefined, undefined, resources, undefined, sheet.modifiers);
    expect(state.resources.get('energy')).toEqual({ current: 11, maximum: 11 });
    expect(characterAttributesSchemaFor(sheet).safeParse({ strength: Number.MAX_SAFE_INTEGER }).success).toBe(false);
  });

  it.each([
    ['if(1, 2, modifier(missing))', [bonus]],
    ['effective(impact)', [bonus]],
    ['strength', [{ ...bonus, target_key: 'missing' }]],
    ['strength', [{ ...bonus, amount: 1.5 }]],
    ['strength', [bonus, bonus]],
  ] as const)('rejects invalid references, cycles or modifier definitions (%s)', (source, modifiers) => {
    expect(characterSheetDefinitionSchema.safeParse(definition(source, [...modifiers])).success).toBe(false);
  });

  it('keeps bare field names distinct and requires an unquoted key', () => {
    expect(formatSheetExpression(parseSheetExpression('modifier + effective(strength)'))).toBe('(modifier + effective(strength))');
    expect(() => parseSheetExpression('modifier("training")')).toThrow();
  });
});
