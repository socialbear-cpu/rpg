// HTTP documentation and response serialization; request validation remains in Zod schemas.
import { diceFaces, maxActionRechargeMinutes } from '@rpg/contracts/sheet-expressions';
import { characterSheetViews } from '@rpg/contracts/sheet-views';
import { maxPrerequisiteMinimum, maxSheetPrerequisites } from '@rpg/contracts/sheet-prerequisites';
import { sheetCreationSchema } from '@rpg/contracts/creation-schema';
import { sheetMilestonesSchema } from '@rpg/contracts/progression';
import { z } from 'zod';

export const playModeJsonSchema = { type: 'array', minItems: 1, maxItems: 2, uniqueItems: true, items: { type: 'string', enum: ['text', 'voice'] } } as const;

export const systemJsonSchema = {
  type: 'object', required: ['id', 'slug', 'name', 'description', 'is_public', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'tags'], additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' }, slug: { type: 'string' }, name: { type: 'string' },
    description: { type: ['string', 'null'] },
    is_active: { type: 'boolean' },
    is_public: { type: 'boolean' },
    cover_image_path: { type: ['string', 'null'] },
    cover_focus_x: { type: 'integer', minimum: 0, maximum: 100 },
    cover_focus_y: { type: 'integer', minimum: 0, maximum: 100 },
    tags: { type: 'array', items: { type: 'object', required: ['slug', 'label'], additionalProperties: false, properties: { slug: { type: 'string' }, label: { type: 'string' } } } },
  },
} as const;

const conditionJsonSchema = {
  type: 'object', required: ['logic', 'rules'], additionalProperties: false,
  properties: {
    logic: { type: 'string', enum: ['all', 'any'] },
    rules: { type: 'array', minItems: 1, maxItems: 20, items: {
      type: 'object', required: ['component_key', 'operator'], additionalProperties: false,
      properties: {
        component_key: { type: 'string' },
        operator: { type: 'string', enum: ['equals', 'not_equals', 'contains', 'not_contains', 'is_filled', 'is_empty'] },
        value: { type: 'string' },
      },
    } },
  },
} as const;

const fieldJsonSchema = {
  type: 'object', required: ['key', 'label', 'type', 'required', 'position', 'show_on_card'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, label: { type: 'string', minLength: 1, maxLength: 80 },
    type: { type: 'string', enum: ['short_text', 'long_text', 'number', 'single_select'] },
    required: { type: 'boolean' }, position: { type: 'integer', minimum: 0, maximum: 49 },
    show_on_card: { type: 'boolean' },
    default_value:{anyOf:[{type:'string'},{type:'number'},{type:'array',items:{type:'string'}}]},
    formula:{$ref:'SheetExpression#'}, options: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'string', minLength: 1, maxLength: 80 } },
  },
} as const;

const optionJsonSchema = {
  type: 'object', required: ['label'], additionalProperties: false,
  properties: {
    label: { type: 'string', minLength: 1, maxLength: 80 }, value: { type: 'string', minLength: 1, maxLength: 80 },
    composition_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
    condition: conditionJsonSchema,
    image_url: { type: 'string', maxLength: 2048 }, description: { type: 'string', maxLength: 500 },
    x: { type: 'number', minimum: 0, maximum: 100 }, y: { type: 'number', minimum: 0, maximum: 100 },
    width: { type: 'number', minimum: 1, maximum: 100 }, height: { type: 'number', minimum: 1, maximum: 100 },
    rotation: { type: 'number', minimum: -360, maximum: 360 },
  },
} as const;

const componentJsonSchema = {
  type: 'object', required: ['key', 'label', 'required', 'position', 'width', 'show_on_card', 'type'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, label: { type: 'string', minLength: 1, maxLength: 80 },
    required: { type: 'boolean' }, position: { type: 'integer', minimum: 0, maximum: 49 }, width: { type: 'string', enum: ['full', 'half', 'third'] },
    show_on_card: { type: 'boolean' },
    views: { type: 'array', minItems: 1, maxItems: characterSheetViews.length, uniqueItems: true,
      items: { type: 'string', enum: characterSheetViews } },
    control: { oneOf: [
      { type: 'object', required: ['kind'], additionalProperties: false, properties: { kind: { enum: ['checkbox', 'repeater'] } } },
      { type: 'object', required: ['kind', 'source'], additionalProperties: false, properties: {
        kind: { enum: ['reference', 'collection'] }, source: { enum: ['actions', 'effects', 'resources'] },
      } },
    ] },
    access: { type: 'object', required: ['read', 'write'], additionalProperties: false, properties: {
      read: { enum: ['player', 'master'] },
      write: { enum: ['creation', 'player', 'master', 'evolution', 'read_only', 'action'] },
    } },
    default_value:{anyOf:[{type:'string'},{type:'number'},{type:'array',items:{type:'string'}}]},
    formula:{$ref:'SheetExpression#'}, type: { type: 'string', enum: ['short_text', 'long_text', 'number', 'single_select', 'visual_composition'] },
    presentation: { type: 'string', enum: ['select', 'cards', 'canvas'] }, selection_mode: { type: 'string', enum: ['single', 'multiple'] }, composition_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, condition: conditionJsonSchema,
    options: { type: 'array', minItems: 1, maxItems: 50, items: optionJsonSchema },
  },
} as const;

