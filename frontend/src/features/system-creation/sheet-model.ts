import type { CharacterSheetComponent, CharacterSheetDefinition, CharacterSheetField, CharacterSheetOption, CharacterSheetVisualElement } from '../../api';
import { sheetActionsAreValid, sheetEffectsAreValid, sheetModifiersAreValid, sheetRuleEventsAreValid } from '@rpg/contracts/sheet-expressions';
import { sheetFieldControlIsValid } from '@rpg/contracts/sheet-field-controls';
import { sheetPrerequisitesAreValid } from '@rpg/contracts/sheet-prerequisites';
import { creationReferencesAreValid } from '@rpg/contracts/sheet-creation';

const supportedTypes = new Set(['short_text', 'long_text', 'number', 'single_select']);

export function createEmptySheetField(fields: CharacterSheetField[]): CharacterSheetField {
  return {
    key: `field_${globalThis.crypto.randomUUID().replaceAll('-', '')}`,
    label: 'Novo campo',
    type: 'short_text',
    required: false,
    position: fields.length,
    show_on_card: false,
  };
}

function ordered(fields: CharacterSheetField[]) {
  return [...fields].sort((a, b) => a.position - b.position);
}

function reindex(fields: CharacterSheetField[]) {
  return fields.map((field, position) => ({ ...field, position }));
}

export function addSheetField(fields: CharacterSheetField[]) {
  return [...reindex(fields), createEmptySheetField(fields)];
}

export function removeSheetField(fields: CharacterSheetField[], fieldKey: string) {
  return reindex(ordered(fields).filter((field) => field.key !== fieldKey));
}

export function moveSheetField(fields: CharacterSheetField[], fieldKey: string, direction: 'up' | 'down') {
  const result = ordered(fields);
  const index = result.findIndex((field) => field.key === fieldKey);
  const target = index + (direction === 'up' ? -1 : 1);
  if (index < 0 || target < 0 || target >= result.length) return reindex(result);
  [result[index], result[target]] = [result[target]!, result[index]!];
  return reindex(result);
}

function isLegacyCharacterSheetDefinitionValid(fields: CharacterSheetField[]): boolean {
  if (fields.length > 50) return false;
  const keys = new Set<string>();
  const positions = new Set<number>();

  for (const field of fields) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(field.key) || keys.has(field.key)) return false;
    if (!field.label.trim() || field.label.trim().length > 80) return false;
    if (!Number.isInteger(field.position) || field.position < 0 || field.position > 49 || positions.has(field.position)) return false;
    if (typeof field.required !== 'boolean' || typeof field.show_on_card !== 'boolean') return false;
    if (!supportedTypes.has(field.type)) return false;

    if (field.type === 'single_select') {
      if (!field.options || field.options.length < 1 || field.options.length > 50) return false;
      if (field.options.some((option) => !option.trim() || option.trim().length > 80)) return false;
      if (new Set(field.options.map((option) => option.trim())).size !== field.options.length) return false;
    } else if (field.options !== undefined) {
      return false;
    }

    keys.add(field.key);
    positions.add(field.position);
  }

  return true;
}

function createEmptySheetComponent(components: CharacterSheetComponent[]): CharacterSheetComponent {
  return {
    key: `field_${globalThis.crypto.randomUUID().replaceAll('-', '')}`,
    label: 'Novo campo',
    type: 'short_text',
    required: false,
    position: components.length,
    width: 'full',
    show_on_card: false,
  };
}

export function createDefaultCharacterSheetDefinition(): CharacterSheetDefinition {
  return { version: 1, layout_mode: 'single_page', steps: [{ key: 'step_1', label: 'Ficha', position: 0, components: [], elements: [] }] };
}

export function legacyFieldsToDefinition(fields: CharacterSheetField[]): CharacterSheetDefinition {
  const components: CharacterSheetComponent[] = [...fields].sort((a, b) => a.position - b.position).map((field, position) => {
    const base = { key: field.key, label: field.label, required: field.required, position, width: 'full' as const, show_on_card: field.show_on_card };
    if (field.type === 'single_select') return { ...base, type: field.type, presentation: 'select' as const, options: (field.options ?? []).map((label) => ({ label })) };
    return { ...base, type: field.type } as CharacterSheetComponent;
  });
  return { version: 1, steps: [{ key: 'step_1', label: 'Etapa 1', position: 0, components }] };
}

