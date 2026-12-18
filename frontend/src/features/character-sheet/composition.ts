import type { CharacterSheetComponent, CharacterSheetStep, CharacterSheetVisualElement } from '../../api';

function visualCompositionKeys(step: CharacterSheetStep): string[] {
  return step.components
    .filter((component): component is Extract<CharacterSheetComponent, { type: 'visual_composition' }> => component.type === 'visual_composition')
    .sort((a, b) => a.position - b.position)
    .map((component) => component.composition_key);
}

export function sheetVisualElementCompositionKey(step: CharacterSheetStep, element: CharacterSheetVisualElement): string | undefined {
  if (element.composition_key) return element.composition_key;
  const visualKeys = visualCompositionKeys(step);
  if (visualKeys.length === 1) return visualKeys[0];
  return visualKeys.length === 0 ? 'composition_1' : undefined;
}

export function unassignedSheetVisualElements(step: CharacterSheetStep): CharacterSheetVisualElement[] {
  const visualKeys = new Set(visualCompositionKeys(step));
  if (visualKeys.size === 0) return [];
  return (step.elements ?? []).filter((element) => !element.composition_key || !visualKeys.has(element.composition_key));
}

export function unassignedSheetCanvasChoices(step: CharacterSheetStep): Extract<CharacterSheetComponent, { type: 'single_select' }>[] {
  const visualKeys = visualCompositionKeys(step);
  if (visualKeys.length === 0) return [];
  return step.components.filter((component): component is Extract<CharacterSheetComponent, { type: 'single_select' }> =>
    component.type === 'single_select'
    && component.presentation === 'canvas'
    && (component.composition_key === undefined
      ? visualKeys.length > 1
      : !visualKeys.includes(component.composition_key)));
}

export function sheetCompositionKeys(step: CharacterSheetStep): string[] {
  const visualKeys = visualCompositionKeys(step);
  const keys = new Set([
    ...visualKeys,
    ...(visualKeys.length === 0 ? (step.elements ?? []).map((element) => sheetVisualElementCompositionKey(step, element)) : []),
    ...step.components.flatMap((component) => {
      if (component.type !== 'single_select' || component.presentation !== 'canvas') return [];
      const key = canvasChoiceCompositionKey(step, component);
      return key && (visualKeys.length === 0 || visualKeys.includes(key)) ? [key] : [];
    }),
  ].filter((key): key is string => key !== undefined));
  return keys.size > 0 ? [...keys] : ['composition_1'];
}

export function activeSheetCompositionKey(step: CharacterSheetStep, requestedKey?: string): string {
  const keys = sheetCompositionKeys(step);
  return requestedKey && keys.includes(requestedKey) ? requestedKey : keys[0]!;
}

export function normalizeSingleVisualComposition(step: CharacterSheetStep): CharacterSheetStep {
  const compositions = visualCompositionKeys(step);
  if (compositions.length !== 1) return step;
  const compositionKey = compositions[0]!;
  const elements = step.elements?.map((element) => !element.composition_key || element.composition_key === 'composition_1'
    ? { ...element, composition_key: compositionKey }
    : element);
  const components = step.components.map((component) => component.type === 'single_select'
    && component.presentation === 'canvas'
    && (!component.composition_key || component.composition_key === 'composition_1')
    ? { ...component, composition_key: compositionKey }
    : component);
  return { ...step, components, ...(elements ? { elements } : {}) };
}

export function canvasChoiceCompositionKey(step: CharacterSheetStep, component: Extract<CharacterSheetComponent, { type: 'single_select' }>): string | undefined {
  if (component.composition_key) return component.composition_key;
  const visualKeys = visualCompositionKeys(step);
  if (visualKeys.length === 1) return visualKeys[0]!;
  return visualKeys.length === 0 ? 'composition_1' : undefined;
}
