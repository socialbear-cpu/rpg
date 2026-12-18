import { sheetFieldAppearsIn } from '@rpg/contracts/sheet-views';
import type { CharacterSheetDefinition, CharacterSheetView } from '@rpg/contracts/http/sheets';
import { canvasChoiceCompositionKey, sheetVisualElementCompositionKey } from './composition';
import { characterSheetComponentIsVisible } from './conditions';

export function sheetViewSteps(
  definition: CharacterSheetDefinition,
  view: CharacterSheetView,
  values: Record<string, unknown>,
) {
  return [...definition.steps].sort((first, second) => first.position - second.position).flatMap((step) => {
    const hiddenCompositions = new Set(step.components.flatMap((field) =>
      field.type === 'visual_composition' && (!sheetFieldAppearsIn(field, view) || !characterSheetComponentIsVisible(step, field, values))
        ? [field.composition_key] : []));
    const components = step.components.filter((field) => {
      if (!sheetFieldAppearsIn(field, view) || !characterSheetComponentIsVisible(step, field, values)) return false;
      return view !== 'creation' || field.type !== 'single_select' || field.presentation !== 'canvas'
        || !hiddenCompositions.has(canvasChoiceCompositionKey(step, field));
    }).sort((first, second) => first.position - second.position);
    const elements = step.elements?.filter((element) => {
      const key = sheetVisualElementCompositionKey(step, element);
      if (hiddenCompositions.has(key)) return false;
      if (view !== 'master' && view !== 'evolution') return true;
      return components.some((field) =>
        (field.type === 'visual_composition' && field.composition_key === key)
        || (field.type === 'single_select' && field.presentation === 'canvas' && canvasChoiceCompositionKey(step, field) === key));
    });
    return components.length || elements?.length ? [{ ...step, components, ...(elements && { elements }) }] : [];
  });
}
