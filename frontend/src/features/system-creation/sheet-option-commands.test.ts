import { sheetFieldDependents } from './sheet-field-tools';
import { describe, expect, it } from 'vitest';
import type { CharacterSheetComponent, CharacterSheetDefinition, CharacterSheetOption } from '../../api';
import { patchSheetOption, removeSheetOption } from './sheet-model';

type Choice = Extract<CharacterSheetComponent, { type: 'single_select' }>;
function definition(presentation: Choice['presentation'] = 'select'): CharacterSheetDefinition {
  return { version: 1, layout_mode: 'single_page', steps: [
    { key: 'later', label: 'Depois', position: 1, components: [
      { key: 'dependent', label: 'Dependente', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'half', show_on_card: false, options: [
        { label: 'Guarda', value: 'guard', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
        { label: 'Agricultor', value: 'farmer', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'field' }] } },
      ] },
      { key: 'art', label: 'Arte', type: 'visual_composition', composition_key: 'art', required: false, position: 1, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
    ], elements: [{ key: 'text', type: 'text', text: 'Título', x: 5, y: 5, width: 30, height: 15, rotation: 0 }] },
    { key: 'first', label: 'Antes', position: 0, components: [
      { key: 'origin', label: 'Origem', type: 'single_select', presentation, required: true, position: 0, width: 'full', show_on_card: true, options: [
        { label: 'Cidade', value: 'city', image_url: 'https://example.com/city.png', description: 'Cidade antiga', x: 5, y: 10, width: 28, height: 35, rotation: 15 },
        { label: 'Campo', value: 'field' },
      ] },
      { key: 'notes', label: 'Notas', type: 'long_text', required: false, position: 1, width: 'full', show_on_card: false },
    ] },
  ] };
}
const choice = (value: CharacterSheetDefinition, key = 'origin') => value.steps.flatMap(step => step.components).find(component => component.key === key) as Choice;
const artwork = (value: CharacterSheetDefinition) => value.steps.flatMap(step => step.components).find(component => component.key === 'art') as Extract<CharacterSheetComponent, { type: 'visual_composition' }>;
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}

describe('patching sheet options', () => {
  it.each(['select', 'canvas'] as const)('preserves legacy values and dependent conditions when renaming a %s option', presentation => {
    const original = definition(presentation);
    delete choice(original).options[0]!.value;
    choice(original, 'dependent').options[0]!.condition!.rules[0]!.value = 'Cidade';
    artwork(original).condition!.rules[0]!.value = 'Cidade';
    const result = patchSheetOption(original, 'origin', 0, { label: 'Metrópole' })!;
    expect(choice(result.definition).options[0]).toEqual({ ...choice(original).options[0], label: 'Metrópole', value: 'Cidade' });
    expect(choice(result.definition, 'dependent').options[0]!.condition).toEqual({ logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'Cidade' }] });
    expect(artwork(result.definition).condition).toEqual(artwork(original).condition);
    expect(result.changed).toBe(false);
  });

  it('preserves an explicit saved value and does not reorder steps when only the label changes', () => {
    const original = definition();
    const result = patchSheetOption(original, 'origin', 0, { label: 'Metrópole' })!;
    expect(choice(result.definition).options[0]!.value).toBe('city');
    expect(result.definition.steps.map(step => step.key)).toEqual(['later', 'first']);
    expect(result.changed).toBe(false);
  });

  it('uses an explicit new value and removes only invalid dependencies', () => {
    const original = definition();
    const result = patchSheetOption(original, 'origin', 0, { label: 'Metrópole', value: 'metro' })!;
    expect(choice(result.definition).options[0]).toMatchObject({ label: 'Metrópole', value: 'metro' });
    expect(choice(result.definition, 'dependent').options[0]!.condition).toBeUndefined();
    expect(choice(result.definition, 'dependent').options[1]!.condition).toEqual({ logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'field' }] });
    expect(artwork(result.definition).condition).toBeUndefined();
    expect(result.definition.steps.map(step => step.key)).toEqual(['first', 'later']);
    expect(result.changed).toBe(true);
  });

  it.each(['metro', ''])('keeps the explicitly supplied value %j when renaming a legacy option', value => {
    const original = definition();
    delete choice(original).options[0]!.value;
    const result = patchSheetOption(original, 'origin', 0, { label: 'Nova cidade', value })!;
    expect(choice(result.definition).options[0]).toMatchObject({ label: 'Nova cidade', value });
  });

  it('does not synthesize a saved value for a metadata-only patch', () => {
    const original = definition('canvas');
    delete choice(original).options[0]!.value;
    const result = patchSheetOption(original, 'origin', 0, { description: 'Nova descrição', x: 12 })!;
    expect(choice(result.definition).options[0]).toMatchObject({ label: 'Cidade', description: 'Nova descrição', x: 12, y: 10, width: 28, height: 35, rotation: 15, image_url: 'https://example.com/city.png' });
    expect(choice(result.definition).options[0]!.value).toBeUndefined();
  });

  it('does not replace an explicitly empty value or add new validation rules', () => {
    const original = definition();
    const result = patchSheetOption(original, 'origin', 0, { label: '', value: '' })!;
    expect(choice(result.definition).options[0]).toMatchObject({ label: '', value: '' });
  });
});