function orderedSteps(definition: CharacterSheetDefinition) {
  return [...definition.steps].sort((a, b) => a.position - b.position);
}

function reindexSteps(steps: CharacterSheetDefinition['steps']) {
  return steps.map((step, position) => ({ ...step, position }));
}

function reindexComponents(components: CharacterSheetComponent[]) {
  return components.map((component, position) => ({ ...component, position }));
}

function conditionReferencesPriorChoices(
  condition: NonNullable<Extract<CharacterSheetComponent, { type: 'visual_composition' }>['condition']>,
  priorChoices: Map<string, Set<string>>,
): boolean {
  if (!['all', 'any'].includes(condition.logic) || condition.rules.length < 1 || condition.rules.length > 20) return false;
  return condition.rules.every((rule) => {
    const available = priorChoices.get(rule.component_key);
    const needsValue = ['equals', 'not_equals', 'contains', 'not_contains'].includes(rule.operator);
    return ['equals', 'not_equals', 'contains', 'not_contains', 'is_filled', 'is_empty'].includes(rule.operator)
      && available !== undefined
      && needsValue === (rule.value !== undefined)
      && (rule.value === undefined || (rule.value.trim().length > 0 && available.has(rule.value)));
  });
}

export function clearInvalidCharacterSheetConditions(definition: CharacterSheetDefinition): { definition: CharacterSheetDefinition; changed: boolean } {
  const priorChoices = new Map<string, Set<string>>();
  let changed = false;
  const steps = [...definition.steps].sort((a, b) => a.position - b.position).map((step) => {
    const components = [...step.components].sort((a, b) => a.position - b.position).map((component) => {
      if (component.type === 'single_select') {
        const options = component.options.map((option) => {
          if (!option.condition || conditionReferencesPriorChoices(option.condition, priorChoices)) return option;
          changed = true;
          return { ...option, condition: undefined };
        });
        priorChoices.set(component.key, new Set(component.options.map((option) => option.value ?? option.label)));
        return options.some((option, index) => option !== component.options[index]) ? { ...component, options } : component;
      }
      if (component.type === 'visual_composition' && component.condition
        && !conditionReferencesPriorChoices(component.condition, priorChoices)) {
        changed = true;
        return { ...component, condition: undefined };
      }
      return component;
    });
    return { ...step, components };
  });
  return { definition: changed ? { ...definition, steps } : definition, changed };
}

export function patchSheetOption(definition: CharacterSheetDefinition, componentKey: string, optionIndex: number, patch: Partial<CharacterSheetOption>): { definition: CharacterSheetDefinition; changed: boolean } | null {
  const component = orderedSteps(definition).flatMap((item) => item.components).find((item) => item.key === componentKey);
  if (!component || component.type !== 'single_select') return null;
  const oldOption = component.options[optionIndex];
  if (!oldOption) return null;
  const updatedOption = { ...oldOption, ...patch };
  if (patch.label !== undefined && oldOption.value === undefined && patch.value === undefined) updatedOption.value = oldOption.label;
  const updatedDefinition: CharacterSheetDefinition = {
    ...definition,
    steps: definition.steps.map((item) => ({
      ...item,
      components: item.components.map((field) => field.key === componentKey && field.type === 'single_select'
        ? { ...field, options: field.options.map((option, index) => index === optionIndex ? updatedOption : option) }
        : field),
    })),
  };
  if ((updatedOption.value ?? updatedOption.label) === (oldOption.value ?? oldOption.label)) {
    return { definition: updatedDefinition, changed: false };
  }
  return clearInvalidCharacterSheetConditions(updatedDefinition);
}

