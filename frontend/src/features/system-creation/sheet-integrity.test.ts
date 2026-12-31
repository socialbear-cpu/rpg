import { expect, it } from 'vitest';
import type { CharacterSheetDefinition } from '../../api';
import { resourceUses, sheetEditIssue } from './sheet-field-tools';
import { moveSheetComponent, moveSheetComponentToStep, removeSheetComponent, removeSheetStep, moveSheetStep } from './sheet-model';

const base = { required: false, show_on_card: false, width: 'full', position: 0 } as const;
const source: CharacterSheetDefinition = { version: 1, steps: [
  { key: 'first', label: 'Origem', position: 0, components: [
    { ...base, key: 'str', label: 'Força', type: 'number' },
    { ...base, key: 'city', label: 'Cidade', type: 'single_select', position: 1, presentation: 'select',
      options: [{ label: 'Porto', value: 'port' }] },
  ] },
  { key: 'last', label: 'Detalhes', position: 1, components: [
    { ...base, key: 'zone', label: 'Bairro', type: 'single_select', presentation: 'select',
      options: [{ label: 'Centro', value: 'center', condition: {
        logic: 'all', rules: [{ component_key: 'city', operator: 'equals', value: 'port' }],
      } }] },
    { ...base, key: 'total', label: 'Carga', type: 'number', position: 1, formula: { kind: 'field', key: 'str' } },
  ] },
] };

it('identifies affected formulas before removal or a change of type', () => {
  expect(sheetEditIssue(source, removeSheetComponent(source, 'first', 'str'))).toContain('Fórmula de Carga');
  expect(sheetEditIssue(source, removeSheetStep(source, 'first'))).toContain('Fórmula de Carga');
  const next = structuredClone(source);
  next.steps[0]!.components[0] = { ...base, key: 'str', label: 'Força', type: 'short_text' };
  expect(sheetEditIssue(source, next)).toContain('Fórmula de Carga');
  expect(sheetEditIssue(source, removeSheetComponent(source, 'last', 'total'))).toBeUndefined();
});

it('checks ordering within and between steps without removing a condition', () => {
  expect(sheetEditIssue(source, moveSheetStep(source, 'first', 'down'))).toContain('Bairro');
  expect(sheetEditIssue(source, moveSheetComponentToStep(source, 'first', 'last', 'city'))).toContain('Bairro');
  const valid = moveSheetComponentToStep(source, 'first', 'last', 'city', 0);
  expect(sheetEditIssue(source, valid)).toBeUndefined();
  expect(sheetEditIssue(valid, moveSheetComponent(valid, 'last', 'city', 'down'))).toContain('Bairro');
});

it('prevents breaking up a visual composition and its implicit choices', () => {
  const visual = structuredClone(source);
  visual.steps[0]!.components = [
    { ...base, key: 'visual', label: 'Mapa', type: 'visual_composition', composition_key: 'map' },
    { ...base, key: 'pin', label: 'Ponto', type: 'single_select', presentation: 'canvas', position: 1, options: [] },
  ];
  for (const key of ['visual', 'pin']) {
    expect(sheetEditIssue(visual, moveSheetComponentToStep(visual, 'first', 'last', key))).toContain('Mapa');
  }
  expect(sheetEditIssue(visual, removeSheetComponent(visual, 'first', 'visual'))).toContain('Ponto');
});

it('allows deleting a whole step when its references are internal', () => {
  const grouped = moveSheetComponentToStep(source, 'last', 'first', 'total');
  const same = moveSheetComponentToStep(grouped, 'last', 'first', 'zone');
  expect(sheetEditIssue(same, removeSheetStep(same, 'first'))).toBeUndefined();
});

it('protects a zero default and a formula when changing a number to text', () => {
  for (const value of [{ default_value: 0 }, { formula: { kind: 'field' as const, key: 'str' } }]) {
    const current = structuredClone(source);
    current.steps[1]!.components[1] = { ...base, ...value, key: 'total', label: 'Carga', type: 'number', position: 1 };
    const next = structuredClone(current);
    next.steps[1]!.components[1] = { ...base, key: 'total', label: 'Carga', type: 'long_text', position: 1 };
    expect(sheetEditIssue(current, next)).toContain('valor inicial ou a fórmula');
  }
});

it('distinguishes resource costs, thresholds and nested formulas from unrelated field references', () => {
  const sheet = structuredClone(source);
  sheet.actions = [{ key: 'cast', label: 'Conjurar', resource_key: 'mana' }];
  sheet.effects = [{ key: 'spent', label: 'Exausto', activate_on: {
    event: 'resource_threshold', resource_key: 'mana', direction: 'at_or_below', threshold: 1,
  } }];
  sheet.steps[1]!.components.push({ ...base, key: 'ward', label: 'Escudo', type: 'number', position: 2,
    formula: { kind: 'binary', operator: '+', left: { kind: 'field', key: 'str' },
      right: { kind: 'resource', reference: 'resource_current', key: 'mana' } } });
  const uses = resourceUses(sheet, 'mana');
  expect(uses.costs.map(item => item.key)).toEqual(['cast']);
  expect(uses.references.map(item => item.key).sort()).toEqual(['cast', 'spent', 'ward']);
  expect(resourceUses(sheet, 'str').references).toEqual([]);
});
