import { describe, expect, it } from 'vitest';
import type { CharacterSheetDefinition } from '../../api';
import { availableOptions, characterSheetComponentIsVisible, pruneCharacterSheetValues } from './conditions';
import { resolveSheetPreview } from './expressions';

const definition: CharacterSheetDefinition = {
  version: 1,
  steps: [{
    key: 'identity', label: 'Identidade', position: 0,
    components: [
      { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: true, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'country' }] },
      { key: 'role', label: 'Função', type: 'single_select', presentation: 'select', required: true, position: 1, width: 'full', show_on_card: false, options: [
        { label: 'Guarda', value: 'guard', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
        { label: 'Fazendeira', value: 'farmer', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'country' }] } },
      ] },
    ],
  }],
};

describe('conditional character-sheet options', () => {
  it('shows choices that match the previous answer', () => {
    const role = definition.steps[0]!.components[1]!;
    if (role.type !== 'single_select') throw new Error('Expected select component');
    expect(availableOptions(role, { origin: 'city' }).map((option) => option.value)).toEqual(['guard']);
  });

  it('clears a downstream answer when its option is no longer available', () => {
    expect(pruneCharacterSheetValues(definition, { origin: 'country', role: 'guard' })).toEqual({ origin: 'country' });
  });

  it('calculates using visible choices after applying defaults', () => {
    const sheet = structuredClone(definition);
    const [step] = sheet.steps;
    step!.components[1]!.default_value = 'guard';
    step!.components.push({
      key: 'bonus', label: 'Bônus', type: 'number', position: 2, required: false, width: 'full', show_on_card: false,
      formula: { kind: 'selection', key: 'role', option: 'guard' },
    });
    expect(resolveSheetPreview(sheet, { origin: 'city' }).values).toEqual({ origin: 'city', role: 'guard', bonus: 1 });
    expect(resolveSheetPreview(sheet, { origin: 'country' }).values).toEqual({ origin: 'country', bonus: 0 });
    expect(resolveSheetPreview(sheet, { origin: 'country', role: 'guard' }).values).toEqual({ origin: 'country', bonus: 0 });
  });

  it('hides canvas choices and clears their values when the linked composition condition is false', () => {
    const conditionalComposition: CharacterSheetDefinition = {
      version: 1,
      steps: [{ key: 'visual', label: 'Visual', position: 0, components: [
        { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'country' }] },
        { key: 'map', label: 'Mapa', type: 'visual_composition', composition_key: 'map', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] }, required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'settlement', label: 'Assentamento', type: 'single_select', presentation: 'canvas', composition_key: 'map', required: false, position: 2, width: 'full', show_on_card: false, options: [{ label: 'Vila', value: 'village' }] },
      ] }],
    };
    const choice = conditionalComposition.steps[0]!.components[2]!;
    const composition = conditionalComposition.steps[0]!.components[1]!;
    if (choice.type !== 'single_select') throw new Error('Expected canvas choice');
    if (composition.type !== 'visual_composition') throw new Error('Expected visual composition');

    expect(characterSheetComponentIsVisible(conditionalComposition.steps[0]!, choice, { origin: 'city' })).toBe(true);
    expect(characterSheetComponentIsVisible(conditionalComposition.steps[0]!, choice, { origin: 'country' })).toBe(false);
    expect(characterSheetComponentIsVisible(conditionalComposition.steps[0]!, composition, { origin: 'city' })).toBe(true);
    expect(characterSheetComponentIsVisible(conditionalComposition.steps[0]!, composition, { origin: 'country' })).toBe(false);
    expect(pruneCharacterSheetValues(conditionalComposition, { origin: 'country', settlement: 'village' })).toEqual({ origin: 'country' });
  });

  it('shows only the composition linked to the selected general-list option', () => {
    const mapped: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'city_art', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: true, position: 1, width: 'full', show_on_card: false, options: [
            { label: 'Cidade', value: 'city', composition_key: 'city_art' },
            { label: 'Campo', value: 'field', composition_key: 'field_art' },
          ] },
          { key: 'field_art', label: 'Arte rural', type: 'visual_composition', composition_key: 'field_art', required: false, position: 2, width: 'full', show_on_card: false },
        ],
      }],
    };
    const step = mapped.steps[0]!;
    const cityArt = step.components[0]!;
    const fieldArt = step.components[2]!;

    expect(characterSheetComponentIsVisible(step, cityArt, {})).toBe(false);
    expect(characterSheetComponentIsVisible(step, fieldArt, {})).toBe(false);
    expect(characterSheetComponentIsVisible(step, cityArt, { origin: 'city' })).toBe(true);
    expect(characterSheetComponentIsVisible(step, fieldArt, { origin: 'city' })).toBe(false);
    expect(characterSheetComponentIsVisible(step, cityArt, { origin: 'field' })).toBe(false);
    expect(characterSheetComponentIsVisible(step, fieldArt, { origin: 'field' })).toBe(true);
  });

  it('lets a linked general choice control a composition even when it contains a canvas choice', () => {
    const mappedCanvas: CharacterSheetDefinition = {
      version: 1,
      steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
        { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'full', show_on_card: false, options: [
          { label: 'Cidade', value: 'city', composition_key: 'map' },
          { label: 'Campo', value: 'country', composition_key: 'field' },
        ] },
        { key: 'map', label: 'Mapa', type: 'visual_composition', composition_key: 'map', required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'settlement', label: 'Assentamento', type: 'single_select', presentation: 'canvas', composition_key: 'map', required: false, position: 2, width: 'full', show_on_card: false, options: [
          { label: 'Vila', value: 'village' },
        ] },
        { key: 'field', label: 'Campo', type: 'visual_composition', composition_key: 'field', required: false, position: 3, width: 'full', show_on_card: false },
        { key: 'farm', label: 'Fazenda', type: 'single_select', presentation: 'canvas', composition_key: 'field', required: false, position: 4, width: 'full', show_on_card: false, options: [
          { label: 'Sítio', value: 'farm' },
        ] },
      ] }],
    };
    const step = mappedCanvas.steps[0]!;
    const composition = step.components[1]!;
    const otherComposition = step.components[3]!;
    const canvasChoice = step.components[2]!;

    expect(characterSheetComponentIsVisible(step, composition, {})).toBe(false);
    expect(characterSheetComponentIsVisible(step, otherComposition, {})).toBe(false);
    expect(characterSheetComponentIsVisible(step, composition, { origin: 'city' })).toBe(true);
    expect(characterSheetComponentIsVisible(step, otherComposition, { origin: 'city' })).toBe(false);
    expect(characterSheetComponentIsVisible(step, composition, { origin: 'country' })).toBe(false);
    expect(characterSheetComponentIsVisible(step, otherComposition, { origin: 'country' })).toBe(true);
    expect(characterSheetComponentIsVisible(step, canvasChoice, {})).toBe(false);
    expect(characterSheetComponentIsVisible(step, canvasChoice, { origin: 'city' })).toBe(true);
    expect(pruneCharacterSheetValues(mappedCanvas, { origin: 'country', settlement: 'village', farm: 'farm' }))
      .toEqual({ origin: 'country', farm: 'farm' });
  });
});
