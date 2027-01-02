import type { CharacterSheetComponent, CharacterSheetDefinition, SheetPrerequisite, SheetFieldControl } from '@rpg/contracts/http/sheets';
import type { SheetExpression } from '@rpg/contracts/sheet-expressions';
import { sheetCheckboxOptions, sheetReferenceOptions } from '@rpg/contracts/sheet-field-controls';
import { addSheetComponent } from './sheet-model';

export const controlLabels = {
  checkbox: 'Caixa de seleção',
  repeater: 'Lista repetível',
  reference: 'Referência a entidade',
  collection: 'Coleção de entidades',
} satisfies Record<SheetFieldControl['kind'], string>;

export function addSheetControl(definition: CharacterSheetDefinition, stepKey: string, control: SheetFieldControl) {
  const next = addSheetComponent(definition, stepKey);
  const step = next.steps.find(({ key }) => key === stepKey)!;
  const base = step.components.at(-1)!;
  const field = { ...base, label: controlLabels[control.kind], control };
  const component: CharacterSheetComponent = control.kind === 'repeater'
    ? { ...field, type: 'long_text' }
    : {
      ...field,
      type: 'single_select',
      presentation: 'select',
      selection_mode: control.kind === 'collection' ? 'multiple' : 'single',
      options: control.kind === 'checkbox' ? [...sheetCheckboxOptions] : sheetReferenceOptions(definition, control.source),
      ...(control.kind === 'checkbox' && { default_value: 'off' }),
    };
  return {
    definition: {
      ...next,
      steps: next.steps.map((item) => item.key === stepKey
        ? { ...item, components: [...item.components.slice(0, -1), component] } : item),
    },
    key: component.key,
  };
}

function searchText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function sheetFieldMatches(field: CharacterSheetComponent, query: string): boolean {
  const term = searchText(query);
  return searchText(field.label).includes(term) || field.key.includes(term);
}

function someOperand(node: SheetExpression | undefined, matches: (operand: SheetExpression) => boolean): boolean {
  if (!node) return false;
  if (node.kind === 'binary') return someOperand(node.left, matches) || someOperand(node.right, matches);
  if (node.kind === 'call') return node.args.some(arg => someOperand(arg, matches));
  return matches(node);
}

export function expressionUsesField(expression: SheetExpression | undefined, key: string, option?: string): boolean {
  return someOperand(expression, node =>
    (node.kind === 'field' || (node.kind === 'modifier' && node.reference === 'effective')
      || (node.kind === 'selection' && (option === undefined || node.option === option))) && node.key === key);
}

export function resourceUses(sheet: CharacterSheetDefinition, key: string) {
  const uses = (formula?: SheetExpression) => someOperand(formula, node => node.kind === 'resource' && node.key === key);
  const costs = sheet.actions?.filter(action => action.resource_key === key) ?? [];
  const references = [
    ...costs,
    ...sheet.steps.flatMap(step => step.components).filter(field => field.type === 'number' && uses(field.formula)),
    ...sheet.resources?.filter(item => item.key !== key && uses(item.maximum_formula)) ?? [],
    ...sheet.effects?.filter(({ activate_on: event }) =>
      typeof event === 'object' && event.event === 'resource_threshold' && event.resource_key === key) ?? [],
  ];
  return { costs, references };
}

