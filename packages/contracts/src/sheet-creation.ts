import type { CreationBudget, CreationRoll, SheetCreation } from './http/creation.js';
import type { CharacterSheetView, SheetFieldAccess, SheetModifierDefinition } from './http/sheets.js';
import { sheetPrerequisitesAreMet, sheetPrerequisitesAreValid } from './sheet-prerequisites.js';
import { evaluateResolvedSheetExpression, modifierInputs, type SheetExpression } from './sheet-expressions.js';

type CreationField = {
  key: string;
  type: string;
  access?: SheetFieldAccess | undefined;
  formula?: SheetExpression | undefined;
  default_value?: unknown;
  views?: readonly CharacterSheetView[] | undefined;
  selection_mode?: string | undefined;
  presentation?: string | undefined;
  options?: readonly { label: string; value?: string | undefined }[] | undefined;
};

export function isCreationField(field: CreationField): boolean {
  return field.type !== 'visual_composition' && field.access?.read !== 'master'
    && (!field.access || ['creation', 'player'].includes(field.access.write))
    && (!field.views || field.views.includes('creation'))
    && (field.type !== 'number' || !field.formula);
}

function matchesTemplateValue(field: CreationField, value: unknown): boolean {
  if (!isCreationField(field)) return false;
  if (field.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (field.type !== 'single_select') return typeof value === 'string';
  const options = new Set(field.options?.map((option) => option.value ?? option.label));
  if (field.selection_mode !== 'multiple') return typeof value === 'string' && options.has(value);
  return Array.isArray(value) && new Set(value).size === value.length && value.every((entry) => options.has(entry));
}

function referencesField(expression: SheetExpression, key: string): boolean {
  switch (expression.kind) {
    case 'field': return expression.key === key;
    case 'binary': return referencesField(expression.left, key) || referencesField(expression.right, key);
    case 'call': return expression.args.some((argument) => referencesField(argument, key));
    default: return false;
  }
}

export function creationRollBonus(rule: CreationRoll, answers: Record<string, unknown>): number {
  return (rule.bonuses ?? []).reduce((sum, bonus) => {
    const value = answers[bonus.field_key];
    const match = Array.isArray(value) ? value.includes(bonus.option) : value === bonus.option;
    return match ? sum + bonus.amount : sum;
  }, 0);
}

type Adjustment = NonNullable<NonNullable<CreationRoll['dice_by_choice']>['adjustment']>;

export function classDieAdjustment(adjustment: Adjustment, fields: readonly CreationField[],
  modifiers: readonly SheetModifierDefinition[], answers: Record<string, unknown>): number {
  const inputs: Record<string, number> = {};
  for (const field of fields) {
    if (field.type !== 'number' || field.formula) continue;
    const value = Object.hasOwn(answers, field.key) ? answers[field.key] : field.default_value;
    if (value !== '' && value != null && Number.isFinite(Number(value))) inputs[field.key] = Number(value);
  }
  if (adjustment.kind === 'modifier') {
    const mod = modifiers.find(m => m.key === adjustment.key);
    if (!mod) throw Error('Modificador indisponível.');
    return Math.floor(mod.formula ? evaluateResolvedSheetExpression(mod.formula, fields, inputs) : mod.amount);
  }
  const value = inputs[adjustment.key];
  if (value === undefined) throw Error('Preencha o atributo usado no dado de classe.');
  return Math.max(-1_000_000, Math.min(1_000_000, Math.floor(adjustment.kind === 'ability' ? (value - 10) / 2 : value)));
}

export function creationReferencesAreValid(definition: {
  modifiers?: readonly SheetModifierDefinition[] | undefined;
  creation?: SheetCreation | undefined;
  steps: readonly { components: readonly CreationField[] }[];
  abilities?: readonly { key: string }[] | undefined;
  effects?: readonly { key: string }[] | undefined;
}): boolean {
  const creation = definition.creation;
  if (!creation) return true;
  const components = definition.steps.flatMap(({ components }) => components);
  const fields = components.filter(isCreationField);
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const budgetFields = (creation.budgets ?? []).flatMap(({ fields }) => fields.map(({ field_key }) => field_key));
  const rolled = new Set(creation.rolls?.map(({ field_key }) => field_key));
  for (const { field_key, result_key, dice_by_choice, bonuses = [] } of creation.rolls ?? []) {
    if (dice_by_choice) {
      const adjustment = dice_by_choice.adjustment;
      if (adjustment) {
        const validInput = (key: string) => byKey.get(key)?.type === 'number'
          && !creation.rolls?.some(r => r.dice_by_choice && r.field_key === key);
        if (adjustment.kind === 'modifier') {
          const mod = definition.modifiers?.find(m => m.key === adjustment.key);
          if (!mod) return false;
          try {
            if (mod.formula && !modifierInputs(mod.formula, components).every(validInput)) return false;
          } catch { return false; }
        } else if (!validInput(adjustment.key)) return false;
      }
      const source = byKey.get(dice_by_choice.field_key);
      const options = new Set(dice_by_choice.options.map(entry => entry.option));
      if (source?.type !== 'single_select' || source.selection_mode === 'multiple'
        || !source.options?.length || options.size !== dice_by_choice.options.length
        || options.size !== source.options.length || !source.options.every(o => options.has(o.value ?? o.label))) return false;
    }
    if (bonuses.length > 20 || new Set(bonuses.map(b => JSON.stringify([b.field_key,b.option]))).size !== bonuses.length) return false;
    for (const bonus of bonuses) {
      const source = byKey.get(bonus.field_key);
      if (source?.type !== 'single_select' || !source.options?.some(o => (o.value ?? o.label) === bonus.option)
        || !Number.isInteger(bonus.amount) || Math.abs(bonus.amount) > 100) return false;
    }
    const base = byKey.get(field_key);
    if (base?.type !== 'number' || base.default_value !== undefined || budgetFields.includes(field_key)) return false;
    if (result_key) {
      const result = components.find(({ key }) => key === result_key);
      if (result?.type !== 'number' || result.access?.read === 'master' || (result.views && !result.views.includes('creation'))
        || !result.formula || !referencesField(result.formula, field_key)) return false;
    }
  }
  if (new Set(budgetFields).size !== budgetFields.length || budgetFields.some((key) => byKey.get(key)?.type !== 'number')) return false;
  const allGrants = [...(creation.templates ?? []).map(({ grants }) => grants)];
  for (const group of creation.groups ?? []) {
    const field = byKey.get(group.field_key);
    if (field?.type !== 'single_select' || field.selection_mode !== 'multiple'
      || field.presentation === 'canvas' || !field.options || group.maximum > field.options.length) return false;
    for (const option of group.options ?? []) {
      if (!field.options.some(({ value, label }) => (value ?? label) === option.value)
        || !sheetPrerequisitesAreValid(option.prerequisites ?? [], fields.filter(({ key }) => key !== field.key))) return false;
      allGrants.push(option.grants);
    }
  }
  return (creation.templates ?? []).every(({ values }) => Object.entries(values).every(([key, value]) => {
    const field = byKey.get(key);
    return !!field && !rolled.has(key) && matchesTemplateValue(field, value);
  })) && allGrants.every((grant) => (!grant?.ability_keys || grant.ability_keys.every((key) => definition.abilities?.some((ability) => ability.key === key)))
    && (!grant?.effect_keys || grant.effect_keys.every((key) => definition.effects?.some((effect) => effect.key === key))));
}

export function creationBudgetCost(budget: CreationBudget, attributes: Record<string, unknown>): number | undefined {
  let total = 0;
  for (const field of budget.fields) {
    const value = attributes[field.field_key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < field.minimum || value > field.maximum) return undefined;
    const increments = value - field.minimum;
    total += field.costs?.slice(0, increments).reduce((sum, cost) => sum + cost, 0) ?? increments;
  }
  return total;
}

export function creationAnswerError(creation: SheetCreation | undefined, attributes: Record<string, unknown>): string | undefined {
  for (const { field_key, result_key, minimum, maximum } of creation?.rolls ?? []) {
    const base = attributes[field_key];
    const result = attributes[result_key ?? field_key];
    if (typeof base !== 'number' || typeof result !== 'number') return 'Role todos os atributos e confira os campos usados nas fórmulas.';
    if ((minimum !== undefined && result < minimum) || (maximum !== undefined && result > maximum)) {
      return 'O resultado de um atributo ficou fora dos limites configurados.';
    }
  }
  for (const budget of creation?.budgets ?? []) {
    const cost = creationBudgetCost(budget, attributes);
    if (cost === undefined) return `Confira os limites dos campos em ${budget.label}.`;
    if (cost > budget.points) return `O orçamento de ${budget.label} foi excedido.`;
  }
  for (const group of creation?.groups ?? []) {
    const value = attributes[group.field_key];
    if (value !== undefined && !Array.isArray(value)) return 'Informe uma seleção válida.';
    const choices: unknown[] = value ?? [];
    if (choices.length < group.minimum || choices.length > group.maximum) return 'Confira a quantidade de opções selecionadas.';
    if (group.options?.some((option) => choices.includes(option.value)
      && !sheetPrerequisitesAreMet(option.prerequisites, attributes, 1))) return 'Uma opção selecionada exige outros valores ou escolhas.';
  }
}
