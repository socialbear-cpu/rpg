import{systemModuleFlagsSchema}from'./system-modules.js';
import {evaluateSheetFields,sheetBinaryOperators,sheetFunctions,sheetModifierReferences,sheetProgressionReferences,sheetResourceReferences,validateSheetExpression,validateSheetFieldFormulas,type SheetExpression} from './sheet-expressions.js';
import { z } from 'zod';
import { classifyDiceCritical, criticalThresholdsAreValid, matchesDieReroll, maxActionRechargeMinutes, selectKeptDice, sheetActionsAreValid, sheetRuleEventsAreValid } from './sheet-expressions.js';
import { voiceRollInputSchema } from './voice-lobby.js';
import { isSheetRepeaterValue, normalizeSheetRepeater, sheetFieldControlIsValid, sheetReferenceSources } from './sheet-field-controls.js';
import { characterSheetViews, sheetCreationFieldMissing } from './sheet-views.js';
import { maxPrerequisiteMinimum, maxSheetPrerequisites, sheetPrerequisitesAreValid } from './sheet-prerequisites.js';
import { creationRollSubmissionSchema, sheetCreationSchema } from './creation-schema.js';
import { creationReferencesAreValid } from './sheet-creation.js';
import { sheetMilestonesSchema } from './progression.js';

const keySchema = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const labelSchema = z.string().trim().min(1).max(80);
const systemTagSlugsSchema = z.array(z.string().regex(/^[a-z][a-z0-9-]{0,39}$/))
  .max(5)
  .refine((tags) => new Set(tags).size === tags.length);
const playModesSchema = z.array(z.enum(['text', 'voice'])).min(1).max(2).refine((modes) => new Set(modes).size === modes.length);
const expressionSchema:z.ZodType<SheetExpression>=z.lazy(()=>z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('number'),value:z.number().finite().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER)}),
 z.strictObject({kind:z.literal('field'),key:keySchema}),
 z.strictObject({kind:z.literal('selection'),key:keySchema,option:z.string()}),
 z.strictObject({kind:z.literal('condition'),key:keySchema}),
 z.strictObject({kind:z.literal('resource'),key:keySchema,reference:z.enum(sheetResourceReferences)}),
 z.strictObject({kind:z.literal('progression'),reference:z.enum(sheetProgressionReferences)}),
 z.strictObject({kind:z.literal('modifier'),key:keySchema,reference:z.enum(sheetModifierReferences)}),
 z.strictObject({kind:z.literal('binary'),operator:z.enum(sheetBinaryOperators),left:expressionSchema,right:expressionSchema}),
 z.strictObject({kind:z.literal('call'),name:z.enum(sheetFunctions),args:z.array(expressionSchema).min(1).max(20)})]));
const boundedExpressionSchema=z.unknown().superRefine((value,context)=>{try{validateSheetExpression(value);}catch(error){context.addIssue({code:'custom',message:String(error)});}}).pipe(expressionSchema);
const componentBaseSchema = {
  key: keySchema,
  label: labelSchema,
  required: z.boolean(),
  position: z.number().int().min(0).max(49),
  width: z.enum(['full', 'half', 'third']),
  show_on_card: z.boolean(),
  default_value:z.union([z.string().max(10000),z.number().finite().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),z.array(z.string().max(80)).max(50)]).optional(),
  access: z.strictObject({
    read: z.enum(['player', 'master']),
    write: z.enum(['creation', 'player', 'master', 'evolution', 'read_only', 'action']),
  }).optional(),
  control: z.union([
    z.strictObject({ kind: z.literal('checkbox') }),
    z.strictObject({ kind: z.literal('repeater') }),
    z.strictObject({ kind: z.enum(['reference', 'collection']), source: z.enum(sheetReferenceSources) }),
  ]).optional(),
  views: z.array(z.enum(characterSheetViews)).min(1).max(characterSheetViews.length)
    .refine((views) => new Set(views).size === views.length).optional(),
};

const conditionSchema = z.strictObject({
  logic: z.enum(['all', 'any']),
  rules: z.array(z.strictObject({
    component_key: keySchema,
    operator: z.enum(['equals', 'not_equals', 'contains', 'not_contains', 'is_filled', 'is_empty']),
    value: z.string().trim().min(1).max(80).optional(),
  })).min(1).max(20),
}).superRefine((condition, context) => {
  condition.rules.forEach((rule, index) => {
    const needsValue = ['equals', 'not_equals', 'contains', 'not_contains'].includes(rule.operator);
    if (needsValue !== (rule.value !== undefined)) context.addIssue({ code: 'custom', message: 'Condition rule value does not match its operator', path: ['rules', index, 'value'] });
  });
});

const optionSchema = z.strictObject({
  label: labelSchema,
  value: z.string().trim().min(1).max(80).optional(),
  image_url: z.string().trim().url().max(2048).refine((value) => new URL(value).protocol === 'https:').optional(),
  description: z.string().trim().max(500).optional(),
  condition: conditionSchema.optional(),
  composition_key: keySchema.optional(),
  x: z.number().min(0).max(100).optional(),
  y: z.number().min(0).max(100).optional(),
  width: z.number().min(1).max(100).optional(),
  height: z.number().min(1).max(100).optional(),
  rotation: z.number().min(-360).max(360).optional(),
});

const selectOptionsSchema = z.array(optionSchema).min(1).max(50)
  .refine((options) => new Set(options.map(({ label }) => label)).size === options.length)
  .refine((options) => new Set(options.map(({ value, label }) => value ?? label)).size === options.length);

export const characterSheetComponentSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...componentBaseSchema, type: z.literal('short_text') }),
  z.strictObject({ ...componentBaseSchema, type: z.literal('long_text') }),
  z.strictObject({ ...componentBaseSchema, type: z.literal('number'),formula:boundedExpressionSchema.optional() }),
  z.strictObject({ ...componentBaseSchema, type: z.literal('visual_composition'), composition_key: keySchema, condition: conditionSchema.optional() }),
  z.strictObject({
    ...componentBaseSchema,
    type: z.literal('single_select'),
    presentation: z.enum(['select', 'cards', 'canvas']),
    selection_mode: z.enum(['single', 'multiple']).optional(),
    composition_key: keySchema.optional(),
    options: selectOptionsSchema,
  }),
]);

