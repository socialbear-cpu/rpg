import type { CharacterSheetComponent, CharacterSheetDefinition, SheetFieldControl } from '@rpg/contracts/http/sheets';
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

export function expressionUsesField(expression: SheetExpression | undefined, key: string): boolean {
  switch (expression?.kind) {
    case 'field':
    case 'selection':
      return expression.key === key;
    case 'modifier':
      return expression.reference === 'effective' && expression.key === key;
    case 'binary':
      return expressionUsesField(expression.left, key) || expressionUsesField(expression.right, key);
    case 'call':
      return expression.args.some((argument) => expressionUsesField(argument, key));
    default:
      return false;
  }
}

export function sheetFieldDependents(definition: CharacterSheetDefinition, key: string): string[] {
  const dependents: string[] = [];
  for (const { components } of definition.steps) {
    for (const field of components) {
      if (field.type === 'number' && expressionUsesField(field.formula, key)) dependents.push(`Fórmula de ${field.label}`);
      if (field.type === 'visual_composition' && field.condition?.rules.some((rule) => rule.component_key === key)) {
        dependents.push(`Composição ${field.label}`);
      }
      if (field.type === 'single_select' && field.options.some(({ condition }) => condition?.rules.some((rule) => rule.component_key === key))) {
        dependents.push(`Opções de ${field.label}`);
      }
    }
  }
  for (const resource of definition.resources ?? []) {
    if (expressionUsesField(resource.maximum_formula, key)) dependents.push(`Máximo de ${resource.label}`);
  }
  for (const modifier of definition.modifiers ?? []) {
    if (modifier.target_key === key || expressionUsesField(modifier.formula, key)) dependents.push(`Modificador ${modifier.label}`);
  }
  for (const effect of definition.effects ?? []) {
    const trigger = effect.activate_on;
    if (effect.modifier?.target_key === key || (typeof trigger === 'object'
      && trigger.event === 'attribute_threshold' && trigger.attribute_key === key)) dependents.push(`Efeito ${effect.label}`);
  }
  for (const action of definition.actions ?? []) {
    if (action.roll?.attribute_key === key || action.field_change?.key === key ||
      action.prerequisites?.some(rule => rule.kind !== 'level' && rule.field_key === key)) dependents.push(`Ação ${action.label}`);
  }
  for (const ability of definition.abilities ?? []) {
    if (ability.prerequisites?.some(rule => rule.kind !== 'level' && rule.field_key === key)) dependents.push(`Habilidade ${ability.label}`);
  }
  const creation = definition.creation;
  if (creation?.rolls?.some(roll => roll.field_key === key || roll.result_key === key || roll.dice_by_choice?.field_key === key ||
    (roll.dice_by_choice?.adjustment?.kind !== 'modifier' && roll.dice_by_choice?.adjustment?.key === key) ||
    roll.bonuses?.some(bonus => bonus.field_key === key))) dependents.push('Rolagem na criação');
  for (const budget of creation?.budgets ?? []) {
    if (budget.fields.some(field => field.field_key === key)) dependents.push(`Orçamento ${budget.label}`);
  }
  for (const model of creation?.templates ?? []) {
    if (Object.hasOwn(model.values, key)) dependents.push(`Modelo ${model.label}`);
  }
  for (const group of creation?.groups ?? []) {
    if (group.field_key === key || group.options?.some(option => option.prerequisites?.some(rule => rule.field_key === key))) {
      const list = definition.steps.flatMap(step => step.components).find(field => field.key === group.field_key);
      dependents.push('Limites e regras de ' + (list?.label ?? 'lista removida'));
    }
  }
  for (const milestone of definition.milestones ?? []) {
    if (milestone.choices.some(choice => Object.hasOwn(choice.attributes ?? {}, key))) dependents.push(`Marco ${milestone.label}`);
  }
  return dependents;
}
