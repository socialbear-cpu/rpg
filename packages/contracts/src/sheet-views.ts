import type { CharacterSheetView, SheetFieldAccess } from './http/sheets.js';

export const characterSheetViews = ['creation', 'overview', 'session', 'evolution', 'master'] as const;

type ViewField = {
  key: string;
  type: string;
  views?: readonly CharacterSheetView[] | undefined;
  access?: SheetFieldAccess | undefined;
  required: boolean;
  formula?: unknown;
  default_value?: unknown;
  composition_key?: string | undefined;
  presentation?: string | undefined;
};

export function sheetFieldAppearsIn(field: ViewField, view: CharacterSheetView): boolean {
  if (view !== 'master' && field.access?.read === 'master') return false;
  if (field.views) return field.views.includes(view);
  switch (view) {
    case 'master':
      return field.access?.read === 'master' || field.access?.write === 'master';
    case 'evolution':
      return field.access?.write === 'evolution';
    default:
      return true;
  }
}

export function sheetCreationFieldMissing(fields: readonly ViewField[]): ViewField | undefined {
  const compositions = fields.filter((field) => field.type === 'visual_composition');
  return fields.find((field) => {
    if (!field.required || field.type === 'visual_composition' || field.formula || field.default_value !== undefined) return false;
    if (field.views && !field.views.includes('creation')) return true;
    if (field.type !== 'single_select' || field.presentation !== 'canvas') return false;
    const compositionKey = field.composition_key ?? compositions[0]?.composition_key;
    const composition = compositions.find((item) => item.composition_key === compositionKey);
    return composition?.views !== undefined && !composition.views.includes('creation');
  });
}