export type CharacterSheetComponent = z.infer<typeof characterSheetComponentSchema>;

const visualElementBaseSchema = {
  key: keySchema,
  composition_key: keySchema.optional(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  width: z.number().min(1).max(100),
  height: z.number().min(1).max(100),
  rotation: z.number().min(-360).max(360),
};

const visualElementSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...visualElementBaseSchema, type: z.literal('text'), text: z.string().trim().min(1).max(500) }),
  z.strictObject({
    ...visualElementBaseSchema,
    type: z.literal('image'),
    image_url: z.string().trim().url().max(2048).refine((value) => new URL(value).protocol === 'https:'),
    description: z.string().trim().max(500).optional(),
  }),
]).refine((element) => element.x + element.width <= 100 && element.y + element.height <= 100);

export type CharacterSheetVisualElement = z.infer<typeof visualElementSchema>;

export const characterSheetStepSchema = z.strictObject({
  key: keySchema,
  label: labelSchema,
  position: z.number().int().min(0).max(19),
  components: z.array(characterSheetComponentSchema).max(50),
  elements: z.array(visualElementSchema).max(50).optional(),
});

const resourceValueSchema = z.number().int().min(0).max(1_000_000);
const baseAttributeNumberSchema = z.number().finite().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER);
const sheetRevisionSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const resourceAmountSchema = resourceValueSchema.min(1);
const resourceRevisionSchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const recoverySchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('fixed'), amount: resourceAmountSchema }),
  z.strictObject({ mode: z.literal('full') }),
]).optional();
const resourceDefinitionSchema = z.strictObject({
  key: keySchema,
  label: labelSchema,
  minimum: resourceValueSchema,
  initial: resourceValueSchema,
  maximum: resourceValueSchema,
  maximum_formula: boundedExpressionSchema.optional(),
  edit_mode: z.enum(['player', 'system_owner']),
  spend_amount: resourceAmountSchema.optional(),
  recovery: recoverySchema,
  rest_recovery: recoverySchema,
});
export const sheetResourceDefinitionSchema = resourceDefinitionSchema.refine(
  ({ minimum, initial, maximum }) => minimum <= initial && initial <= maximum,
  { message: 'O valor inicial deve estar entre o mínimo e o máximo.', path: ['initial'] },
).refine(({ minimum, maximum, spend_amount }) => spend_amount === undefined || spend_amount <= maximum - minimum,
  { message: 'O custo deve caber entre o mínimo e o teto do recurso.', path: ['spend_amount'] });
export const characterResourcesSchema = z.strictObject({
  resources: z.array(resourceDefinitionSchema.omit({ maximum_formula: true }).extend({
    level_gain: z.strictObject({
      adjustment: z.number().int().min(-1_000_000).max(1_000_000).optional(),
      level: z.number().int().min(2).max(Number.MAX_SAFE_INTEGER),
      count: resourceValueSchema.min(1), faces: z.number().int().min(4).max(100),
      amount: resourceValueSchema.min(1), total: resourceValueSchema.min(1),
    }).optional(),
    current: resourceValueSchema,
    revision: resourceRevisionSchema,
    can_edit: z.boolean(),
  }).refine(({ minimum, current, maximum }) => minimum <= current && current <= maximum)).max(20),
});
export const characterResourceUpdateSchema = z.union([
  z.strictObject({ value: resourceValueSchema, expected_revision: resourceRevisionSchema }),
  z.strictObject({ operation: z.enum(['spend', 'recover']), expected_revision: resourceRevisionSchema }),
]);

const sheetRuleEventsSchema = z.array(z.strictObject({ key: keySchema, label: labelSchema }))
  .max(20).refine(sheetRuleEventsAreValid, 'As chaves dos eventos devem ser únicas.');

