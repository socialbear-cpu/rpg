import { sheetFieldAppearsIn } from '@rpg/contracts/sheet-views';
import type { CharacterSheetDefinition, CharacterSheetField, CharacterSheetView } from '@rpg/contracts/http/sheets';
import { canvasChoiceCompositionKey, sheetVisualElementCompositionKey } from './composition';
import { characterSheetComponentIsVisible } from './conditions';

export function definitionToLegacyFields(definition: CharacterSheetDefinition): CharacterSheetField[] {
  return definition.steps.flatMap((step) => step.components).filter((component) => component.type !== 'visual_composition').sort((a, b) => a.position - b.position).map((component, position) => ({
    key: component.key, label: component.label, type: component.type, required: component.required,
    position, show_on_card: component.show_on_card,
    ...(component.type === 'single_select' ? {
      options: component.options.map((option) => option.label),
      option_labels: Object.fromEntries(component.options.map((option) => [option.value ?? option.label, option.label])),
    } : {}),
  }));
}

export function sheetViewSteps(
  definition: CharacterSheetDefinition,
  view: CharacterSheetView,
  values: Record<string, unknown>,
) {
  return [...definition.steps].sort((first, second) => first.position - second.position).flatMap((step) => {
    const compositionKeys = new Set(step.components.flatMap((field) =>
      field.type === 'visual_composition' ? [field.composition_key] : []));
    const hiddenCompositions = new Set(step.components.flatMap((field) =>
      field.type === 'visual_composition' && (!sheetFieldAppearsIn(field, view) || !characterSheetComponentIsVisible(step, field, values))
        ? [field.composition_key] : []));
    const components = step.components.filter((field) => {
      if (!sheetFieldAppearsIn(field, view) || !characterSheetComponentIsVisible(step, field, values)) return false;
      if (view !== 'creation' || field.type !== 'single_select' || field.presentation !== 'canvas') return true;
      const key = canvasChoiceCompositionKey(step, field);
      return key !== undefined && !hiddenCompositions.has(key);
    }).sort((first, second) => first.position - second.position);
    // A legacy creation step can have a standalone visual group beside its only conditional canvas.
    const standaloneCreation = view === 'creation' && compositionKeys.size === 1 && hiddenCompositions.size === 1;
    const elements = step.elements?.filter((element) => {
      const key = sheetVisualElementCompositionKey(step, element);
      if (key === undefined || hiddenCompositions.has(key)
        || (compositionKeys.size > 0 && !compositionKeys.has(key) && !standaloneCreation)) return false;
      if (view !== 'master' && view !== 'evolution') return true;
      return components.some((field) =>
        (field.type === 'visual_composition' && field.composition_key === key)
        || (field.type === 'single_select' && field.presentation === 'canvas' && canvasChoiceCompositionKey(step, field) === key));
    });
    return components.length || elements?.length ? [{ ...step, components, ...(elements && { elements }) }] : [];
  });
}
