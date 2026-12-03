import type { CharacterSheetComponent, CharacterSheetStep, CharacterSheetVisualElement } from '../../api';

function visualCompositionKeys(step: CharacterSheetStep): string[] {
  return step.components.flatMap((component) => component.type === 'visual_composition' ? [component.composition_key] : []);
}

export function sheetVisualElementCompositionKey(step: CharacterSheetStep, element: CharacterSheetVisualElement): string {
  const compositionKeys = visualCompositionKeys(step);
  const key = element.composition_key ?? 'composition_1';
  if (compositionKeys.includes(key)) return key;
  if (compositionKeys.length > 0 && key === 'composition_1') return compositionKeys[0]!;
  return key;
}

export function sheetCompositionKeys(step: CharacterSheetStep): string[] {
  const visualKeys = visualCompositionKeys(step);
  const keys = new Set([
    ...visualKeys,
    ...(step.elements ?? []).map((element) => sheetVisualElementCompositionKey(step, element)),
  ]);
  return keys.size > 0 ? [...keys] : ['composition_1'];
}

export function activeSheetCompositionKey(step: CharacterSheetStep, requestedKey?: string): string {
  const keys = sheetCompositionKeys(step);
  return requestedKey && keys.includes(requestedKey) ? requestedKey : keys[0]!;
}

export function normalizeSingleVisualComposition(step: CharacterSheetStep): CharacterSheetStep {
  const compositions = visualCompositionKeys(step);
  if (compositions.length === 0) return step;
  const compositionKey = compositions[0]!;
  const elements = step.elements?.map((element) => ({
    ...element,
    composition_key: sheetVisualElementCompositionKey(step, element),
  }));
  const components = step.components.map((component) => component.type === 'single_select' && component.presentation === 'canvas'
    && (!component.composition_key || (component.composition_key === 'composition_1' && !compositions.includes('composition_1')))
    ? { ...component, composition_key: compositionKey }
    : component);
  return { ...step, components, ...(elements ? { elements } : {}) };
}

export function canvasChoiceCompositionKey(step: CharacterSheetStep, component: Extract<CharacterSheetComponent, { type: 'single_select' }>): string {
  const compositions = visualCompositionKeys(step);
  if (component.composition_key && (compositions.includes(component.composition_key)
    || (component.composition_key !== 'composition_1' || compositions.includes('composition_1')))) {
    return component.composition_key;
  }
  return compositions[0] ?? component.composition_key ?? 'composition_1';
}