const effectDefinitionSchema = z.strictObject({
  key: keySchema, label: labelSchema, description: z.string().trim().max(500).optional(),
  duration_minutes: z.number().int().min(1).max(1440).optional(),
  expires_on_event: keySchema.optional(),
  combat_duration: z.strictObject({ unit: z.enum(['turn', 'round']), count: z.int().min(1).max(100) }).optional(),
  activate_on: z.union([
    z.enum(['level_up', 'rest']),
    z.strictObject({
      event: z.literal('resource_threshold'), resource_key: keySchema,
      direction: z.enum(['at_or_below', 'at_or_above']), threshold: resourceValueSchema,
    }),
    z.strictObject({
      event: z.literal('attribute_threshold'), attribute_key: keySchema,
      direction: z.enum(['at_or_below', 'at_or_above']), threshold: baseAttributeNumberSchema,
    }),
    z.strictObject({ event: z.literal('action_used'), action_key: keySchema }),
    z.strictObject({ event: z.literal('custom_event'), event_key: keySchema }),
    z.strictObject({ event: z.literal('equipment_changed'), operation: z.enum(['equip', 'unequip']), slot_key: keySchema.optional() }),
  ]).optional(),
  modifier: z.strictObject({
    target_key: keySchema, amount: z.number().int().min(-1_000_000).max(1_000_000),
  }).optional(),
});
const effectRevisionSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const characterEffectsSchema = z.strictObject({
  effects: z.array(effectDefinitionSchema.extend({
    active: z.boolean(), revision: effectRevisionSchema, expires_at: z.iso.datetime({ offset: true }).nullable(),
    remaining_steps: z.int().min(1).max(100).nullable().optional(),
  })).max(20),
  rule_events: sheetRuleEventsSchema.optional(),
  can_edit: z.boolean(),
  refresh_after_ms: z.number().int().positive().nullable(),
  expiry_blocked: z.boolean(),
});
export const characterEffectUpdateSchema = z.strictObject({ active: z.boolean(), expected_revision: effectRevisionSchema });
export const characterRuleEventRequestSchema = z.strictObject({ event_key: keySchema, request_id: z.uuid() });
export const characterRuleEventResultSchema = z.strictObject({
  event_key: keySchema, activated: z.boolean(), expired: z.number().int().min(0).max(20),
});
export const characterBaseAttributeUpdateSchema = z.strictObject({ value: baseAttributeNumberSchema, expected_revision: sheetRevisionSchema });
export const characterBaseAttributeResultSchema = z.strictObject({ sheet_revision: sheetRevisionSchema });
export const characterSheetFieldUpdateSchema = z.strictObject({
  value: z.union([z.null(), z.string().max(10000), baseAttributeNumberSchema, z.array(z.string().max(80)).max(50)]),
  expected_revision: sheetRevisionSchema,
});
export const characterRestRequestSchema = z.strictObject({ request_id: z.uuid() });
export const characterRestResultSchema = z.strictObject({
  applied: z.boolean(), resources_recovered: z.number().int().min(0).max(20), actions_restored: z.number().int().min(0).max(20),
});
export const characterActionRequestSchema = z.strictObject({ request_id: z.uuid() });
export const characterActionExecutionRequestSchema = characterActionRequestSchema.extend({
  target: z.strictObject({ table_id: z.uuid(), character_id: z.uuid() }).optional(),
});
const sheetActionRollSchema = voiceRollInputSchema.extend({
  attribute_key: keySchema.optional(),
  keep: z.strictObject({ mode: z.enum(['highest', 'lowest']), count: z.number().int().min(1).max(20) }).optional(),
  reroll: z.strictObject({ direction: z.enum(['at_or_below', 'at_or_above']), threshold: z.number().int().min(1).max(100) }).optional(),
  critical: z.strictObject({
    success_at_or_above: z.number().int().min(1).max(100).optional(),
    failure_at_or_below: z.number().int().min(1).max(100).optional(),
  }).optional(),
  difficulty: z.number().int().optional(),
  outcome_effects: z.strictObject({ success: keySchema.optional(), failure: keySchema.optional() }).optional(),
});
const dieValueSchema = z.number().int().min(1).max(100);
const diceValuesSchema = z.array(dieValueSchema).min(1).max(20);
const characterActionRollResultSchema = sheetActionRollSchema.extend({
  rolls: diceValuesSchema,
  kept: diceValuesSchema.optional(),
  replacements: z.array(dieValueSchema.nullable()).min(1).max(20).optional(),
  critical_result: z.enum(['none', 'success', 'failure', 'both']).optional(),
  outcome: z.enum(['success', 'failure']).optional(),
  applied_effect_key: keySchema.optional(),
  attribute_modifier: z.number().int().optional(),
  total: z.number().int(),
}).refine(({ faces, quantity, modifier, rolls, total, attribute_key, attribute_modifier, keep, kept, reroll, replacements,
  critical, critical_result, difficulty, outcome, outcome_effects, applied_effect_key }) => {
  if ((attribute_key === undefined) !== (attribute_modifier === undefined)
    || rolls.length !== quantity || rolls.some((value) => value > faces)) return false;
  if (reroll) {
    if (reroll.threshold > faces || replacements?.length !== quantity
      || replacements.some((value, index) => matchesDieReroll(rolls[index]!, reroll)
        ? value === null || value > faces : value !== null)) return false;
  } else if (replacements !== undefined) return false;
  const finalRolls = rolls.map((value, index) => replacements?.[index] ?? value);
  if (keep) {
    if (keep.count > quantity || kept?.length !== keep.count
      || selectKeptDice(finalRolls, keep).some((value, index) => value !== kept[index])) return false;
  } else if (kept !== undefined) return false;
  const counted = kept ?? finalRolls;
  if (critical) {
    if (!criticalThresholdsAreValid(faces, critical) || critical_result !== classifyDiceCritical(counted, critical)) return false;
  } else if (critical_result !== undefined) return false;
  const expectedOutcome = difficulty === undefined ? undefined : total >= difficulty ? 'success' : 'failure';
  if (outcome !== expectedOutcome) return false;
  if (outcome_effects && (!outcome || (outcome_effects.success === undefined && outcome_effects.failure === undefined))) return false;
  if (applied_effect_key !== undefined && (!outcome || outcome_effects?.[outcome] !== applied_effect_key)) return false;
  return counted.reduce((sum, value) => sum + value, modifier) + (attribute_modifier ?? 0) === total;
});
export const characterActionResultSchema = z.strictObject({
  action_key: keySchema, cost: resourceValueSchema, roll: characterActionRollResultSchema.optional(),
  target: z.strictObject({ character_id: z.uuid(), character_name: z.string() }).optional(),
});
export const characterActionHistorySchema = z.strictObject({
  executions: z.array(characterActionResultSchema.extend({
    request_id: z.uuid(), executed_at: z.iso.datetime({ offset: true }),
  })).max(20),
  next_cursor: z.uuid().nullable(),
});
export const characterActionUsesSchema = z.strictObject({
  actions: z.array(z.strictObject({
    key: keySchema, remaining: z.number().int().min(0).max(100),
    recharges_at: z.iso.datetime({ offset: true }).optional(),
    recharge_remaining_seconds: z.number().int().min(1).max(maxActionRechargeMinutes * 60).optional(),
  })).max(20),
});

export const sheetPrerequisitesSchema = z.array(z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('level'), minimum: z.number().int().min(1).max(maxPrerequisiteMinimum) }),
  z.strictObject({ kind: z.literal('attribute'), field_key: keySchema, minimum: z.number().finite().min(-maxPrerequisiteMinimum).max(maxPrerequisiteMinimum) }),
  z.strictObject({ kind: z.literal('choice'), field_key: keySchema, value: z.string().min(1).max(80) }),
])).min(1).max(maxSheetPrerequisites).optional();