const visualElementJsonSchema = {
  type: 'object', required: ['key', 'type', 'x', 'y', 'width', 'height', 'rotation'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
    composition_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
    type: { type: 'string', enum: ['text', 'image'] },
    x: { type: 'number', minimum: 0, maximum: 100 }, y: { type: 'number', minimum: 0, maximum: 100 },
    width: { type: 'number', minimum: 1, maximum: 100 }, height: { type: 'number', minimum: 1, maximum: 100 },
    rotation: { type: 'number', minimum: -360, maximum: 360 },
    text: { type: 'string', minLength: 1, maxLength: 500 },
    image_url: { type: 'string', maxLength: 2048 }, description: { type: 'string', maxLength: 500 },
  },
} as const;

const resourceInteger = { type: 'integer', minimum: 0, maximum: 1_000_000 } as const;
const resourceAmount = { ...resourceInteger, minimum: 1 } as const;
const resourceRecovery = { oneOf: [
  { type: 'object', required: ['mode', 'amount'], additionalProperties: false,
    properties: { mode: { const: 'fixed' }, amount: resourceAmount } },
  { type: 'object', required: ['mode'], additionalProperties: false, properties: { mode: { const: 'full' } } },
] } as const;
const sheetResourceJsonSchema = {
  type: 'object', required: ['key', 'label', 'minimum', 'initial', 'maximum', 'edit_mode'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, label: { type: 'string', minLength: 1, maxLength: 80 },
    minimum: resourceInteger, initial: resourceInteger, maximum: resourceInteger,
    maximum_formula: { $ref: 'SheetExpression#' }, edit_mode: { type: 'string', enum: ['player', 'system_owner'] },
    spend_amount: resourceAmount,
    recovery: resourceRecovery, rest_recovery: resourceRecovery,
  },
} as const;

