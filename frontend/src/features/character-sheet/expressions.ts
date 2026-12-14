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
    errors[key] = error instanceof Error ? error.message : 'Não foi possível calcular a ficha.';
  }, (defaults) => pruneCharacterSheetValues(definition, defaults));
  return { values, errors, error: Object.values(errors)[0] ?? '' };
}
