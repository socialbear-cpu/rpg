import { describe, expect, it } from 'vitest';
import type { CharacterSheetDefinition } from '../../api';
import { canvasChoiceCompositionKey, activeSheetCompositionKey, normalizeSingleVisualComposition, sheetCompositionKeys, unassignedSheetCanvasChoices, unassignedSheetVisualElements } from '../character-sheet/composition';
import { definitionToLegacyFields } from '../character-sheet/sheet-views';
import { addSheetComposition, addSheetVisualElement, clearInvalidCharacterSheetConditions, createDefaultCharacterSheetDefinition, isCharacterSheetDefinitionValid, removeSheetComposition } from './sheet-model';

describe('character-sheet model', () => {
  it('retains option labels for characters saved with stable option values', () => {
    const definition: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'choices',
        label: 'Escolhas',
        position: 0,
        components: [{
          key: 'path',
          label: 'Caminho',
          type: 'single_select',
          required: true,
          position: 0,
          width: 'full',
          show_on_card: true,
          presentation: 'select',
          options: [{ label: 'Floresta', value: 'forest' }],
        }],
      }],
    };
    expect(definitionToLegacyFields(definition)[0]?.option_labels).toEqual({ forest: 'Floresta' });
  });

  it('adds a visual composition as an ordered sheet component', () => {
    const result = addSheetComposition(createDefaultCharacterSheetDefinition(), 'step_1');
    expect(result.definition.steps[0]!.components[0]).toMatchObject({ type: 'visual_composition', composition_key: result.compositionKey, position: 0 });
    expect(result.definition.steps[0]!.elements?.[0]?.composition_key).toBe(result.compositionKey);
    expect(isCharacterSheetDefinitionValid(result.definition)).toBe(true);
  });

  it('clears general-list option links when removing their composition', () => {
    const definition: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', options: [
            { label: 'Cidade', value: 'city', composition_key: 'city_art' },
          ], required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'city_visual', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art',
            required: false, position: 1, width: 'full', show_on_card: false },
        ],
      }],
    };
    const result = removeSheetComposition(definition, 'identity', 'city_visual');
    const remaining = result.steps[0]!.components[0]!;
    expect(remaining.type).toBe('single_select');
    if (remaining.type === 'single_select') {
      expect(remaining.options[0]).toMatchObject({ label: 'Cidade', value: 'city' });
      expect(remaining.options[0]!.composition_key).toBeUndefined();
    }
    expect(isCharacterSheetDefinitionValid(result)).toBe(true);
  });

  it('does not assign a canvas choice to an arbitrary composition when several exist', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'step_1', label: 'Ficha', position: 0,
      components: [
        { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 2, width: 'full', show_on_card: false },
        { key: 'legacy_choice', label: 'Escolha antiga', type: 'single_select', presentation: 'canvas', required: false, position: 3, width: 'full', show_on_card: false, options: [{ label: 'A' }] },
      ],
      elements: [],
    };
    expect(canvasChoiceCompositionKey(step, step.components[2] as Extract<CharacterSheetDefinition['steps'][number]['components'][number], { type: 'single_select' }>)).toBeUndefined();
    expect(unassignedSheetCanvasChoices(step).map((component) => component.key)).toEqual(['legacy_choice']);
    expect(activeSheetCompositionKey(step, 'removed_art')).toBe('art_a');
    expect(activeSheetCompositionKey(step, 'art_b')).toBe('art_b');
  });

  it('aligns canvas options and visual elements to the only visual composition before saving', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'step_1', label: 'Ficha', position: 0,
      components: [
        { key: 'art', label: 'Composição visual', type: 'visual_composition', composition_key: 'art', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'villages', label: 'Vilas', type: 'single_select', presentation: 'canvas', composition_key: 'composition_1', required: true, position: 1, width: 'full', show_on_card: false, options: [{ label: 'Kiri', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
      ],
      elements: [{ key: 'title', composition_key: 'composition_1', type: 'text', text: 'Escolha sua vila', x: 5, y: 5, width: 30, height: 15, rotation: 0 }],
    };

    const normalized = normalizeSingleVisualComposition(step);
    expect(normalized.components.find((component) => component.key === 'villages')).toMatchObject({ composition_key: 'art' });
    expect(normalized.elements?.[0]?.composition_key).toBe('art');
    expect(step.components.find((component) => component.key === 'villages')).toMatchObject({ composition_key: 'composition_1' });
  });

  it('preserves explicit composition_1 content when multiple compositions exist', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'step_1', label: 'Ficha', position: 0,
      components: [
        { key: 'art_a_field', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'art_b_field', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'legacy_choice', label: 'Escolha antiga', type: 'single_select', presentation: 'canvas', composition_key: 'composition_1', required: false, position: 2, width: 'full', show_on_card: false, options: [{ label: 'A' }] },
        { key: 'art_b_choice', label: 'Escolha B', type: 'single_select', presentation: 'canvas', composition_key: 'art_b', required: false, position: 3, width: 'full', show_on_card: false, options: [{ label: 'B' }] },
      ],
      elements: [
        { key: 'legacy_element', type: 'text', text: 'Legado', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        { key: 'art_b_element', composition_key: 'art_b', type: 'text', text: 'Arte B', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
      ],
    };

    const normalized = normalizeSingleVisualComposition(step);
    expect(sheetCompositionKeys(normalized)).toEqual(['art_a', 'art_b']);
    expect(normalized.elements?.map((element) => element.composition_key)).toEqual([undefined, 'art_b']);
    expect(normalized.components.find((component) => component.key === 'legacy_choice')).toMatchObject({ composition_key: 'composition_1' });
    expect(unassignedSheetCanvasChoices(normalized).map((component) => component.key)).toEqual(['legacy_choice']);
    expect(normalized.components.find((component) => component.key === 'art_b_choice')).toMatchObject({ composition_key: 'art_b' });
  });

  it('keeps elements in their matching conditional composition without creating a legacy tab', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'step_1', label: 'Ficha', position: 0,
      components: [
        { key: 'countries', label: 'Países', type: 'visual_composition', composition_key: 'comp_countries', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'clan', label: 'Clã', type: 'single_select', required: false, position: 1, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Senju', value: 'senju' }] },
        { key: 'clan_visual', label: 'Clã Senju', type: 'visual_composition', composition_key: 'comp_clan', condition: { logic: 'all', rules: [{ component_key: 'clan', operator: 'equals', value: 'senju' }] }, required: false, position: 2, width: 'full', show_on_card: false },
      ],
      elements: [
        { key: 'clan_title', type: 'text', text: 'Clã Senju', composition_key: 'comp_clan', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        { key: 'clan_image', type: 'image', image_url: 'https://cdn.example/senju.png', composition_key: 'comp_clan', x: 60, y: 50, width: 30, height: 25, rotation: 0 },
      ],
    };

    expect(sheetCompositionKeys(step)).toEqual(['comp_countries', 'comp_clan']);
    expect(activeSheetCompositionKey(step, 'comp_clan')).toBe('comp_clan');
    expect(step.elements?.map((element) => element.composition_key)).toEqual(['comp_clan', 'comp_clan']);
  });

  it('does not create a phantom composition for legacy elements without an explicit association', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'step_1', label: 'Ficha', position: 0,
      components: [
        { key: 'countries', label: 'Países', type: 'visual_composition', composition_key: 'comp_countries', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'clan', label: 'Clã', type: 'single_select', required: false, position: 1, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Senju', value: 'senju' }] },
        { key: 'clan_visual', label: 'Clã Senju', type: 'visual_composition', composition_key: 'comp_clan', condition: { logic: 'all', rules: [{ component_key: 'clan', operator: 'equals', value: 'senju' }] }, required: false, position: 2, width: 'full', show_on_card: false },
      ],
      elements: [
        { key: 'clan_title', type: 'text', text: 'Clã Senju', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        { key: 'clan_image', type: 'image', image_url: 'https://cdn.example/senju.png', x: 60, y: 50, width: 30, height: 25, rotation: 0 },
      ],
    };

    expect(sheetCompositionKeys(step)).toEqual(['comp_countries', 'comp_clan']);
    expect(unassignedSheetVisualElements(step).map((element) => element.key)).toEqual(['clan_title', 'clan_image']);
    expect(isCharacterSheetDefinitionValid({ version: 1, steps: [step] })).toBe(false);
    const repaired = { ...step, elements: step.elements?.map((element) => ({ ...element, composition_key: 'comp_clan' })) };
    expect(unassignedSheetVisualElements(repaired)).toEqual([]);
    expect(isCharacterSheetDefinitionValid({ version: 1, steps: [repaired] })).toBe(true);
  });

  it('requires explicit canvas associations when a step has multiple compositions', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'step_1', label: 'Ficha', position: 0,
      components: [
        { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'choice', label: 'Escolha', type: 'single_select', presentation: 'canvas', required: false, position: 2, width: 'full', show_on_card: false, options: [{ label: 'A', x: 5, y: 5, width: 30, height: 30, rotation: 0 }] },
      ],
      elements: [{ key: 'title', composition_key: 'art_a', type: 'text', text: 'Título', x: 5, y: 5, width: 30, height: 15, rotation: 0 }],
    };
    expect(isCharacterSheetDefinitionValid({ version: 1, steps: [step] })).toBe(false);
    const assigned = { ...step, components: step.components.map((component) => component.key === 'choice' && component.type === 'single_select' ? { ...component, composition_key: 'art_b' } : component) };
    expect(isCharacterSheetDefinitionValid({ version: 1, steps: [assigned] })).toBe(true);
    const invalidElement = { ...assigned, elements: [{ ...assigned.elements![0]!, composition_key: 'missing' }] };
    expect(isCharacterSheetDefinitionValid({ version: 1, steps: [invalidElement] })).toBe(false);
  });

  it('adds new visual elements to the composition selected by the editor', () => {
    const definition = createDefaultCharacterSheetDefinition();
    const withComposition = addSheetComposition(definition, 'step_1');
    const withSecondComposition = addSheetComposition(withComposition.definition, 'step_1');

    const updated = addSheetVisualElement(withSecondComposition.definition, 'step_1', 'image', withSecondComposition.compositionKey);
    const image = updated.steps[0]!.elements?.at(-1);
    expect(image).toMatchObject({ type: 'image', composition_key: withSecondComposition.compositionKey });
  });

  it('clears stale conditions from choices and compositions when their source choice is removed', () => {
    const definition: CharacterSheetDefinition = {
      version: 1,
      steps: [{ key: 'step_1', label: 'Ficha', position: 0, components: [
        { key: 'origin', label: 'Origem', type: 'single_select', required: false, position: 0, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Cidade', value: 'city' }] },
        { key: 'dependent', label: 'Dependente', type: 'single_select', required: false, position: 1, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Opção', value: 'choice', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } }] },
        { key: 'portrait', label: 'Retrato', type: 'visual_composition', composition_key: 'portrait', required: false, position: 2, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
      ] }],
    };
    const withoutOrigin = { ...definition, steps: definition.steps.map((step) => ({ ...step, components: step.components.filter((component) => component.key !== 'origin') })) };

    const cleaned = clearInvalidCharacterSheetConditions(withoutOrigin);
    expect(cleaned.changed).toBe(true);
    const select = cleaned.definition.steps[0]!.components.find((component) => component.key === 'dependent');
    const composition = cleaned.definition.steps[0]!.components.find((component) => component.key === 'portrait');
    expect(select?.type === 'single_select' ? select.options[0]?.condition : undefined).toBeUndefined();
    expect(composition?.type === 'visual_composition' ? composition.condition : undefined).toBeUndefined();
  });

  it('removes a composition together with its own visual elements and canvas choices', () => {
    const composition = addSheetComposition(createDefaultCharacterSheetDefinition(), 'step_1');
    const compositionComponent = composition.definition.steps[0]!.components[0]!;
    const otherComposition = addSheetComposition(composition.definition, 'step_1');
    const firstCompositionKey = composition.compositionKey;
    const secondCompositionKey = otherComposition.compositionKey;
    const firstChoice = { key: 'choice_a', label: 'Escolha A', type: 'single_select' as const, presentation: 'canvas' as const, composition_key: firstCompositionKey, required: false, position: 2, width: 'full' as const, show_on_card: false, options: [{ label: 'A', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] };
    const secondChoice = { ...firstChoice, key: 'choice_b', label: 'Escolha B', composition_key: secondCompositionKey, position: 3 };
    const withChoices: CharacterSheetDefinition = {
      ...otherComposition.definition,
      steps: otherComposition.definition.steps.map((step) => ({ ...step, components: [...step.components, firstChoice, secondChoice] })),
    };
    const removed = removeSheetComposition(withChoices, 'step_1', compositionComponent.key);
    expect(removed.steps[0]!.components.map((component) => component.key)).toContain('choice_b');
    expect(removed.steps[0]!.components.map((component) => component.key)).not.toContain('choice_a');
    expect(removed.steps[0]!.elements?.every((element) => element.composition_key !== firstCompositionKey)).toBe(true);
    expect(removed.steps[0]!.elements?.some((element) => element.composition_key === secondCompositionKey)).toBe(true);
    expect(isCharacterSheetDefinitionValid(removed)).toBe(true);
  });
});