export const sheetEquipmentSlotSchema = z.strictObject({
  key: keySchema,
  label: labelSchema,
  category_ids: z.array(z.uuid()).min(1).max(20).refine((ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length).optional(),
});

const equipmentBonusKeys = z.array(keySchema).min(1).max(20).refine((keys) => new Set(keys).size === keys.length).optional();
export const equipmentBonusFields = {
  modifiers: z.array(z.strictObject({
    target_key: keySchema, amount: z.number().int().min(-1_000_000).max(1_000_000),
  })).min(1).max(20).refine((items) => new Set(items.map(({ target_key }) => target_key)).size === items.length).optional(),
  ability_keys: equipmentBonusKeys,
  effect_keys: equipmentBonusKeys,
};

const sheetAbilitySchema = z.strictObject({
  key: keySchema,
  label: labelSchema,
  description: z.string().trim().max(500).optional(),
  action_keys: z.array(keySchema).min(1).max(20).refine((keys) => new Set(keys).size === keys.length),
  grant_on_creation: z.boolean().optional(),
  prerequisites: sheetPrerequisitesSchema,
});

export const characterAbilitiesSchema = z.strictObject({
  can_manage: z.boolean(),
  abilities: z.array(z.strictObject({ key: keySchema, active: z.boolean(), manual: z.boolean(), eligible: z.boolean().optional() })).max(20),
  available_action_keys: z.array(keySchema).max(20),
});
export const characterAbilityUpdateSchema = z.strictObject({ granted: z.boolean() });

export const characterSheetDefinitionSchema = z.strictObject({
  version: z.literal(1),
  layout_mode: z.enum(['single_page', 'step_by_step']).optional(),
  steps: z.array(characterSheetStepSchema).min(1).max(20),
  creation: sheetCreationSchema.optional(),
  milestones: sheetMilestonesSchema.optional(),
  resources: z.array(sheetResourceDefinitionSchema).max(20).refine(
    (resources) => new Set(resources.map(({ key }) => key)).size === resources.length,
    'As chaves dos recursos devem ser únicas.',
  ).optional(),
  modifiers: z.array(z.strictObject({
    key: keySchema, label: labelSchema, target_key: keySchema, amount: z.number().int().min(-1_000_000).max(1_000_000),
    formula: boundedExpressionSchema.optional(),
  })).max(20).optional(),
  effects: z.array(effectDefinitionSchema).max(20).optional(),
  rule_events: sheetRuleEventsSchema.optional(),
  abilities: z.array(sheetAbilitySchema).max(20).optional(),
  equipment_slots: z.array(sheetEquipmentSlotSchema).max(20)
    .refine((slots) => new Set(slots.map(({ key }) => key)).size === slots.length).optional(),
  equipment_sets: z.array(z.strictObject({
    key: keySchema, label: labelSchema, pieces: z.number().int().min(2).max(20), ...equipmentBonusFields,
  })).max(20).refine((sets) => new Set(sets.map(({ key }) => key)).size === sets.length).optional(),
  actions: z.array(z.strictObject({
    key: keySchema, label: labelSchema, description: z.string().trim().max(500).optional(),
    resource_key: keySchema.optional(), roll: sheetActionRollSchema.optional(), uses_per_rest: z.number().int().min(1).max(100).optional(),
    recharge_minutes: z.number().int().min(1).max(maxActionRechargeMinutes).optional(),
    requires_target: z.boolean().optional(),
    prerequisites: sheetPrerequisitesSchema,
    field_change: z.strictObject({ key: keySchema, delta: z.number().int().min(-1_000_000).max(1_000_000).refine((value) => value !== 0) }).optional(),
  })).max(20).optional(),
}).superRefine((definition, context) => {
  const fields = definition.steps.flatMap((step) => step.components);
  for (const effect of definition.effects ?? []) {
    if (effect.combat_duration && (effect.duration_minutes !== undefined || effect.expires_on_event !== undefined)) {
      context.addIssue({ code: 'custom', message: 'Escolha uma única duração para a condição.', path: ['effects', effect.key, 'combat_duration'] });
    }
  }
  for (const set of definition.equipment_sets ?? []) {
    if (set.modifiers?.some((entry) => !fields.some((field) => field.key === entry.target_key
      && field.type === 'number' && !field.formula && field.access?.read !== 'master'))
      || set.ability_keys?.some((key) => !definition.abilities?.some((entry) => entry.key === key))
      || set.effect_keys?.some((key) => !definition.effects?.some((entry) => entry.key === key))) {
      context.addIssue({ code: 'custom', message: 'Confira os bônus do conjunto.', path: ['equipment_sets', set.key] });
    }
  }
  const abilities = definition.abilities ?? [];
  for (const catalog of ['actions', 'abilities'] as const) {
    for (const entry of definition[catalog] ?? []) {
      if (entry.prerequisites && !sheetPrerequisitesAreValid(entry.prerequisites, fields)) {
        context.addIssue({ code: 'custom', message: 'Confira os campos, opções e valores dos pré-requisitos.',
          path: [catalog, entry.key, 'prerequisites'] });
      }
    }
  }
  const actionKeys = new Set(definition.actions?.map(({ key }) => key));
  if (new Set(abilities.map(({ key }) => key)).size !== abilities.length
    || abilities.some(({ action_keys }) => action_keys.some((key) => !actionKeys.has(key)))) {
    context.addIssue({ code: 'custom', message: 'Confira as chaves e as ações vinculadas às habilidades.', path: ['abilities'] });
  }
  for (const step of definition.steps) {
    const missing = sheetCreationFieldMissing(step.components);
    if (missing) context.addIssue({ code: 'custom',
      message: 'Campos obrigatórios fora da criação precisam de um valor inicial.', path: ['steps', step.key, missing.key, 'views'] });
  }
  const hiddenFields = fields.filter(({ access }) => access?.read === 'master');
  const canCreate = (field: CharacterSheetComponent) => !field.access || ['creation', 'player'].includes(field.access.write);
  for (const field of fields) {
    if (!sheetFieldControlIsValid(field, definition)) {
      context.addIssue({ code: 'custom', message: 'Confira o controle e as referências do campo.', path: ['steps', field.key, 'control'] });
    }
    if (!field.access) continue;
    const calculated = field.type === 'number' && !!field.formula;
    const { read, write } = field.access;
    if (field.type === 'visual_composition' || (calculated && write !== 'read_only')
      || (read === 'master' && (field.show_on_card || !['master', 'read_only'].includes(write)))
      || (write === 'action' && field.type !== 'number')
      || (field.required && !calculated && !canCreate(field) && field.default_value === undefined)) {
      context.addIssue({ code: 'custom', message: 'Confira o acesso e o valor inicial do campo.', path: ['steps', field.key, 'access'] });
    }
  }
  for (const action of definition.actions ?? []) {
    if (action.field_change && !fields.some((field) => field.key === action.field_change?.key
      && field.type === 'number' && !field.formula && field.access?.write === 'action')) {
      context.addIssue({ code: 'custom', message: 'A ação deve alterar um campo numérico autorizado.', path: ['actions', action.key] });
    }
  }
  if (hiddenFields.length && !characterSheetDefinitionSchema.safeParse({
    ...definition, steps: definition.steps.map((step) => ({
      ...step, components: step.components.filter(({ access }) => access?.read !== 'master'),
    })),
  }).success) {
    context.addIssue({ code: 'custom', message: 'A parte visível da ficha não pode depender de campos ocultos.', path: ['steps'] });
  }
  if (!sheetActionsAreValid(definition.actions ?? [], definition.resources ?? [], fields, definition.effects ?? [])) {
    context.addIssue({ code: 'custom', message: 'Confira os custos, atributos, rolagens e condições das ações.', path: ['actions'] });
  }
  const stepKeys = new Set<string>();
  const stepPositions = new Set<number>();
  const componentKeys = new Set<string>();
  const elementKeys = new Set<string>();

  const priorSelectableComponents = new Map<string, Set<string>>();
  [...definition.steps].sort((a, b) => a.position - b.position).forEach((step, stepIndex) => {
    if (stepKeys.has(step.key)) {
      context.addIssue({ code: 'custom', message: 'Step keys must be unique', path: ['steps', stepIndex, 'key'] });
    }
    if (stepPositions.has(step.position)) {
      context.addIssue({ code: 'custom', message: 'Step positions must be unique', path: ['steps', stepIndex, 'position'] });
    }
    stepKeys.add(step.key);
    stepPositions.add(step.position);

    const componentPositions = new Set<number>();
    const compositionKeys = new Set([
      ...(step.elements ?? []).map((element) => element.composition_key ?? 'composition_1'),
      ...step.components.flatMap((component) => component.type === 'visual_composition' ? [component.composition_key] : []),
    ]);
    const linkedCompositionKeys = new Set(step.components.flatMap((component) => component.type === 'visual_composition' ? [component.composition_key] : []));
    const referencedCompositions = new Set<string>();
    [...step.components].sort((a, b) => a.position - b.position).forEach((component, componentIndex) => {
      if (componentKeys.has(component.key)) {
        context.addIssue({ code: 'custom', message: 'Component keys must be unique', path: ['steps', stepIndex, 'components', componentIndex, 'key'] });
      }
      if (componentPositions.has(component.position)) {
        context.addIssue({ code: 'custom', message: 'Component positions must be unique within a step', path: ['steps', stepIndex, 'components', componentIndex, 'position'] });
      }
      componentKeys.add(component.key);
      componentPositions.add(component.position);

      if (component.type === 'single_select') {
        if (component.presentation === 'canvas' && component.composition_key && !linkedCompositionKeys.has(component.composition_key)) {
          context.addIssue({ code: 'custom', message: 'Canvas choices must reference a composition in this step', path: ['steps', stepIndex, 'components', componentIndex, 'composition_key'] });
        }
        component.options.forEach((option, optionIndex) => {
          if (option.composition_key !== undefined
            && (component.presentation !== 'select' || component.control !== undefined || !linkedCompositionKeys.has(option.composition_key))) {
            context.addIssue({ code: 'custom', message: 'A opção deve apontar para uma composição visual da mesma etapa.',
              path: ['steps', stepIndex, 'components', componentIndex, 'options', optionIndex, 'composition_key'] });
          }
          option.condition?.rules.forEach((rule, ruleIndex) => {
            const priorValues = priorSelectableComponents.get(rule.component_key);
            if (!priorValues || (rule.value !== undefined && !priorValues.has(rule.value))) {
              context.addIssue({ code: 'custom', message: 'Option conditions must reference an earlier choice and one of its values', path: ['steps', stepIndex, 'components', componentIndex, 'options', optionIndex, 'condition', 'rules', ruleIndex] });
            }
          });
          const layout = [option.x, option.y, option.width, option.height, option.rotation];
          const hasLayout = layout.every((value) => value !== undefined);
          const hasPartialLayout = layout.some((value) => value !== undefined) && !hasLayout;
          if (component.presentation === 'canvas' && !hasLayout) {
            context.addIssue({ code: 'custom', message: 'Canvas options require complete positioning', path: ['steps', stepIndex, 'components', componentIndex, 'options', optionIndex] });
          } else if (hasPartialLayout) {
            context.addIssue({ code: 'custom', message: 'Option positioning must include all layout values', path: ['steps', stepIndex, 'components', componentIndex, 'options', optionIndex] });
          }
          if (hasLayout && (option.x! + option.width! > 100 || option.y! + option.height! > 100)) {
            context.addIssue({ code: 'custom', message: 'Option positioning exceeds the canvas', path: ['steps', stepIndex, 'components', componentIndex, 'options', optionIndex] });
          }
        });
        priorSelectableComponents.set(component.key, new Set(component.options.map((option) => option.value ?? option.label)));
      } else if (component.type === 'visual_composition') {
        component.condition?.rules.forEach((rule, ruleIndex) => {
          const priorValues = priorSelectableComponents.get(rule.component_key);
          if (!priorValues || (rule.value !== undefined && !priorValues.has(rule.value))) {
            context.addIssue({ code: 'custom', message: 'Composition conditions must reference an earlier choice and one of its values', path: ['steps', stepIndex, 'components', componentIndex, 'condition', 'rules', ruleIndex] });
          }
        });
        if (!compositionKeys.has(component.composition_key) || referencedCompositions.has(component.composition_key)) {
          context.addIssue({ code: 'custom', message: 'Visual composition must reference a unique composition in this step', path: ['steps', stepIndex, 'components', componentIndex, 'composition_key'] });
        }
        referencedCompositions.add(component.composition_key);
      }
    });

    step.elements?.forEach((element, elementIndex) => {
      if (elementKeys.has(element.key)) {
        context.addIssue({ code: 'custom', message: 'Visual element keys must be unique', path: ['steps', stepIndex, 'elements', elementIndex, 'key'] });
      }
      elementKeys.add(element.key);
    });

  });

  for(const field of fields){
   if(field.default_value!==undefined){const v=field.default_value;const valid=field.type==='number'?typeof v==='number':field.type==='short_text'||field.type==='long_text'?typeof v==='string':field.type==='single_select'?(field.selection_mode==='multiple'?Array.isArray(v)&&new Set(v).size===v.length&&v.every(x=>field.options.some(o=>(o.value??o.label)===x)):typeof v==='string'&&field.options.some(o=>(o.value??o.label)===v)):false;if(field.required&&((typeof v==='string'&&!v.trim())||(Array.isArray(v)&&v.length===0)))context.addIssue({code:'custom',message:'Required default cannot be empty',path:['steps']});if(!valid)context.addIssue({code:'custom',message:'Default does not match field type',path:['steps']});}
  }
  if (!creationReferencesAreValid(definition)) {
    context.addIssue({ code: 'custom', message: 'Referência inválida nas regras de criação', path: ['creation'] });
  }
  if (definition.milestones?.some(({choices})=>choices.some((choice)=>
    Object.keys(choice.attributes??{}).some((key)=>!fields.some((field)=>field.key===key&&field.type==='number'
      &&!field.formula&&field.access?.read==='player'&&field.access.write==='evolution'))
    || Object.keys(choice.resources??{}).some((key)=>!definition.resources?.some((entry)=>entry.key===key))
    || choice.ability_keys?.some((key)=>!definition.abilities?.some((entry)=>entry.key===key))
  ))) context.addIssue({code:'custom',message:'Referência inválida nas recompensas de evolução',path:['milestones']});
  try {
    validateSheetFieldFormulas(fields, definition.resources, definition.modifiers, definition.effects,
      definition.actions, definition.rule_events, definition.equipment_slots);
  } catch (error) {
    context.addIssue({ code: 'custom', message: String(error), path: ['steps'] });
  }
  if (definition.steps.reduce((total, step) => total + step.components.length, 0) > 50) {
    context.addIssue({ code: 'custom', message: 'A character sheet cannot have more than 50 components', path: ['steps'] });
  }
  if (definition.steps.reduce((total, step) => total + (step.elements?.length ?? 0), 0) > 50) {
    context.addIssue({ code: 'custom', message: 'A character sheet cannot have more than 50 visual elements', path: ['steps'] });
  }

});

export const characterSheetDefinitionWriteSchema = characterSheetDefinitionSchema.superRefine((definition, context) => {
  definition.steps.forEach((step, stepIndex) => {
    const compositionKeys = step.components
      .filter((component): component is Extract<CharacterSheetComponent, { type: 'visual_composition' }> => component.type === 'visual_composition')
      .map((component) => component.composition_key);
    if (compositionKeys.length === 0) return;
    const validKeys = new Set(compositionKeys);

    step.elements?.forEach((element, elementIndex) => {
      if (element.composition_key === undefined ? compositionKeys.length > 1 : !validKeys.has(element.composition_key)) {
        context.addIssue({ code: 'custom', message: 'Visual elements must reference a composition in this step', path: ['steps', stepIndex, 'elements', elementIndex, 'composition_key'] });
      }
    });

    step.components.forEach((component, componentIndex) => {
      if (component.type === 'single_select'
        && component.presentation === 'canvas'
        && (component.composition_key === undefined ? compositionKeys.length > 1 : !validKeys.has(component.composition_key))) {
        context.addIssue({ code: 'custom', message: 'Canvas choices must reference a composition in this step', path: ['steps', stepIndex, 'components', componentIndex, 'composition_key'] });
      }
    });
  });
});

export type CharacterSheetStep = z.infer<typeof characterSheetStepSchema>;
export type CharacterSheetDefinition = z.infer<typeof characterSheetDefinitionSchema>;

function compositionForCanvasChoice(
  step: CharacterSheetStep,
  component: Extract<CharacterSheetComponent, { type: 'single_select' }>,
) {
  const compositions = step.components
    .filter((candidate): candidate is Extract<CharacterSheetComponent, { type: 'visual_composition' }> => candidate.type === 'visual_composition')
    .sort((a, b) => a.position - b.position);
  const compositionKey = component.composition_key ?? (compositions.length === 1 ? compositions[0]?.composition_key : undefined);
  return compositions.find((composition) => composition.composition_key === compositionKey);
}

const legacyFieldBaseSchema = {
  key: keySchema,
  label: labelSchema,
  required: z.boolean(),
  position: z.number().int().min(0).max(49),
  show_on_card: z.boolean(),
};

export const legacyCharacterSheetFieldSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...legacyFieldBaseSchema, type: z.literal('short_text') }),
  z.strictObject({ ...legacyFieldBaseSchema, type: z.literal('long_text') }),
  z.strictObject({ ...legacyFieldBaseSchema, type: z.literal('number') }),
  z.strictObject({ ...legacyFieldBaseSchema, type: z.literal('single_select'), options: z.array(labelSchema).min(1).max(50) }),
]);

