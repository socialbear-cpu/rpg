import type {SheetExpression} from '../sheet-expressions.js';
import type { SheetEquipmentSet, SheetEquipmentSlot } from './equipment.js';

export type CharacterSheetFieldType = 'short_text' | 'long_text' | 'number' | 'single_select';

export interface CharacterSheetField {
  key: string;
  label: string;
  type: CharacterSheetFieldType;
  required: boolean;
  position: number;
  show_on_card: boolean;
  default_value?:string|number|string[]|undefined;
  options?: string[];
  option_labels?: Record<string, string>;
}

export interface CharacterSheetOption {
  label: string;
  value?: string;
  condition?: CharacterSheetCondition;
  composition_key?: string;
  image_url?: string;
  description?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
}

export interface CharacterSheetCondition {
  logic: 'all' | 'any';
  rules: Array<{ component_key: string; operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'is_filled' | 'is_empty'; value?: string }>;
}

export interface CharacterSheetVisualElementBase {
  key: string;
  composition_key?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export type CharacterSheetVisualElement =
  | (CharacterSheetVisualElementBase & { type: 'text'; text: string })
  | (CharacterSheetVisualElementBase & { type: 'image'; image_url: string; description?: string });

export interface SheetFieldAccess {
  read: 'player' | 'master';
  write: 'creation' | 'player' | 'master' | 'evolution' | 'read_only' | 'action';
}

export type SheetReferenceSource = 'actions' | 'effects' | 'resources';
export type CharacterSheetView = 'creation' | 'overview' | 'session' | 'evolution' | 'master';

export type SheetFieldControl =
  | { kind: 'checkbox' }
  | { kind: 'repeater' }
  | { kind: 'reference' | 'collection'; source: SheetReferenceSource };

export interface CharacterSheetComponentBase {
  key: string;
  label: string;
  required: boolean;
  position: number;
  width: 'full' | 'half' | 'third';
  show_on_card: boolean;
  default_value?:string|number|string[]|undefined;
  access?: SheetFieldAccess | undefined;
  control?: SheetFieldControl | undefined;
  views?: CharacterSheetView[] | undefined;
}

export type CharacterSheetComponent =
  | (CharacterSheetComponentBase & { type: 'short_text' })
  | (CharacterSheetComponentBase & { type: 'long_text' })
  | (CharacterSheetComponentBase & { type: 'number';formula?:SheetExpression|undefined })
  | (CharacterSheetComponentBase & { type: 'single_select'; presentation: 'select' | 'cards' | 'canvas'; selection_mode?: 'single' | 'multiple'; composition_key?: string; options: CharacterSheetOption[] })
  | (CharacterSheetComponentBase & { type: 'visual_composition'; composition_key: string; condition?: CharacterSheetCondition });

export interface CharacterSheetStep {
  key: string;
  label: string;
  position: number;
  components: CharacterSheetComponent[];
  elements?: CharacterSheetVisualElement[];
}

export type CharacterSheetLayoutMode = 'single_page' | 'step_by_step';

export type SheetResourceRecovery = { mode: 'fixed'; amount: number } | { mode: 'full' };
export type CharacterResourceOperation = 'spend' | 'recover';

export interface SheetResourceDefinition {
  key: string;
  label: string;
  minimum: number;
  initial: number;
  maximum: number;
  maximum_formula?: SheetExpression | undefined;
  edit_mode: 'player' | 'system_owner';
  spend_amount?: number | undefined;
  recovery?: SheetResourceRecovery | undefined;
  rest_recovery?: SheetResourceRecovery | undefined;
}

export interface CharacterResource extends Omit<SheetResourceDefinition, 'maximum_formula'> {
  level_gain?: { adjustment?: number | undefined; level: number; count: number; faces: number; amount: number; total: number } | undefined;
  current: number;
  revision: number;
  can_edit: boolean;
}

export interface CharacterResources {
  resources: CharacterResource[];
}

export type CharacterResourceUpdate =
  | { value: number; expected_revision: number }
  | { operation: CharacterResourceOperation; expected_revision: number };

export interface SheetModifierDefinition {
  key: string;
  label: string;
  target_key: string;
  amount: number;
  formula?: SheetExpression | undefined;
}

export interface SheetResourceThresholdTrigger {
  event: 'resource_threshold';
  resource_key: string;
  direction: 'at_or_below' | 'at_or_above';
  threshold: number;
}

export interface SheetAttributeThresholdTrigger {
  event: 'attribute_threshold';
  attribute_key: string;
  direction: SheetResourceThresholdTrigger['direction'];
  threshold: number;
}

export interface SheetActionUsedTrigger {
  event: 'action_used';
  action_key: string;
}

export interface SheetRuleEventDefinition {
  key: string;
  label: string;
}

export interface SheetCustomEventTrigger {
  event: 'custom_event';
  event_key: string;
}

export interface SheetEquipmentTrigger {
  event: 'equipment_changed';
  operation: 'equip' | 'unequip';
  slot_key?: string | undefined;
}

export interface SheetEffectDefinition {
  key: string;
  label: string;
  description?: string | undefined;
  modifier?: Pick<SheetModifierDefinition, 'target_key' | 'amount'> | undefined;
  duration_minutes?: number | undefined;
  expires_on_event?: string | undefined;
  combat_duration?: { unit: 'turn' | 'round'; count: number } | undefined;
  activate_on?: 'level_up' | 'rest' | SheetResourceThresholdTrigger | SheetAttributeThresholdTrigger
    | SheetActionUsedTrigger | SheetCustomEventTrigger | SheetEquipmentTrigger | undefined;
}

export interface CharacterEffect extends SheetEffectDefinition {
  active: boolean;
  revision: number;
  expires_at: string | null;
  remaining_steps?: number | null | undefined;
}

export interface CharacterEffects {
  effects: CharacterEffect[];
  rule_events?: SheetRuleEventDefinition[] | undefined;
  can_edit: boolean;
  refresh_after_ms: number | null;
  expiry_blocked: boolean;
}

export interface CharacterEffectUpdate {
  active: boolean;
  expected_revision: number;
}

export interface CharacterRuleEventRequest {
  event_key: string;
  request_id: string;
}

export interface CharacterRuleEventResult {
  event_key: string;
  activated: boolean;
  expired: number;
}

export interface CharacterBaseAttributeUpdate {
  value: number;
  expected_revision: number;
}
export interface CharacterSheetFieldUpdate {
  value: string | number | string[] | null;
  expected_revision: number;
}

export interface CharacterBaseAttributeResult {
  sheet_revision: number;
}

export interface CharacterRestRequest {
  request_id: string;
}

export interface CharacterRestResult {
  applied: boolean;
  resources_recovered: number;
  actions_restored: number;
}

export interface SheetActionRollKeep {
  mode: 'highest' | 'lowest';
  count: number;
}

export interface SheetActionReroll {
  direction: 'at_or_below' | 'at_or_above';
  threshold: number;
}

export interface SheetActionCritical {
  success_at_or_above?: number | undefined;
  failure_at_or_below?: number | undefined;
}

export type SheetActionCriticalResult = 'none' | 'success' | 'failure' | 'both';

export interface SheetActionOutcomeEffects {
  success?: string | undefined;
  failure?: string | undefined;
}

export interface SheetActionRoll {
  faces: number;
  quantity: number;
  modifier: number;
  attribute_key?: string | undefined;
  keep?: SheetActionRollKeep | undefined;
  reroll?: SheetActionReroll | undefined;
  critical?: SheetActionCritical | undefined;
  difficulty?: number | undefined;
  outcome_effects?: SheetActionOutcomeEffects | undefined;
}

export interface CharacterActionRollResult extends SheetActionRoll {
  rolls: number[];
  kept?: number[] | undefined;
  replacements?: Array<number | null> | undefined;
  critical_result?: SheetActionCriticalResult | undefined;
  outcome?: 'success' | 'failure' | undefined;
  applied_effect_key?: string | undefined;
  total: number;
  attribute_modifier?: number | undefined;
}

export type SheetPrerequisite =
  | { kind: 'level'; minimum: number }
  | { kind: 'attribute'; field_key: string; minimum: number }
  | { kind: 'choice'; field_key: string; value: string };

export interface SheetActionDefinition {
  key: string;
  label: string;
  description?: string | undefined;
  resource_key?: string | undefined;
  uses_per_rest?: number | undefined;
  recharge_minutes?: number | undefined;
  requires_target?: boolean | undefined;
  roll?: SheetActionRoll | undefined;
  field_change?: { key: string; delta: number } | undefined;
  prerequisites?: SheetPrerequisite[] | undefined;
}

export interface CharacterActionRequest {
  request_id: string;
  target?: { table_id: string; character_id: string } | undefined;
}

export interface CharacterActionResult {
  action_key: string;
  cost: number;
  target?: { character_id: string; character_name: string } | undefined;
  roll?: CharacterActionRollResult | undefined;
}

export interface CharacterActionExecution extends CharacterActionResult {
  request_id: string;
  executed_at: string;
}

export interface CharacterActionHistory {
  executions: CharacterActionExecution[];
  next_cursor: string | null;
}

export interface CharacterActionUses {
  actions: Array<{ key: string; remaining: number; recharges_at?: string; recharge_remaining_seconds?: number }>;
}

export interface SheetAbilityDefinition {
  key: string;
  label: string;
  description?: string | undefined;
  action_keys: string[];
  grant_on_creation?: boolean | undefined;
  prerequisites?: SheetPrerequisite[] | undefined;
}

export interface CharacterAbilities {
  can_manage: boolean;
  abilities: Array<{ key: string; active: boolean; manual: boolean; eligible?: boolean }>;
  available_action_keys: string[];
}

export interface CharacterAbilityUpdate {
  granted: boolean;
}

export interface CharacterSheetDefinition {
  version: 1;
  layout_mode?: CharacterSheetLayoutMode;
  steps: CharacterSheetStep[];
  resources?: SheetResourceDefinition[];
  modifiers?: SheetModifierDefinition[];
  effects?: SheetEffectDefinition[];
  actions?: SheetActionDefinition[];
  abilities?: SheetAbilityDefinition[];
  equipment_slots?: SheetEquipmentSlot[];
  equipment_sets?: SheetEquipmentSet[];
  rule_events?: SheetRuleEventDefinition[];
  creation?: import('./creation.js').SheetCreation | undefined;
  milestones?: import('./progression.js').SheetMilestone[] | undefined;
}