export function removeSheetOption(definition: CharacterSheetDefinition, componentKey: string, optionIndex: number): { definition: CharacterSheetDefinition; changed: boolean } | null {
  const steps = orderedSteps(definition);
  const component = steps.flatMap((item) => item.components).find((item) => item.key === componentKey);
  if (!component || component.type !== 'single_select') return null;
  if (!component.options[optionIndex]) return null;
  const ownerStepKey = steps.find((item) => item.components.some((field) => field.key === componentKey))?.key;
  const updated: CharacterSheetDefinition = {
    ...definition,
    steps: definition.steps.map((item) => item.key === ownerStepKey ? {
      ...item,
      components: item.components.map((field) => field.key === componentKey && field.type === 'single_select'
        ? { ...field, options: field.options.filter((_, index) => index !== optionIndex) }
        : field),
    } : item),
  };
  return clearInvalidCharacterSheetConditions(updated);
}

export function addSheetStep(definition: CharacterSheetDefinition): CharacterSheetDefinition {
  const steps = reindexSteps(orderedSteps(definition));
  const next = {
    key: `step_${globalThis.crypto.randomUUID().replaceAll('-', '')}`,
    label: 'Nova etapa',
    position: steps.length,
    components: [],
    elements: [],
  };
  return { ...definition, steps: [...steps, next] };
}

export function addSheetVisualElement(definition: CharacterSheetDefinition, stepKey: string, type: CharacterSheetVisualElement['type'], compositionKey = 'composition_1'): CharacterSheetDefinition {
  const element: CharacterSheetVisualElement = type === 'text'
    ? { key: `element_${globalThis.crypto.randomUUID().replaceAll('-', '')}`, composition_key: compositionKey, type, text: 'Novo texto', x: 5, y: 5, width: 30, height: 15, rotation: 0 }
    : { key: `element_${globalThis.crypto.randomUUID().replaceAll('-', '')}`, composition_key: compositionKey, type, image_url: '', description: '', x: 5, y: 5, width: 30, height: 25, rotation: 0 };
  return {
    ...definition,
    steps: definition.steps.map((step) => step.key === stepKey
      ? { ...step, elements: [...(step.elements ?? []), element] }
      : step),
  };
}

export function patchSheetVisualElement(definition: CharacterSheetDefinition, elementKey: string, patch: Partial<CharacterSheetVisualElement>): CharacterSheetDefinition {
  return {
    ...definition,
    steps: definition.steps.map((step) => ({
      ...step,
      elements: (step.elements ?? []).map((element) => {
        if (element.key !== elementKey) return element;
        const updated = { ...element, ...patch } as CharacterSheetVisualElement;
        const finite = (value: number | undefined, fallback: number, defaultValue: number) =>
          typeof value === 'number' && Number.isFinite(value) ? value : Number.isFinite(fallback) ? fallback : defaultValue;
        const width = Math.max(1, Math.min(100, finite(patch.width, element.width, 30)));
        const height = Math.max(1, Math.min(100, finite(patch.height, element.height, 25)));
        return {
          ...updated,
          x: Math.max(0, Math.min(100 - width, finite(patch.x, element.x, 0))),
          y: Math.max(0, Math.min(100 - height, finite(patch.y, element.y, 0))),
          width,
          height,
          rotation: Math.max(-360, Math.min(360, finite(patch.rotation, element.rotation, 0))),
        };
      }),
    })),
  };
}

export function removeSheetVisualElement(definition: CharacterSheetDefinition, stepKey: string, elementKey: string): CharacterSheetDefinition {
  return {
    ...definition,
    steps: definition.steps.map((step) => step.key === stepKey
      ? { ...step, elements: (step.elements ?? []).filter((element) => element.key !== elementKey) }
      : step),
  };
}

export function removeSheetStep(definition: CharacterSheetDefinition, stepKey: string): CharacterSheetDefinition {
  const steps = orderedSteps(definition).filter((step) => step.key !== stepKey);
  if (steps.length === 0) return definition;
  return { ...definition, steps: reindexSteps(steps) };
}

