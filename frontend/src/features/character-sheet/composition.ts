import type { CharacterSheetComponent, CharacterSheetStep, CharacterSheetVisualElement } from '../../api';

function visualCompositionKeys(step: CharacterSheetStep): string[] {
  return step.components.flatMap((component) => component.type === 'visual_composition' ? [component.composition_key] : []);
}

export function sheetVisualElementCompositionKey(step: CharacterSheetStep, element: CharacterSheetVisualElement): string {
  return element.composition_key ?? 'composition_1';
}

export function unassignedSheetVisualElements(step: CharacterSheetStep): CharacterSheetVisualElement[] {
  const visualKeys = new Set(visualCompositionKeys(step));
  if (visualKeys.size === 0) return [];
  return (step.elements ?? []).filter((element) => !element.composition_key || !visualKeys.has(element.composition_key));
}

export function sheetCompositionKeys(step: CharacterSheetStep): string[] {
  const visualKeys = visualCompositionKeys(step);
  const keys = new Set([
    ...visualKeys,
    ...(visualKeys.length === 0 ? (step.elements ?? []).map((element) => sheetVisualElementCompositionKey(step, element)) : []),
    ...step.components.flatMap((component) => component.type === 'single_select' && component.presentation === 'canvas'
      ? [component.composition_key ?? visualKeys[0] ?? 'composition_1']
      : []),
  ]);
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

export function canvasChoiceCompositionKey(step: CharacterSheetStep, component: Extract<CharacterSheetComponent, { type: 'single_select' }>): string {
  if (component.composition_key) return component.composition_key;
  return visualCompositionKeys(step)[0] ?? 'composition_1';
}
