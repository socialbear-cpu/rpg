import { z } from 'zod';
import { sheetEquipmentSlotSchema, sheetPrerequisitesSchema } from './game-systems.js';

const slotKey = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
export const itemEquipmentConfigurationSchema = z.strictObject({
  slot_keys: z.array(slotKey).min(1).max(20).refine((keys) => new Set(keys).size === keys.length),
  prerequisites: sheetPrerequisitesSchema,
});

export const characterEquipmentSchema = z.strictObject({
  slots: z.array(sheetEquipmentSlotSchema).max(20),
  candidates: z.array(z.strictObject({
    stack_id: z.uuid(),
    item_name: z.string(),
    slot_keys: z.array(slotKey).max(20),
    eligibility: z.enum(['eligible', 'not_configured', 'slot_unavailable', 'category_mismatch', 'prerequisite_unmet', 'archived']),
  })),
});
