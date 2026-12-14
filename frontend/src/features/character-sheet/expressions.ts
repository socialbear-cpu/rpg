import { pruneCharacterSheetValues } from './conditions';
import { evaluateSheetFields } from '@rpg/contracts/sheet-expressions';
import type { CharacterSheetDefinition } from '../../api';

export function resolveSheetPreview(definition: CharacterSheetDefinition, answers: Record<string, unknown>) {
  const fields = definition.steps.flatMap((step) => step.components);
  const numeric = { ...answers };
  for (const field of fields) {
    const value = numeric[field.key];
    if (field.type === 'number' && typeof value === 'string' && value !== '') numeric[field.key] = Number(value);
  }
  const errors: Record<string, string> = {};
  const values = evaluateSheetFields(fields, numeric, (key, error) => {
    const resource = definition.resources?.find((entry) => key === 'resource:' + entry.key);
    const message = error instanceof Error ? error.message : 'Não foi possível calcular a ficha.';
    errors[key] = resource ? `${resource.label}: ${message}` : message;
  }, (defaults) => pruneCharacterSheetValues(definition, defaults), definition.resources, definition.modifiers, definition.effects);
  return { values, errors, error: Object.values(errors)[0] ?? '' };
}
