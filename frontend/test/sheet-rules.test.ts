import { describe, expect, it } from 'vitest';
import { characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import { creationRollBonus } from '@rpg/contracts/sheet-creation';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { creationIssue, milestoneIssue } from '../src/features/system-creation/sheet-rule-validation';
import { sheetFieldDependents } from '../src/features/system-creation/sheet-field-tools';

it('applies creation choices to the roll without changing the original dice', () => {
  const definition = example();
  const rule = { field_key: 'agility', quantity: 1, faces: 6, attempts: 1, modifier: 0,
    bonuses: [{ field_key: 'skills', option: 'climb', amount: -2 }] };
  definition.creation = { rolls: [rule] };
  expect(characterSheetDefinitionSchema.safeParse(definition).success).toBe(true);
  expect(creationRollBonus(rule, { skills: ['climb'] })).toBe(-2);
  expect(creationRollBonus(rule, { skills: [] })).toBe(0);
  expect(sheetFieldDependents(definition, 'skills')).toContain('Rolagem na criação');
  rule.bonuses.push({ ...rule.bonuses[0]! });
  expect(characterSheetDefinitionSchema.safeParse(definition).success).toBe(false);
  rule.bonuses = [{ field_key: 'skills', option: 'deleted', amount: 2 }];
  expect(creationIssue(definition)).toBeDefined();
});

function example(): CharacterSheetDefinition {
  return {
    version: 1,
    steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
      { key: 'agility', label: 'Agilidade', type: 'number', required: false, position: 0, width: 'full', show_on_card: false },
      { key: 'power', label: 'Poder', type: 'number', required: false, position: 1, width: 'full', show_on_card: false,
        access: { read: 'player', write: 'evolution' }, default_value: 1 },
      { key: 'skills', label: 'Talentos', type: 'single_select', required: false, position: 2, width: 'full', show_on_card: false,
        presentation: 'select', selection_mode: 'multiple', options: [{ label: 'Escalar', value: 'climb' }] },
    ] }],
    creation: {
      budgets: [{ key: 'base', label: 'Base', points: 3, fields: [{ field_key: 'agility', minimum: 1, maximum: 3, costs: [1, 2] }] }],
      templates: [{ key: 'model', label: 'Guia', values: { agility: 2, skills: ['climb'] } }],
      groups: [{ field_key: 'skills', minimum: 0, maximum: 1, options: [{ value: 'climb',
        prerequisites: [{ kind: 'attribute', field_key: 'agility', minimum: 2 }] }] }],
    },
    milestones: [{ key: 'path', label: 'Trilha', level: 2, choices: [{ key: 'start', label: 'Início', attributes: { power: 1 } }] }],
  };
}

describe('Visual sheet rules', () => {
  it('accepts existing rules and locates dependencies by name', () => {
    const sheet = example();
    expect(characterSheetDefinitionSchema.safeParse(sheet).success).toBe(true);
    expect(creationIssue(sheet)).toBeUndefined();
    expect(milestoneIssue(sheet)).toBeUndefined();
    expect(sheetFieldDependents(sheet, 'agility')).toEqual(['Orçamento Base', 'Modelo Guia', 'Limites e regras de Talentos']);
    expect(sheetFieldDependents(sheet, 'power')).toEqual(['Marco Trilha']);
  });

  it('rejects a roll combined with points or a template on the same field', () => {
    const sheet = example();
    sheet.creation!.rolls = [{ field_key: 'agility', attempts: 1, faces: 6, quantity: 1, modifier: 0 }];
    expect(creationIssue(sheet)).toContain('atributo rolado');
    expect(characterSheetDefinitionSchema.safeParse(sheet).success).toBe(false);
  });

  it.each([[2, 1], [1], [1, Number.NaN]])('rejects inconsistent costs starting with %s', (...costs) => {
    const sheet = example();
    sheet.creation!.budgets![0]!.fields[0]!.costs = costs;
    expect(creationIssue(sheet)).toContain('custos');
    expect(characterSheetDefinitionSchema.safeParse(sheet).success).toBe(false);
  });

  it('requires an eligible attribute and a nonzero amount for a milestone reward', () => {
    const sheet = example();
    const invalid: Record<string, number>[] = [{ power: 0 }, { agility: 1 }, { missing: 1 }];
    for (const attributes of invalid) {
      sheet.milestones![0]!.choices[0]!.attributes = attributes;
      expect(milestoneIssue(sheet)).toContain('Início');
      expect(characterSheetDefinitionSchema.safeParse(sheet).success).toBe(false);
    }
  });
});