export function moveSheetStep(definition: CharacterSheetDefinition, stepKey: string, direction: 'up' | 'down'): CharacterSheetDefinition {
  const steps = orderedSteps(definition);
  const index = steps.findIndex((step) => step.key === stepKey);
  const target = index + (direction === 'up' ? -1 : 1);
  if (index < 0 || target < 0 || target >= steps.length) return { ...definition, steps: reindexSteps(steps) };
  [steps[index], steps[target]] = [steps[target]!, steps[index]!];
  const next = { ...definition, steps: reindexSteps(steps) };
  return next;
}

export function addSheetComponent(definition: CharacterSheetDefinition, stepKey: string): CharacterSheetDefinition {
  return {
    ...definition,
    steps: definition.steps.map((step) => step.key === stepKey
      ? { ...step, components: [...reindexComponents(step.components), createEmptySheetComponent(step.components)] }
      : step),
  };
}

export function addSheetChoiceComponent(definition: CharacterSheetDefinition, stepKey: string): CharacterSheetDefinition {
  const step = definition.steps.find((item) => item.key === stepKey);
  if (!step) return definition;
  const component: Extract<CharacterSheetComponent, { type: 'single_select' }> = {
    key: `field_${globalThis.crypto.randomUUID().replaceAll('-', '')}`,
    label: 'Nova lista de opções',
    type: 'single_select',
    presentation: 'select',
    selection_mode: 'single',
    options: [
      { label: 'Opção 1', value: `option_${globalThis.crypto.randomUUID().replaceAll('-', '')}` },
      { label: 'Opção 2', value: `option_${globalThis.crypto.randomUUID().replaceAll('-', '')}` },
    ],
    required: false,
    position: step.components.length,
    width: 'full',
    show_on_card: false,
  };
  return { ...definition, steps: definition.steps.map((item) => item.key === stepKey ? { ...item, components: [...item.components, component] } : item) };
}

export function addSheetComposition(definition: CharacterSheetDefinition, stepKey: string): { definition: CharacterSheetDefinition; compositionKey: string } {
  const step = definition.steps.find((item) => item.key === stepKey);
  if (!step) return { definition, compositionKey: '' };
  const compositionKey = `comp_${globalThis.crypto.randomUUID().replaceAll('-', '')}`;
  const component: Extract<CharacterSheetComponent, { type: 'visual_composition' }> = {
    key: `field_${globalThis.crypto.randomUUID().replaceAll('-', '')}`,
    label: 'Composição visual',
    type: 'visual_composition',
    composition_key: compositionKey,
    required: false,
    position: step.components.length,
    width: 'full',
    show_on_card: false,
  };
  const element: CharacterSheetVisualElement = {
    key: `element_${globalThis.crypto.randomUUID().replaceAll('-', '')}`,
    composition_key: compositionKey,
    type: 'text',
    text: 'Novo texto',
    x: 5,
    y: 5,
    width: 30,
    height: 15,
    rotation: 0,
  };
  return {
    compositionKey,
    definition: { ...definition, steps: definition.steps.map((item) => item.key === stepKey ? { ...item, components: [...item.components, component], elements: [...(item.elements ?? []), element] } : item) },
  };
}

export function removeSheetComponent(definition: CharacterSheetDefinition, stepKey: string, componentKey: string): CharacterSheetDefinition {
  const next = {
    ...definition,
    steps: definition.steps.map((step) => step.key === stepKey
      ? { ...step, components: reindexComponents(step.components.filter((component) => component.key !== componentKey)) }
      : step),
  };
  return next;
}

export function removeSheetComposition(definition: CharacterSheetDefinition, stepKey: string, componentKey: string): CharacterSheetDefinition {
  const step = definition.steps.find((item) => item.key === stepKey);
  const composition = step?.components.find((item) => item.key === componentKey && item.type === 'visual_composition');
  if (!step || !composition || composition.type !== 'visual_composition') return definition;

  return {
    ...definition,
    steps: definition.steps.map((item) => item.key !== stepKey ? item : {
      ...item,
      components: reindexComponents(item.components.filter((component) => component.key !== componentKey
        && !(component.type === 'single_select' && component.presentation === 'canvas' && component.composition_key === composition.composition_key))
        .map((component) => component.type === 'single_select'
          ? { ...component, options: component.options.map((option) => {
            if (option.composition_key !== composition.composition_key) return option;
            const updated = { ...option };
            delete updated.composition_key;
            return updated;
          }) }
          : component)),
      elements: (item.elements ?? []).filter((element) => element.composition_key !== composition.composition_key),
    }),
  };
}