export const legacyCharacterSheetFieldsSchema = z.array(legacyCharacterSheetFieldSchema).max(50).superRefine((fields, context) => {
  const keys = new Set<string>();
  const positions = new Set<number>();
  fields.forEach((field, index) => {
    if (keys.has(field.key)) context.addIssue({ code: 'custom', message: 'Field keys must be unique', path: [index, 'key'] });
    if (positions.has(field.position)) context.addIssue({ code: 'custom', message: 'Field positions must be unique', path: [index, 'position'] });
    keys.add(field.key);
    positions.add(field.position);
  });
});

export type LegacyCharacterSheetField = z.infer<typeof legacyCharacterSheetFieldSchema>;

export function legacyFieldsToDefinition(fields: LegacyCharacterSheetField[]): CharacterSheetDefinition {
  const components = [...fields].sort((a, b) => a.position - b.position).map((field, position) => {
    const base = { key: field.key, label: field.label, required: field.required, position, width: 'full' as const, show_on_card: field.show_on_card };
    if (field.type === 'single_select') {
      return { ...base, type: field.type, presentation: 'select' as const, options: field.options.map((label) => ({ label })) };
    }
    return { ...base, type: field.type };
  });

  return { version: 1, steps: [{ key: 'step_1', label: 'Etapa 1', position: 0, components }] };
}

