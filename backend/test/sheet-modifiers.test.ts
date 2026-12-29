import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { classDieAdjustment } from '@rpg/contracts/sheet-creation';
import { evaluateSheetState, formatSheetExpression, parseSheetExpression } from '@rpg/contracts/sheet-expressions';

const base = { key: 'strength', label: 'Força', type: 'number', required: true, position: 0, width: 'full', show_on_card: false };
const bonus = { key: 'training', label: 'Treino', target_key: 'strength', amount: 3 };
const penalty = { key: 'strain', label: 'Esforço', target_key: 'strength', amount: -2 };
const definition = (source: string, modifiers = [bonus, penalty]) => ({
  version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
    base, { ...base, key: 'impact', label: 'Impacto', position: 1, formula: parseSheetExpression(source) },
  ] }], modifiers,
});

describe('class die adjustments', () => {
  const fields = [base, { ...base, key: 'hp', position: 1 },
    { ...base, key: 'class', position: 2, type: 'single_select', presentation: 'select', options: [{ label: 'Mago' }, { label: 'Guerreiro' }] }];
  const modifiers = [{ ...bonus, amount: 0, formula: parseSheetExpression('floor((strength - 10) / 2)') }];
  const sheet = (kind: string, key: string) => ({
    version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: fields }], modifiers,
    creation: { rolls: [{ field_key: 'hp', attempts: 1, quantity: 1, faces: 6, modifier: 0,
      dice_by_choice: { field_key: 'class', options: [{ option: 'Mago', faces: 6 }, { option: 'Guerreiro', faces: 10 }],
        adjustment: { kind, key } } }] },
  });

  it('resolves scores and named formulas, including negative rounding', () => {
    for (const [score, amount] of [[14, 2], [10, 0], [9, -1], [7, -2]] as const) {
      for (const adjustment of [{ kind: 'ability', key: 'strength' }, { kind: 'modifier', key: 'training' }] as const) {
        expect(characterSheetDefinitionSchema.safeParse(sheet(adjustment.kind, adjustment.key)).success).toBe(true);
        expect(classDieAdjustment(adjustment, fields, modifiers, { strength: score })).toBe(amount);
      }
    }
    expect(classDieAdjustment({ kind: 'value', key: 'strength' }, fields, modifiers, { strength: -2 })).toBe(-2);
  });

  it.each([['ability', 'class'], ['value', 'hp'], ['modifier', 'missing'], ['unknown', 'strength']])(
    'rejects unavailable adjustment %s %s', (kind, key) => {
      expect(characterSheetDefinitionSchema.safeParse(sheet(kind, key)).success).toBe(false);
    });
});

describe('permanent sheet modifiers', () => {
  it('recalculates fractional adjustments using arithmetic precedence', () => {
    const input = definition('effective(strength) + modifier(training)', []);
    input.steps[0]!.components.push({ ...base, key: 'x', position: 2 }, { ...base, key: 'y', position: 3 });
    const sheet = characterSheetDefinitionSchema.parse({ ...input, modifiers: [
      { ...bonus, amount: 0, formula: parseSheetExpression('1 + x/y') },
    ] });
    const attributes = characterAttributesSchemaFor(sheet);
    expect(attributes.parse({ strength: 10, x: 5, y: 2 })).toMatchObject({ strength: 10, impact: 17 });
    expect(attributes.parse({ strength: 10, x: 6, y: 2 })).toMatchObject({ impact: 18 });
    expect(attributes.safeParse({ strength: 10, x: 6, y: 0 }).success).toBe(false);
  });

  it.each(['missing', 'impact', 'effective(strength)', 'modifier(training)', '1/0', '1000000+1'])(
    'rejects invalid adjustment %s', (source) => {
      expect(characterSheetDefinitionSchema.safeParse({ ...definition('strength'), modifiers: [
        { ...bonus, amount: 0, formula: parseSheetExpression(source) },
      ] }).success).toBe(false);
    });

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