export function moveSheetComponent(definition: CharacterSheetDefinition, stepKey: string, componentKey: string, direction: 'up' | 'down'): CharacterSheetDefinition {
  const next = {
    ...definition,
    steps: definition.steps.map((step) => {
      if (step.key !== stepKey) return step;
      const components = [...step.components].sort((a, b) => a.position - b.position);
      const index = components.findIndex((component) => component.key === componentKey);
      const target = index + (direction === 'up' ? -1 : 1);
      if (index < 0 || target < 0 || target >= components.length) return { ...step, components: reindexComponents(components) };
      [components[index], components[target]] = [components[target]!, components[index]!];
      return { ...step, components: reindexComponents(components) };
    }),
  };
  return next;
}

export function moveSheetComponentToStep(definition: CharacterSheetDefinition, sourceStepKey: string, targetStepKey: string, componentKey: string, targetPosition?: number): CharacterSheetDefinition {
  if (sourceStepKey === targetStepKey) return definition;
  const source = definition.steps.find((step) => step.key === sourceStepKey);
  const target = definition.steps.find((step) => step.key === targetStepKey);
  const component = source?.components.find((item) => item.key === componentKey);
  if (!source || !target || !component || target.components.length >= 50) return definition;
  const sourceComponents = reindexComponents(source.components.filter((item) => item.key !== componentKey));
  const targetComponents = [...target.components].sort((a,b)=>a.position-b.position);
  const position = Math.max(0, Math.min(targetPosition ?? targetComponents.length, targetComponents.length));
  targetComponents.splice(position, 0, { ...component, position });
  const next = { ...definition, steps: definition.steps.map((step) => step.key === sourceStepKey ? { ...step, components: sourceComponents } : step.key === targetStepKey ? { ...step, components: reindexComponents(targetComponents) } : step) };
  return next;
}