export function sheetFieldDependents(definition: CharacterSheetDefinition, key: string, option?: string): string[] {
  const matches = (value: unknown) => option === undefined || value === option || (Array.isArray(value) && value.includes(option));
  const requires = (rule: SheetPrerequisite) => rule.kind !== 'level' && rule.field_key === key
    && (option === undefined || (rule.kind === 'choice' && rule.value === option));
  const list = definition.steps.flatMap(step => step.components).find(field => field.key === key);
  const dependents: string[] = [];
  if (option !== undefined && matches(list?.default_value)) dependents.push('Valor inicial');
  if (list?.type === 'single_select') {
    const mappedKeys = new Set(list.options
      .filter(item => option === undefined || (item.value ?? item.label) === option)
      .flatMap(item => item.composition_key ? [item.composition_key] : []));
    for (const composition of definition.steps.flatMap(step => step.components)
      .filter((field): field is Extract<CharacterSheetComponent, { type: 'visual_composition' }> =>
        field.type === 'visual_composition' && mappedKeys.has(field.composition_key))) {
      dependents.push(`Composição ${composition.label}`);
    }
  }
  for (const { components } of definition.steps) {
    for (const field of components) {
      if (field.type === 'number' && expressionUsesField(field.formula, key, option)) dependents.push(`Fórmula de ${field.label}`);
      if (field.type === 'visual_composition' && field.condition?.rules.some((rule) => rule.component_key === key && matches(rule.value))) {
        dependents.push(`Composição ${field.label}`);
      }
      if (field.type === 'single_select' && field.options.some(({ condition }) => condition?.rules.some((rule) => rule.component_key === key && matches(rule.value)))) {
        dependents.push(`Opções de ${field.label}`);
      }
    }
  }
  for (const resource of definition.resources ?? []) {
    if (expressionUsesField(resource.maximum_formula, key, option)) dependents.push(`Máximo de ${resource.label}`);
  }
  for (const modifier of definition.modifiers ?? []) {
    if (modifier.target_key === key || expressionUsesField(modifier.formula, key, option)) dependents.push(`Modificador ${modifier.label}`);
  }
  for (const effect of definition.effects ?? []) {
    const trigger = effect.activate_on;
    if (effect.modifier?.target_key === key || (typeof trigger === 'object'
      && trigger.event === 'attribute_threshold' && trigger.attribute_key === key)) dependents.push(`Efeito ${effect.label}`);
  }
  for (const action of definition.actions ?? []) {
    if (action.roll?.attribute_key === key || action.field_change?.key === key ||
      action.prerequisites?.some(requires)) dependents.push(`Ação ${action.label}`);
  }
  for (const ability of definition.abilities ?? []) {
    if (ability.prerequisites?.some(requires)) dependents.push(`Habilidade ${ability.label}`);
  }
  const creation = definition.creation;
  if (creation?.rolls?.some(roll => roll.field_key === key || roll.result_key === key || roll.dice_by_choice?.field_key === key ||
    (roll.dice_by_choice?.adjustment?.kind !== 'modifier' && roll.dice_by_choice?.adjustment?.key === key) ||
    roll.bonuses?.some(bonus => bonus.field_key === key && matches(bonus.option)))) dependents.push('Rolagem na criação');
  for (const budget of creation?.budgets ?? []) {
    if (budget.fields.some(field => field.field_key === key)) dependents.push(`Orçamento ${budget.label}`);
  }
  for (const model of creation?.templates ?? []) {
    if (Object.hasOwn(model.values, key) && matches(model.values[key])) dependents.push(`Modelo ${model.label}`);
  }
  for (const group of creation?.groups ?? []) {
    const owns = group.field_key === key && (option === undefined || group.options?.some(item => item.value === option)
      || (list?.type === 'single_select' && group.maximum >= list.options.length));
    if (owns || group.options?.some(item => item.prerequisites?.some(requires))) {
      const list = definition.steps.flatMap(step => step.components).find(field => field.key === group.field_key);
      dependents.push('Limites e regras de ' + (list?.label ?? 'lista removida'));
    }
  }
  for (const milestone of definition.milestones ?? []) {
    if (milestone.choices.some(choice => Object.hasOwn(choice.attributes ?? {}, key))) dependents.push(`Marco ${milestone.label}`);
  }
  return [...new Set(dependents)];
}

/** Check a proposed structural edit before it enters the undo history. */
export function sheetEditIssue(before: CharacterSheetDefinition, after: CharacterSheetDefinition): string | undefined {
  if (after.steps.length > 20) return 'A ficha não pode ter mais de 20 etapas.';
  if (after.steps.reduce((total, step) => total + step.components.length, 0) > 50) return 'A ficha não pode ter mais de 50 campos.';
  if (after.steps.reduce((total, step) => total + (step.elements?.length ?? 0), 0) > 50) return 'A ficha não pode ter mais de 50 elementos visuais.';
  for (const step of after.steps) {
    for (const component of step.components) {
      if (component.type === 'single_select' && component.options.length > 50) {
        return `A lista “${component.label}” não pode ter mais de 50 opções.`;
      }
    }
  }

  const next = new Map(after.steps.flatMap(step => step.components.map(field => [field.key, field] as const)));
  for (const step of before.steps) {
    const removedStep = !after.steps.some(item => item.key === step.key);
    const visuals = step.components.filter(field => field.type === 'visual_composition');
    for (const field of step.components) {
      const replacement = next.get(field.key);
      if (!replacement || replacement.type !== field.type) {
        const uses = sheetFieldDependents(removedStep ? after : before, field.key);
        if (uses.length) return `Revise os usos de “${field.label}” antes de alterar o campo: ${uses.join(', ')}.`;
        if (replacement && (field.type === 'number' || replacement.type === 'number')
          && ((field.default_value !== undefined && field.default_value !== '') || (field.type === 'number' && field.formula))) {
          return 'Remova o valor inicial ou a fórmula antes de trocar o tipo.';
        }
      }
    }
    if (removedStep) continue;
    for (const visual of visuals) {
      const belongs = (key?: string) => key === visual.composition_key || (!key && visuals.length === 1);
      const choices = step.components.filter(field => field.type === 'single_select'
        && field.presentation === 'canvas' && belongs(field.composition_key));
      const elements = step.elements?.some(element => belongs(element.composition_key));
      const target = after.steps.find(item => item.components.some(field => field.key === visual.key));
      const separated = choices.some(choice => next.has(choice.key)
        && !target?.components.some(field => field.key === choice.key));
      if ((!target && choices.length) || (elements && target?.key !== step.key) || separated) {
        return `Mantenha “${visual.label}” na mesma etapa dos itens vinculados: ${choices.map(c => c.label).join(', ') || 'elementos visuais'}.`;
      }
    }
  }
  const prior = new Set<string>();
  for (const step of [...after.steps].sort((a, b) => a.position - b.position)) {
    for (const field of [...step.components].sort((a, b) => a.position - b.position)) {
      const conditions = field.type === 'single_select' ? field.options.map(option => option.condition)
        : field.type === 'visual_composition' ? [field.condition] : [];
      for (const condition of conditions) {
        const missing = condition?.rules.find(rule => !prior.has(rule.component_key));
        if (missing) return `Posicione “${next.get(missing.component_key)?.label ?? missing.component_key}” antes de “${field.label}” para manter a condição.`;
      }
      if (field.type === 'single_select') prior.add(field.key);
    }
  }
}