export const createSystemInputSchema = z.strictObject({
  access_mode: z.enum(['public','approval','invite_only','password']).default('public'),
  password: z.string().min(8).max(72).refine(value => new TextEncoder().encode(value).length <= 72).optional(),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(10000).nullable().optional(),
  definition: characterSheetDefinitionWriteSchema,
  play_mode: playModesSchema.optional(),
  tags: systemTagSlugsSchema,
}).refine(value => (value.access_mode === 'password') === (value.password !== undefined));

export const updateGameSystemInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(10000).nullable(),
  is_public: z.boolean(),
  password: z.string().min(8).max(72).optional(),
  play_mode: playModesSchema.optional(),
  tags: systemTagSlugsSchema,
  cover_image_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/i).nullable(),
  cover_focus_x: z.number().int().min(0).max(100),
  cover_focus_y: z.number().int().min(0).max(100),
});

export const createCharacterInputSchema = z.strictObject({
  character_name: z.string().trim().min(1).max(80),
  attributes: z.record(z.string(), z.unknown()),
  system_password: z.string().max(72).optional(),
  creation_template: keySchema.optional(),
  creation_rolls: creationRollSubmissionSchema.optional(),
});

export const systemTagOptionSchema = z.strictObject({
  slug: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  label: z.string().trim().min(1).max(50),
});