export function isCharacterSheetDefinitionValid(definition: CharacterSheetDefinition | CharacterSheetField[]): boolean {
  if (Array.isArray(definition)) return isLegacyCharacterSheetDefinitionValid(definition);
  if (!creationReferencesAreValid(definition)) return false;
  if (definition.steps.some(({ components }) => components.some((field) => !sheetFieldControlIsValid(field, definition)))) return false;
  const slots = definition.equipment_slots ?? [];
  if (slots.length > 20 || new Set(slots.map(({ key }) => key)).size !== slots.length
    || slots.some(({ label, category_ids }) => !label.trim() || label.trim().length > 80 || (category_ids?.length ?? 0) > 20)) return false;
  if (definition.version !== 1 || !['single_page', 'step_by_step'].includes(definition.layout_mode ?? 'step_by_step') || definition.steps.length < 1 || definition.steps.length > 20) return false;
  if (definition.modifiers && !sheetModifiersAreValid(definition.steps.flatMap(({ components }) => components), definition.modifiers)) return false;
  if (definition.rule_events && !sheetRuleEventsAreValid(definition.rule_events)) return false;
  if (definition.effects && !sheetEffectsAreValid(definition.steps.flatMap(({ components }) => components), definition.effects,
    definition.resources, definition.actions, definition.rule_events, slots)) return false;
  const resources = definition.resources ?? [];
  const abilities = definition.abilities ?? [];
  const actionKeys = new Set(definition.actions?.map(({ key }) => key));
  const fields = definition.steps.flatMap(({ components }) => components);
  if ([...(definition.actions ?? []), ...abilities].some(({ prerequisites }) =>
    prerequisites && !sheetPrerequisitesAreValid(prerequisites, fields))) return false;
  if (abilities.length > 20 || new Set(abilities.map(({ key }) => key)).size !== abilities.length
    || abilities.some(({ key, label, description, action_keys }) => !/^[a-z][a-z0-9_]{0,39}$/.test(key)
      || !label.trim() || label.trim().length > 80 || (description?.trim().length ?? 0) > 500
      || !action_keys.length || new Set(action_keys).size !== action_keys.length
      || action_keys.some((key) => !actionKeys.has(key)))) return false;
  if (!sheetActionsAreValid(definition.actions ?? [], resources,
    definition.steps.flatMap(({ components }) => components), definition.effects ?? [])) return false;
  if (resources.length > 20 || new Set(resources.map(({ key }) => key)).size !== resources.length) return false;
  if (resources.some(({ key, label, minimum, initial, maximum, edit_mode, spend_amount, recovery, rest_recovery }) =>
    !/^[a-z][a-z0-9_]{0,39}$/.test(key) || !label.trim() || label.trim().length > 80
    || [minimum, initial, maximum].some((value) => !Number.isInteger(value) || value < 0 || value > 1_000_000)
    || minimum > initial || initial > maximum || !['player', 'system_owner'].includes(edit_mode)
    || (spend_amount !== undefined && (!Number.isInteger(spend_amount) || spend_amount < 1 || spend_amount > maximum - minimum))
    || [recovery, rest_recovery].some((policy) => policy?.mode === 'fixed'
      && (!Number.isInteger(policy.amount) || policy.amount < 1 || policy.amount > 1_000_000)))) return false;

  const stepKeys = new Set<string>();
  const stepPositions = new Set<number>();
  const componentKeys = new Set<string>();
  const elementKeys = new Set<string>();
  let componentCount = 0;
  let elementCount = 0;
  const priorChoices = new Map<string, Set<string>>();

  for (const step of [...definition.steps].sort((a, b) => a.position - b.position)) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(step.key) || stepKeys.has(step.key)) return false;
    if (!step.label.trim() || step.label.trim().length > 80) return false;
    if (!Number.isInteger(step.position) || step.position < 0 || step.position > 19 || stepPositions.has(step.position)) return false;
    if (step.components.length > 50) return false;

    const componentPositions = new Set<number>();
    const compositions = new Set([
      ...(step.elements ?? []).map((element) => element.composition_key ?? 'composition_1'),
      ...step.components.flatMap((component) => component.type === 'visual_composition' ? [component.composition_key] : []),
    ]);
    const linkedCompositions = new Set(step.components.flatMap((component) => component.type === 'visual_composition' ? [component.composition_key] : []));
    const referencedCompositions = new Set<string>();
    for (const component of [...step.components].sort((a, b) => a.position - b.position)) {
      if (!/^[a-z][a-z0-9_]{0,39}$/.test(component.key) || componentKeys.has(component.key)) return false;
      if (!component.label.trim() || component.label.trim().length > 80) return false;
      if (!Number.isInteger(component.position) || component.position < 0 || component.position > 49 || componentPositions.has(component.position)) return false;
      if (!['full', 'half', 'third'].includes(component.width)) return false;
      if (typeof component.required !== 'boolean' || typeof component.show_on_card !== 'boolean') return false;
      if (!supportedTypes.has(component.type) && component.type !== 'visual_composition') return false;

      if (component.type === 'single_select') {
        if (component.presentation === 'canvas' && component.composition_key !== undefined && !linkedCompositions.has(component.composition_key)) return false;
        if (component.presentation === 'canvas' && linkedCompositions.size > 1 && component.composition_key === undefined) return false;
        if (!['select', 'cards', 'canvas'].includes(component.presentation) || ![undefined, 'single', 'multiple'].includes(component.selection_mode) || component.options.length < 1 || component.options.length > 50) return false;
        const labels = new Set<string>();
        const values = new Set<string>();
        for (const option of component.options) {
          if (!option.label.trim() || option.label.trim().length > 80 || labels.has(option.label.trim())) return false;
          const optionValue = option.value ?? option.label;
          if (!optionValue.trim() || optionValue.trim().length > 80 || values.has(optionValue.trim())) return false;
          if (option.composition_key !== undefined
            && (component.presentation !== 'select' || component.control !== undefined || !linkedCompositions.has(option.composition_key))) return false;
          if (option.description !== undefined && option.description.trim().length > 500) return false;
          if (option.condition) {
            if (!['all', 'any'].includes(option.condition.logic) || option.condition.rules.length < 1 || option.condition.rules.length > 20) return false;
            for (const rule of option.condition.rules) {
              if (!['equals', 'not_equals', 'contains', 'not_contains', 'is_filled', 'is_empty'].includes(rule.operator)) return false;
              const available = priorChoices.get(rule.component_key);
              const needsValue = ['equals', 'not_equals', 'contains', 'not_contains'].includes(rule.operator);
              if (!available || needsValue !== (rule.value !== undefined) || (rule.value !== undefined && (!rule.value.trim() || rule.value.length > 80 || !available.has(rule.value)))) return false;
            }
          }
          if (option.image_url !== undefined) {
            if (option.image_url.length > 2048) return false;
            try { if (new URL(option.image_url).protocol !== 'https:') return false; }
            catch { return false; }
          }
          const layout = [option.x, option.y, option.width, option.height, option.rotation];
          const hasLayout = layout.every((value) => value !== undefined);
          if ((component.presentation === 'canvas' && !hasLayout) || (layout.some((value) => value !== undefined) && !hasLayout)) return false;
          if (hasLayout && (!layout.every(Number.isFinite) || option.x! < 0 || option.y! < 0 || option.width! < 1 || option.height! < 1 || option.width! > 100 || option.height! > 100 || option.rotation! < -360 || option.rotation! > 360 || option.x! + option.width! > 100 || option.y! + option.height! > 100)) return false;
          labels.add(option.label.trim());
          values.add(optionValue.trim());
        }
        priorChoices.set(component.key, values);
      } else if (component.type === 'visual_composition') {
        if (component.condition) {
          if (!['all', 'any'].includes(component.condition.logic) || component.condition.rules.length < 1 || component.condition.rules.length > 20) return false;
          for (const rule of component.condition.rules) {
            const available = priorChoices.get(rule.component_key);
            const needsValue = ['equals', 'not_equals', 'contains', 'not_contains'].includes(rule.operator);
            if (!available || needsValue !== (rule.value !== undefined) || (rule.value !== undefined && !available.has(rule.value))) return false;
          }
        }
        if (!/^[a-z][a-z0-9_]{0,39}$/.test(component.composition_key) || !compositions.has(component.composition_key) || referencedCompositions.has(component.composition_key)) return false;
        referencedCompositions.add(component.composition_key);
      }

      componentKeys.add(component.key);
      componentPositions.add(component.position);
      componentCount++;
    }

    for (const element of step.elements ?? []) {
      if (!/^[a-z][a-z0-9_]{0,39}$/.test(element.key) || elementKeys.has(element.key)) return false;
      if (element.composition_key !== undefined && !/^[a-z][a-z0-9_]{0,39}$/.test(element.composition_key)) return false;
      if (linkedCompositions.size > 0 && (!element.composition_key || !linkedCompositions.has(element.composition_key))) return false;
      if (![element.x, element.y, element.width, element.height, element.rotation].every(Number.isFinite)) return false;
      if (element.x < 0 || element.x > 100 || element.y < 0 || element.y > 100) return false;
      if (element.width < 1 || element.width > 100 || element.height < 1 || element.height > 100) return false;
      if (element.x + element.width > 100 || element.y + element.height > 100) return false;
      if (element.rotation < -360 || element.rotation > 360) return false;
      if (element.type === 'text') {
        if (!element.text.trim() || element.text.trim().length > 500) return false;
      } else if (element.type === 'image') {
        if (element.description !== undefined && element.description.trim().length > 500) return false;
        if (element.image_url.length > 2048) return false;
        try { if (new URL(element.image_url).protocol !== 'https:') return false; }
        catch { return false; }
      } else {
        return false;
      }
      elementKeys.add(element.key);
      elementCount++;
    }

    stepKeys.add(step.key);
    stepPositions.add(step.position);
  }

  return componentCount <= 50 && elementCount <= 50;
}