const prerequisiteFieldKey = { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' } as const;
const prerequisitesJsonSchema = { type: 'array', minItems: 1, maxItems: maxSheetPrerequisites, items: { oneOf: [
  { type: 'object', required: ['kind', 'minimum'], additionalProperties: false, properties: {
    kind: { const: 'level' }, minimum: { type: 'integer', minimum: 1, maximum: maxPrerequisiteMinimum },
  } },
  { type: 'object', required: ['kind', 'field_key', 'minimum'], additionalProperties: false, properties: {
    kind: { const: 'attribute' }, field_key: prerequisiteFieldKey,
    minimum: { type: 'number', minimum: -maxPrerequisiteMinimum, maximum: maxPrerequisiteMinimum },
  } },
  { type: 'object', required: ['kind', 'field_key', 'value'], additionalProperties: false, properties: {
    kind: { const: 'choice' }, field_key: prerequisiteFieldKey, value: { type: 'string', minLength: 1, maxLength: 80 },
  } },
] } } as const;

export const definitionJsonSchema = {
  type: 'object', required: ['version', 'steps'], additionalProperties: false,
  properties: {
    version: { const: 1 }, layout_mode: { type: 'string', enum: ['single_page', 'step_by_step'] },
    creation: z.toJSONSchema(sheetCreationSchema, { target: 'draft-7' }),
    milestones: z.toJSONSchema(sheetMilestonesSchema, { target: 'draft-7' }),
    steps: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', required: ['key', 'label', 'position', 'components'], additionalProperties: false, properties: { key: { type: 'string' }, label: { type: 'string' }, position: { type: 'integer' }, components: { type: 'array', maxItems: 50, items: componentJsonSchema }, elements: { type: 'array', maxItems: 50, items: visualElementJsonSchema } } } },
    resources: { type: 'array', maxItems: 20, items: sheetResourceJsonSchema },
    equipment_slots: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key','label'], additionalProperties: false,
      properties: {
        key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        label: { type: 'string', minLength: 1, maxLength: 80 },
        category_ids: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'string', format: 'uuid' } },
      },
    } },
    equipment_sets: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key','label','pieces'], additionalProperties: false,
      properties: {
        key: prerequisiteFieldKey, label: { type: 'string' }, pieces: { type: 'integer', minimum: 2, maximum: 20 },
        modifiers: { type: 'array', items: { type: 'object', required: ['target_key','amount'], additionalProperties: false,
          properties: { target_key: prerequisiteFieldKey, amount: { type: 'integer' } } } },
        effect_keys: { type: 'array', items: prerequisiteFieldKey }, ability_keys: { type: 'array', items: prerequisiteFieldKey },
      },
    } },
    abilities: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key', 'label', 'action_keys'], additionalProperties: false,
      properties: {
        key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        label: { type: 'string', minLength: 1, maxLength: 80 },
        description: { type: 'string', maxLength: 500 },
        action_keys: { type: 'array', minItems: 1, maxItems: 20, uniqueItems: true,
          items: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' } },
        grant_on_creation: { type: 'boolean' },
        prerequisites: prerequisitesJsonSchema,
      },
    } },
    actions: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key', 'label'], additionalProperties: false,
      properties: {
        key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        label: { type: 'string', minLength: 1, maxLength: 80 },
        description: { type: 'string', maxLength: 500 },
        resource_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        uses_per_rest: { type: 'integer', minimum: 1, maximum: 100 },
        recharge_minutes: { type: 'integer', minimum: 1, maximum: maxActionRechargeMinutes },
        requires_target: { type: 'boolean' },
        prerequisites: prerequisitesJsonSchema,
        field_change: { type: 'object', required: ['key', 'delta'], additionalProperties: false, properties: {
          key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
          delta: { type: 'integer', minimum: -1_000_000, maximum: 1_000_000 },
        } },
        roll: { type: 'object', required: ['faces', 'quantity', 'modifier'], additionalProperties: false, properties: {
          faces: { type: 'integer', enum: diceFaces },
          quantity: { type: 'integer', minimum: 1, maximum: 20 },
          modifier: { type: 'integer', minimum: -100, maximum: 100 },
          attribute_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
          keep: { type: 'object', required: ['mode', 'count'], additionalProperties: false, properties: {
            mode: { type: 'string', enum: ['highest', 'lowest'] }, count: { type: 'integer', minimum: 1, maximum: 20 },
          } },
          reroll: { type: 'object', required: ['direction', 'threshold'], additionalProperties: false, properties: {
            direction: { type: 'string', enum: ['at_or_below', 'at_or_above'] },
            threshold: { type: 'integer', minimum: 1, maximum: 100 },
          } },
          critical: { type: 'object', minProperties: 1, additionalProperties: false, properties: {
            success_at_or_above: { type: 'integer', minimum: 1, maximum: 100 },
            failure_at_or_below: { type: 'integer', minimum: 1, maximum: 100 },
          } },
          difficulty: { type: 'integer', minimum: -Number.MAX_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER },
          outcome_effects: { type: 'object', minProperties: 1, additionalProperties: false, properties: {
            success: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
            failure: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
          } },
        } },
      },
    } },
    modifiers: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key', 'label', 'target_key', 'amount'], additionalProperties: false,
      properties: {
        key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        label: { type: 'string', minLength: 1, maxLength: 80 },
        target_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        amount: { type: 'integer', minimum: -1_000_000, maximum: 1_000_000 },
      },
    } },
    rule_events: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key', 'label'], additionalProperties: false,
      properties: {
        key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        label: { type: 'string', minLength: 1, maxLength: 80 },
      },
    } },
    effects: { type: 'array', maxItems: 20, items: {
      type: 'object', required: ['key', 'label'], additionalProperties: false,
      properties: {
        key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        label: { type: 'string', minLength: 1, maxLength: 80 },
        description: { type: 'string', maxLength: 500 },
        duration_minutes: { type: 'integer', minimum: 1, maximum: 1440 },
        expires_on_event: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
        activate_on: { oneOf: [
          { enum: ['level_up', 'rest'] },
          { type: 'object', required: ['event', 'resource_key', 'direction', 'threshold'], additionalProperties: false,
            properties: {
              event: { const: 'resource_threshold' }, resource_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
              direction: { type: 'string', enum: ['at_or_below', 'at_or_above'] }, threshold: resourceInteger,
            },
          },
          { type: 'object', required: ['event', 'attribute_key', 'direction', 'threshold'], additionalProperties: false,
            properties: {
              event: { const: 'attribute_threshold' }, attribute_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
              direction: { type: 'string', enum: ['at_or_below', 'at_or_above'] },
              threshold: { type: 'number', minimum: -Number.MAX_SAFE_INTEGER, maximum: Number.MAX_SAFE_INTEGER },
            },
          },
          { type: 'object', required: ['event', 'action_key'], additionalProperties: false,
            properties: {
              event: { const: 'action_used' }, action_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
            },
          },
          { type: 'object', required: ['event', 'event_key'], additionalProperties: false,
            properties: {
              event: { const: 'custom_event' }, event_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
            },
          },
          { type: 'object', required: ['event', 'operation'], additionalProperties: false,
            properties: {
              event: { const: 'equipment_changed' }, operation: { type: 'string', enum: ['equip', 'unequip'] },
              slot_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
            },
          },
        ] },
        modifier: { type: 'object', required: ['target_key', 'amount'], additionalProperties: false,
          properties: {
            target_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
            amount: { type: 'integer', minimum: -1_000_000, maximum: 1_000_000 },
          } },
      },
    } },
  },
} as const;

export const characterJsonSchema = {
  type: 'object', required: ['id', 'game_system_id', 'character_name', 'attributes', 'status'], additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' }, game_system_id: { type: 'string', format: 'uuid' },
    character_name: { type: 'string' }, attributes: { type: 'object', additionalProperties: true }, status: { const: 'active' },
    sheet_revision: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
  },
} as const;
