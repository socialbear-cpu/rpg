import type { CharacterSheetComponent, SheetReferenceSource } from './http/sheets.js';

export const repeaterLimit = 20;
export const repeaterItemLength = 120;
export const sheetReferenceSources = ['actions', 'effects', 'resources'] as const;
export const sheetCheckboxOptions = [
  { value: 'off', label: 'Desmarcado' },
  { value: 'on', label: 'Marcado' },
] as const;
type ReferenceCatalog = Partial<Record<SheetReferenceSource, readonly { key: string; label: string }[] | undefined>>;
type FieldControlInput = Pick<CharacterSheetComponent, 'type' | 'control' | 'default_value'> & {
  presentation?: string;
  selection_mode?: string | undefined;
  options?: readonly { value?: string | undefined; condition?: unknown }[];
};

export function normalizeSheetRepeater(value: string): string {
  return value.split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
}

export function isSheetRepeaterValue(value: unknown): value is string {
  if (typeof value !== 'string' || /[\u0000-\u0009\u000b-\u001f\u007f]/.test(value)) return false;
  if (value === '') return true;
  const items = value.split('\n');
  return items.length <= repeaterLimit && items.every((item) =>
    item.replaceAll(' ', '').length > 0 && Array.from(item).length <= repeaterItemLength);
}

export function sheetReferenceOptions(definition: ReferenceCatalog, source: SheetReferenceSource) {
  return (definition[source] ?? []).map(({ key, label }) => ({ value: key, label }));
}

export function sheetFieldControlIsValid(field: FieldControlInput, definition: ReferenceCatalog): boolean {
  const control = field.control;
  if (!control) return true;
  if (control.kind === 'repeater') {
    return field.type === 'long_text' && (field.default_value === undefined || isSheetRepeaterValue(field.default_value));
  }
  if (field.type !== 'single_select' || field.presentation !== 'select' || !field.options) return false;
  const { options } = field;
  if (control.kind === 'checkbox') {
    return field.selection_mode !== 'multiple' && options.length === 2 && sheetCheckboxOptions.every(({ value }) =>
      options.some((option) => option.value === value && !option.condition));
  }
  const keys = new Set(sheetReferenceOptions(definition, control.source).map(({ value }) => value));
  return (field.selection_mode === 'multiple') === (control.kind === 'collection') && options.every(({ value }) =>
    value !== undefined && keys.has(value));
}
