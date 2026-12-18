import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { evaluateSheetState, formatSheetExpression, parseSheetExpression, sheetEquipmentTriggerMatches } from '@rpg/contracts/sheet-expressions';
import type { SheetEffectDefinition } from '@rpg/contracts/http/sheets';

const strength = { key: 'strength', label: 'Força', type: 'number', required: true, position: 0, width: 'full', show_on_card: false };
const fatigue = { key: 'fatigue', label: 'Fadiga', modifier: { target_key: 'strength', amount: -2 } };
const inspired = { key: 'inspired', label: 'Inspirado' };
const definition = (source: string, effects: readonly SheetEffectDefinition[] = [fatigue, inspired]) => ({
  version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
    strength, { ...strength, key: 'impact', label: 'Impacto', position: 1, formula: parseSheetExpression(source) },
  ] }], effects,
});

describe('manual sheet effects', () => {
  it('evaluates newly created characters with no effects and ignores supplied calculated answers', () => {
    const formula = 'effective(strength) + condition_active(inspired)';
    expect(formatSheetExpression(parseSheetExpression(formula))).toBe('(effective(strength) + condition_active(inspired))');
    const attributes = characterAttributesSchemaFor(characterSheetDefinitionSchema.parse(definition(formula)));
    expect(attributes.parse({ strength: 10, impact: 500 })).toEqual({ strength: 10, impact: 10 });
    expect(attributes.safeParse({ strength: 10, '@effects': { inspired: true } }).success).toBe(false);
  });

  it('sums active effects with permanent modifiers and supports conditions without modifiers', () => {
    const sheet = characterSheetDefinitionSchema.parse(definition('effective(strength) + condition_active(inspired)'));
    const state = evaluateSheetState(sheet.steps[0]!.components, { strength: 10 }, undefined, undefined, [], undefined,
      [{ key: 'training', label: 'Treino', target_key: 'strength', amount: 3 }],
      { definitions: sheet.effects!, activeKeys: new Set(['fatigue', 'inspired']) });
    expect(state.values).toEqual({ strength: 10, impact: 12 });
  });

  it.each([
    ['if(1, 0, condition_active(missing))', [fatigue]],
    ['strength', [fatigue, fatigue]],
    ['strength', [{ ...fatigue, modifier: { target_key: 'missing', amount: -1 } }]],
    ['strength', [{ ...fatigue, modifier: { target_key: 'strength', amount: -1.5 } }]],
  ] as const)('rejects invalid definitions (%s)', (source, effects) => {
    expect(characterSheetDefinitionSchema.safeParse(definition(source, [...effects])).success).toBe(false);
  });

  it('requires a single unquoted key', () => {
    for (const source of ['condition_active()', 'condition_active("fatigue")', 'condition_active(fatigue, strength)']) {
      expect(() => parseSheetExpression(source)).toThrow();
    }
  });

  it('accepts a duration in whole minutes and rejects durations outside 1 to 1,440', () => {
    const timed = { ...fatigue, duration_minutes: 15 };
    expect(characterSheetDefinitionSchema.parse(definition('strength', [timed])).effects).toEqual([timed]);
    for (const duration_minutes of [0, 1.5, 1441]) {
      expect(characterSheetDefinitionSchema.safeParse(definition('strength', [{ ...timed, duration_minutes }])).success)
        .toBe(false);
    }
  });

  it.each(['level_up', 'rest'] as const)('accepts activation on %s and leaves the condition inactive in a new sheet', (activateOn) => {
    const effect = { ...inspired, activate_on: activateOn };
    const sheet = characterSheetDefinitionSchema.parse(definition('condition_active(inspired)', [effect]));
    expect(sheet.effects).toEqual([effect]);
    expect(characterAttributesSchemaFor(sheet).parse({ strength: 10 })).toEqual({ strength: 10, impact: 0 });
    for (const activate_on of ['short_rest', { event: 'rest' }, 'condition_active(inspired)', true, null]) {
      expect(characterSheetDefinitionSchema.safeParse({
        ...sheet, effects: [{ ...effect, activate_on }],
      }).success).toBe(false);
    }
  });

  it('requires a published resource and a reachable integer crossing threshold', () => {
    const resources = [{ key: 'energy', label: 'Energia', minimum: 2, initial: 5, maximum: 10, edit_mode: 'player' }];
    const activation = { event: 'resource_threshold', resource_key: 'energy', direction: 'at_or_below', threshold: 2 } as const;
    const sheet = { ...definition('condition_active(inspired)', [{ ...inspired, activate_on: activation }]), resources };
    const parsed = characterSheetDefinitionSchema.parse(sheet);
    expect(parsed.effects?.[0]?.activate_on).toEqual(activation);
    expect(characterAttributesSchemaFor(parsed).parse({ strength: 10 })).toEqual({ strength: 10, impact: 0 });
    for (const override of [
      { resource_key: 'missing' }, { threshold: 1 }, { threshold: 10 }, { threshold: 2.5 },
      { threshold: 2, direction: 'at_or_above' }, { direction: 'any_change' }, { amount: 900 },
    ]) {
      expect(characterSheetDefinitionSchema.safeParse({
        ...sheet, effects: [{ ...inspired, activate_on: { ...activation, ...override } }],
      }).success).toBe(false);
    }
  });

  it('requires an action-use trigger to reference an action from the same definition', () => {
    const activate_on = { event: 'action_used', action_key: 'dash' } as const;
    const sheet = {
      ...definition('condition_active(inspired)', [{ ...inspired, activate_on }]),
      actions: [{ key: 'dash', label: 'Investida' }],
    };
    const parsed = characterSheetDefinitionSchema.parse(sheet);
    expect(parsed.effects?.[0]?.activate_on).toEqual(activate_on);
    expect(characterAttributesSchemaFor(parsed).parse({ strength: 10 })).toEqual({ strength: 10, impact: 0 });
    expect(characterSheetDefinitionSchema.safeParse({ ...sheet, actions: [] }).success).toBe(false);
    for (const trigger of [
      { ...activate_on, action_key: 'missing' }, { action_key: 'dash' },
      { ...activate_on, action_key: 1 }, { ...activate_on, extra: true },
    ]) {
      expect(characterSheetDefinitionSchema.safeParse({
        ...sheet, effects: [{ ...inspired, activate_on: trigger }],
      }).success).toBe(false);
    }
  });

  it('validates equipment triggers against the versioned slots and matches equipment transitions', () => {
    const equip = { event: 'equipment_changed', operation: 'equip', slot_key: 'left' } as const;
    const unequip = { event: 'equipment_changed', operation: 'unequip' } as const;
    const effects = [{ ...inspired, activate_on: equip }, { ...fatigue, activate_on: unequip }];
    const sheet = { ...definition('condition_active(inspired)', effects), equipment_slots: [{ key: 'left', label: 'Mão esquerda' }] };
    const parsed = characterSheetDefinitionSchema.parse(sheet);
    expect(parsed.effects).toEqual(effects);
    expect(characterAttributesSchemaFor(parsed).parse({ strength: 10 })).toEqual({ strength: 10, impact: 0 });
    expect(characterSheetDefinitionSchema.safeParse({ ...sheet, equipment_slots: [] }).success).toBe(false);
    for (const activate_on of [
      { ...equip, operation: 'swap' }, { ...equip, operation: null }, { ...equip, slot_key: null },
      { ...equip, slot_key: 'right' }, { ...equip, other: true },
    ]) {
      expect(characterSheetDefinitionSchema.safeParse({ ...sheet, effects: [{ ...inspired, activate_on }] }).success).toBe(false);
    }
    expect(sheetEquipmentTriggerMatches(equip, 'equip', ['left', 'right'])).toBe(true);
    expect(sheetEquipmentTriggerMatches(equip, 'equip', ['right'])).toBe(false);
    expect(sheetEquipmentTriggerMatches(equip, 'unequip', ['left'])).toBe(false);
    expect(sheetEquipmentTriggerMatches(unequip, 'unequip', ['right'])).toBe(true);
    expect(sheetEquipmentTriggerMatches(unequip, 'unequip', [])).toBe(false);
  });

  it('validates custom event references and mutually exclusive condition durations', () => {
    const effect = {
      ...inspired, activate_on: { event: 'custom_event', event_key: 'start_scene' } as const,
      expires_on_event: 'end_scene',
    };
    const rule_events = [{ key: 'start_scene', label: 'Iniciar cena' }, { key: 'end_scene', label: 'Encerrar cena' }];
    const sheet = { ...definition('condition_active(inspired)'), rule_events, effects: [effect] };
    const parsed = characterSheetDefinitionSchema.parse(sheet);
    expect(parsed.rule_events).toEqual(rule_events);
    expect(parsed.effects).toEqual([effect]);
    expect(characterAttributesSchemaFor(parsed).parse({ strength: 10 })).toEqual({ strength: 10, impact: 0 });
    for (const changes of [
      { rule_events: [rule_events[0]] }, { rule_events: [...rule_events, rule_events[0]] },
      { effects: [{ ...effect, expires_on_event: 'start_scene' }] },
      { effects: [{ ...effect, duration_minutes: 1 }] },
      { effects: [{ ...effect, activate_on: { ...effect.activate_on, event_key: 'missing' } }] },
    ]) {
      expect(characterSheetDefinitionSchema.safeParse({ ...sheet, ...changes }).success).toBe(false);
    }
  });

  it('allows decimal thresholds for a base attribute and rejects calculated or unreachable targets', () => {
    const activate_on = {
      event: 'attribute_threshold', attribute_key: 'strength', direction: 'at_or_below', threshold: 2.5,
    } as const;
    const sheet = definition('condition_active(inspired)', [{ ...inspired, activate_on }]);
    const parsed = characterSheetDefinitionSchema.parse(sheet);
    expect(parsed.effects?.[0]?.activate_on).toEqual(activate_on);
    expect(characterAttributesSchemaFor(parsed).parse({ strength: 2 })).toEqual({ strength: 2, impact: 0 });
    for (const override of [
      { attribute_key: 'impact' }, { attribute_key: 'missing' }, { threshold: Number.MAX_SAFE_INTEGER },
      { threshold: -Number.MAX_SAFE_INTEGER, direction: 'at_or_above' }, { threshold: Infinity },
    ]) {
      expect(characterSheetDefinitionSchema.safeParse({
        ...sheet, effects: [{ ...inspired, activate_on: { ...activate_on, ...override } }],
      }).success).toBe(false);
    }
  });
});