const systemRecordSchema = z.strictObject({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  is_active: z.boolean().optional(),
  is_public: z.boolean().default(true),
  access_mode:z.enum(['public','password','invite_only','approval']).optional(),
  access_revision:z.number().int().positive().optional(),
  modules:systemModuleFlagsSchema.optional(),
  modules_revision:z.number().int().positive().optional(),
  cover_image_path: z.string().nullable().default(null),
  cover_focus_x: z.number().int().min(0).max(100).default(50),
  cover_focus_y: z.number().int().min(0).max(100).default(50),
  tags: z.array(z.string()).default([]),
});

// Legacy RPCs still return play_mode. Discard it at the storage boundary.
export const storedGameSystemSchema = systemRecordSchema
  .extend({ play_mode: playModesSchema.optional() })
  .transform(({ play_mode: _legacy, ...system }) => system);

export const gameSystemSchema = z.strictObject({
  ...systemRecordSchema.shape,
  tags: z.array(systemTagOptionSchema),
});

export const updateGameSystemResultSchema = z.strictObject({
  status: z.enum(['updated', 'not_owner', 'not_found', 'password_required', 'password_too_short', 'password_too_long', 'invalid_details','conflict']),
  system: storedGameSystemSchema.nullable(),
});

export const gameSystemLifecycleResultSchema = z.strictObject({
  status: z.enum(['archived', 'activated', 'deleted', 'not_owner', 'not_found', 'invalid_action', 'unauthorized', 'email_confirmation_required']),
  is_active: z.boolean().optional(),
});

export const joinGameSystemResultSchema = z.strictObject({ status: z.enum(['ok', 'unauthorized', 'not_found', 'password_required', 'invalid_password', 'rate_limited','invitation_required','approval_required','forbidden']) });

export const gameSystemsResponseSchema = z.strictObject({
  systems: z.array(gameSystemSchema),
});

export const systemTagOptionsResponseSchema = z.strictObject({
  tags: z.array(systemTagOptionSchema),
});

export const createGameSystemResultSchema = z.strictObject({
  status: z.literal('created'),
  system: storedGameSystemSchema,
  definition: characterSheetDefinitionSchema,
});

export const characterSheetResponseSchema = z.strictObject({
  game_system_id: z.uuid(),
  publication_id: z.uuid().optional(),
  definition: characterSheetDefinitionSchema,
});

export const systemCharacterSchema = z.strictObject({
  id: z.uuid(),
  game_system_id: z.uuid(),
  character_name: z.string(),
  attributes: z.record(z.string(), z.unknown()),
  sheet_revision: sheetRevisionSchema.optional(),
  status: z.literal('active'),
});

export const systemCharactersResponseSchema = z.strictObject({
  characters: z.array(systemCharacterSchema),
});
export const characterSheetRecordSchema = z.strictObject({
  game_system_id: z.uuid(), definition: characterSheetDefinitionSchema, character: systemCharacterSchema, can_manage: z.boolean(),
});

export const createSystemCharacterResultSchema = z.union([
  z.strictObject({ character: systemCharacterSchema }),
  z.strictObject({ request_id: z.uuid(), status: z.literal('pending') }),
]);

function hasValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  return value !== undefined && value !== null;
}

function characterSheetConditionMatches(condition: z.infer<typeof conditionSchema> | undefined, values: Record<string, unknown>): boolean {
  if (!condition) return true;
  const matches = condition.rules.map((rule) => {
    const current = values[rule.component_key];
    const filled = hasValue(current);
    if (rule.operator === 'is_filled') return filled;
    if (rule.operator === 'is_empty') return !filled;
    const equals = Array.isArray(current) ? current.includes(rule.value ?? '') : current === rule.value;
    const contains = Array.isArray(current) ? current.includes(rule.value ?? '') : typeof current === 'string' && current.includes(rule.value ?? '');
    if (rule.operator === 'equals') return equals;
    if (rule.operator === 'not_equals') return !equals;
    if (rule.operator === 'contains') return contains;
    return !contains;
  });
  return condition.logic === 'all' ? matches.every(Boolean) : matches.some(Boolean);
}

