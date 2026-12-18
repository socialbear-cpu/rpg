import { z } from 'zod';
import { equipmentBonusFields, sheetEquipmentSlotSchema, sheetPrerequisitesSchema } from './game-systems.js';

const slotKey = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
export const itemEquipmentConfigurationSchema = z.strictObject({
  slot_keys: z.array(slotKey).min(1).max(20).refine((keys) => new Set(keys).size === keys.length),
  prerequisites: sheetPrerequisitesSchema,
  ...equipmentBonusFields,
  set_key: slotKey.optional(),
  bound: z.boolean().optional(),
});

export const characterEquipmentSchema = z.strictObject({
  slots: z.array(sheetEquipmentSlotSchema).max(20),
  candidates: z.array(z.strictObject({
    stack_id: z.uuid(),
    item_name: z.string(),
    slot_keys: z.array(slotKey).max(20),
    eligibility: z.enum(['eligible', 'not_configured', 'slot_unavailable', 'slot_occupied', 'category_mismatch', 'prerequisite_unmet', 'archived']),
  })),
  equipped: z.array(z.strictObject({ stack_id: z.uuid(), slot_keys: z.array(slotKey).min(1).max(20) })).max(20).optional(),
  active_sets: z.array(z.string()).max(20).optional(),
  modifiers: z.array(z.strictObject({ target_key: slotKey, amount: z.number().int() })).max(50).optional(),
});

export const equipmentChangeSchema = z.strictObject({ request_id: z.uuid(), stack_id: z.uuid(), equipped: z.boolean() });
export const equipmentChangeResultSchema = z.strictObject({ equipped: z.boolean() });
