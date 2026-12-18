import type { SheetPrerequisite } from './http/sheets.js';

export const maxSheetPrerequisites = 10;
export const maxPrerequisiteMinimum = 1_000_000;

type RequirementField = {
  key: string;
  type: string;
  formula?: unknown;
  access?: { read: 'player' | 'master' } | undefined;
  options?: readonly { label: string; value?: string | undefined }[] | undefined;
};

export function sheetPrerequisiteFieldIsUsable(field: RequirementField, kind: 'attribute' | 'choice') {
  return field.access?.read !== 'master' && (kind === 'attribute' ? field.type === 'number' && !field.formula : field.type === 'single_select');
}

export function sheetPrerequisitesAreValid(rules: readonly SheetPrerequisite[], fields: readonly RequirementField[]): boolean {
  const subjects = new Set(rules.map((rule) => rule.kind === 'level' ? 'level' : `${rule.kind}:${rule.field_key}`));
  return rules.length <= maxSheetPrerequisites && subjects.size === rules.length && rules.every((rule) => {
    if (rule.kind === 'level') return Number.isInteger(rule.minimum) && rule.minimum >= 1 && rule.minimum <= maxPrerequisiteMinimum;
    const field = fields.find(({ key }) => key === rule.field_key);
    return !!field && sheetPrerequisiteFieldIsUsable(field, rule.kind) && (rule.kind === 'attribute'
      ? Number.isFinite(rule.minimum) && Math.abs(rule.minimum) <= maxPrerequisiteMinimum
      : !!field.options?.some(({ label, value }) => (value ?? label) === rule.value));
  });
}

export function sheetPrerequisitesAreMet(
  rules: readonly SheetPrerequisite[] | undefined,
  attributes: Record<string, unknown>,
  level: number,
): boolean {
  return (rules ?? []).every((rule) => {
    if (rule.kind === 'level') return level >= rule.minimum;
    const value = attributes[rule.field_key];
    if (rule.kind === 'attribute') return typeof value === 'number' && value >= rule.minimum;
    return Array.isArray(value) ? value.includes(rule.value) : value === rule.value;
  });
}