describe('removing sheet options', () => {
  it.each(['select', 'canvas'] as const)('removes only the requested %s option and cleans unavailable dependencies', presentation => {
    const original = definition(presentation);
    const result = removeSheetOption(original, 'origin', 0)!;
    expect(choice(result.definition).options).toEqual([{ label: 'Campo', value: 'field' }]);
    expect(choice(result.definition, 'dependent').options[0]!.condition).toBeUndefined();
    expect(choice(result.definition, 'dependent').options[1]!.condition).toEqual({ logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'field' }] });
    expect(artwork(result.definition).condition).toBeUndefined();
    expect(result.changed).toBe(true);
  });

  it('keeps valid dependencies and allows the last option removal at model level as before', () => {
    const original = definition();
    original.steps = original.steps.filter(step => step.key === 'first');
    choice(original).options = [choice(original).options[0]!];
    const result = removeSheetOption(original, 'origin', 0)!;
    expect(choice(result.definition).options).toEqual([]);
    expect(result.changed).toBe(false);
  });
});

describe('sheet option command boundaries', () => {
  it.each([
    ['missing', 0], ['notes', 0], ['origin', -1], ['origin', 99],
  ] as const)('returns null for invalid target %s / %s without changing input', (key, index) => {
    const original = freeze(definition());
    const before = structuredClone(original);
    expect(patchSheetOption(original, key, index, { label: 'Outra' })).toBeNull();
    expect(removeSheetOption(original, key, index)).toBeNull();
    expect(original).toEqual(before);
  });

  it.each(['patch', 'remove'] as const)('keeps input and unrelated visual/field data intact for %s', operation => {
    const original = freeze(definition('canvas'));
    const before = structuredClone(original);
    const result = operation === 'patch'
      ? patchSheetOption(original, 'origin', 0, { value: 'metro' } satisfies Partial<CharacterSheetOption>)!
      : removeSheetOption(original, 'origin', 0)!;
    expect(original).toEqual(before);
    expect(result.definition.layout_mode).toBe('single_page');
    expect(result.definition.steps.find(step => step.key === 'later')!.elements).toEqual(before.steps[0]!.elements);
    expect(result.definition.steps.find(step => step.key === 'first')!.components.find(component => component.key === 'notes'))
      .toEqual(before.steps[1]!.components[1]);
    expect(choice(result.definition).presentation).toBe('canvas');
  });
});

describe('option references in the editor', () => {
  it('treats a linked visual composition as a dependency of its choice and list', () => {
    const sheet = definition();
    const source = choice(sheet);
    source.options[0]!.composition_key = 'city_art';
    const first = sheet.steps.find(step => step.key === 'first')!;
    first.components.push({
      key: 'city_art_field', label: 'Arte da cidade', type: 'visual_composition', composition_key: 'city_art',
      required: false, position: 2, width: 'full', show_on_card: false,
    });

    expect(sheetFieldDependents(sheet, 'origin', 'city')).toContain('Composição Arte da cidade');
    expect(sheetFieldDependents(sheet, 'origin')).toContain('Composição Arte da cidade');
    expect(sheetFieldDependents(sheet, 'origin', 'field')).not.toContain('Composição Arte da cidade');
  });

  it('keeps saved references after a rename and distinguishes options of the same list', () => {
    const sheet = definition();
    choice(sheet).default_value = 'city';
    sheet.creation = {
      templates: [{ key: 'guide', label: 'Guia', values: { origin: ['city'] } }],
      rolls: [{ field_key: 'base', faces: 6, quantity: 1, modifier: 0, attempts: 1,
        bonuses: [{ field_key: 'origin', option: 'city', amount: 1 }] }],
    };
    sheet.steps[1]!.components.push({ key: 'total', type: 'number', label: 'Total', position: 2,
      required: false, width: 'full', show_on_card: false, formula: { kind: 'selection', key: 'origin', option: 'city' } });
    const next = patchSheetOption(sheet, 'origin', 0, { label: 'Vila' })!.definition;
    expect(sheetFieldDependents(next, 'origin', 'city')).toEqual(expect.arrayContaining([
      'Valor inicial', 'Modelo Guia', 'Rolagem na criação', 'Fórmula de Total', 'Composição Arte', 'Opções de Dependente',
    ]));
    expect(sheetFieldDependents(next, 'origin', 'field')).toEqual(['Opções de Dependente']);
  });

  it('protects choice rules and the maximum without blocking an unused option', () => {
    const sheet = definition();
    const origin = choice(sheet);
    origin.selection_mode = 'multiple';
    origin.options.push({ label: 'Outro', value: 'other' });
    const group = { field_key: 'origin', minimum: 0, maximum: 2, options: [{ value: 'other' }] };
    sheet.creation = { groups: [group] };
    const uses = () => sheetFieldDependents(sheet, 'origin', 'other');
    expect(uses()).toEqual(['Limites e regras de Origem']);
    group.options = [];
    expect(uses()).toEqual([]);
    group.maximum = 3;
    expect(uses()).toEqual(['Limites e regras de Origem']);
  });
});