function characterSheetOptionIsAvailable(option: z.infer<typeof optionSchema>, values: Record<string, unknown>): boolean {
  return characterSheetConditionMatches(option.condition, values);
}

export function characterAttributesSchemaFor(definition: CharacterSheetDefinition) {
  const orderedSteps = [...definition.steps].sort((a, b) => a.position - b.position);
  const components = orderedSteps.flatMap((step) => step.components);

  return z.record(z.string(), z.unknown()).transform((attributes, context) => {
    try {
      return evaluateSheetFields(components, attributes, undefined, (resolved) => {
        for (const step of orderedSteps) {
          for (const component of [...step.components].sort((a, b) => a.position - b.position)) {
            if (component.type !== 'single_select' || Object.hasOwn(attributes, component.key)) continue;
            const composition = component.presentation === 'canvas' ? compositionForCanvasChoice(step, component) : undefined;
            if (composition && !characterSheetConditionMatches(composition.condition, resolved)) {
              delete resolved[component.key];
              continue;
            }
            const allowed = new Set(component.options
              .filter((option) => characterSheetOptionIsAvailable(option, resolved))
              .map((option) => option.value ?? option.label));
            const value = resolved[component.key];
            if (Array.isArray(value)) {
              const retained = value.filter((entry) => allowed.has(entry));
              if (retained.length > 0) resolved[component.key] = retained;
              else delete resolved[component.key];
            } else if (typeof value !== 'string' || !allowed.has(value)) {
              delete resolved[component.key];
            }
          }
        }
        return resolved;
      }, definition.resources, definition.modifiers, definition.effects);
    } catch (error) {
      context.addIssue({ code: 'custom', message: String(error) });
      return z.NEVER;
    }
  }).superRefine((attributes, context) => {
    const componentKeys = new Set(components.map((component) => component.key));
    Object.keys(attributes).forEach((key) => {
      if (!componentKeys.has(key)) context.addIssue({ code: 'custom', message: 'Unknown character attribute', path: [key] });
    });

    for (const step of orderedSteps) {
      for (const component of [...step.components].sort((a, b) => a.position - b.position)) {
        if (component.type === 'visual_composition') {
          if (Object.hasOwn(attributes, component.key)) context.addIssue({ code: 'custom', message: 'Visual composition cannot store a character attribute', path: [component.key] });
          continue;
        }
        let unassociatedCanvasChoice = false;
        if (component.type === 'single_select' && component.presentation === 'canvas') {
          const composition = compositionForCanvasChoice(step, component);
          unassociatedCanvasChoice = step.components.some((item) => item.type === 'visual_composition') && !composition;
          if (composition && !characterSheetConditionMatches(composition.condition, attributes)) {
            if (Object.hasOwn(attributes, component.key)) context.addIssue({ code: 'custom', message: 'Hidden canvas choice cannot store a character attribute', path: [component.key] });
            continue;
          }
        }
        const visibleOptions = component.type === 'single_select' ? component.options.filter((option) => characterSheetOptionIsAvailable(option, attributes)) : null;
        if (!Object.hasOwn(attributes, component.key)) {
          if (component.required && !unassociatedCanvasChoice && (visibleOptions === null || visibleOptions.length > 0)) context.addIssue({ code: 'custom', message: 'Required character attribute is missing', path: [component.key] });
          continue;
        }

        const value = attributes[component.key];
        if (!component.required && !hasValue(value)) continue;

        if (component.type === 'short_text' || component.type === 'long_text') {
          if (typeof value !== 'string' || (component.required && value.trim().length === 0)
            || (component.control?.kind === 'repeater' && !isSheetRepeaterValue(value))) {
            context.addIssue({ code: 'custom', message: 'Character attribute must be nonblank text', path: [component.key] });
          }
          continue;
        }

        if (component.type === 'number') {
          if (typeof value !== 'number' || !Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER) {
            context.addIssue({ code: 'custom', message: 'Character attribute must be a finite number', path: [component.key] });
          }
          continue;
        }

        const allowedValues = new Set(visibleOptions!.map((option) => option.value ?? option.label));
        if (component.selection_mode === 'multiple') {
          if (!Array.isArray(value) || value.some((selected) => typeof selected !== 'string' || !allowedValues.has(selected)) || new Set(value).size !== value.length || (component.required && value.length === 0)) {
            context.addIssue({ code: 'custom', message: 'Character attribute must match configured options', path: [component.key] });
          }
        } else if (typeof value !== 'string' || !allowedValues.has(value)) {
          context.addIssue({ code: 'custom', message: 'Character attribute must match a configured option', path: [component.key] });
        }
      }
    }
  }).transform((attributes) => {
    const normalized: Record<string, unknown> = {};
    for (const step of orderedSteps) {
      for (const component of [...step.components].sort((a, b) => a.position - b.position)) {
        if (component.type === 'visual_composition') continue;
        if (component.type === 'single_select' && component.presentation === 'canvas') {
          const composition = compositionForCanvasChoice(step, component);
          if (composition && !characterSheetConditionMatches(composition.condition, attributes)) continue;
        }
        const value = attributes[component.key];
        if (value === undefined || value === null) continue;
        if (typeof value === 'string') {
          const trimmed = component.control?.kind === 'repeater' ? normalizeSheetRepeater(value) : value.trim();
          if (!trimmed) continue;
          normalized[component.key] = trimmed;
        } else if (Array.isArray(value)) {
          const allowedValues = new Set(component.type === 'single_select' ? component.options.map((option) => option.value ?? option.label) : []);
          const selected = [...new Set(value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0 && allowedValues.has(item)))];
          if (selected.length > 0) normalized[component.key] = selected;
        } else {
          normalized[component.key] = value;
        }
      }
    }
    return normalized;
  });
}

export type CreateSystemInput = z.infer<typeof createSystemInputSchema>;
export type UpdateGameSystemInput = z.infer<typeof updateGameSystemInputSchema>;
export type CreateCharacterInput = z.infer<typeof createCharacterInputSchema>;
export type GameSystem = z.infer<typeof gameSystemSchema>;
export type SystemCharacter = z.infer<typeof systemCharacterSchema>;
