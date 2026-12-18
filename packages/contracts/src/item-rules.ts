import { z } from 'zod';
import { sheetPrerequisitesSchema } from './game-systems.js';

const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const keys = z.array(key).max(20).refine((values) => new Set(values).size === values.length);
const measure = z.number().min(0).max(1_000_000);
const customText = z.string().refine((value) => [...value].length <= 500).meta({ maxLength: 500 });
const properties = z.strictObject({
  weight: measure.optional(),
  capacity: measure.optional(),
  durability: measure.int().optional(),
  uses: measure.int().min(1).optional(),
  custom: z.record(key, z.union([customText, z.number().min(-1_000_000).max(1_000_000), z.boolean()]))
    .refine((values) => Object.keys(values).length <= 20).optional(),
});

const consumable = z.strictObject({
  prerequisites: sheetPrerequisitesSchema,
  recover: z.strictObject({ resource_key: key, amount: z.number().int().min(1).max(1_000_000) }).optional(),
  apply_conditions: keys.optional(),
  remove_conditions: keys.optional(),
  action_key: key.optional(),
  grant_ability: z.strictObject({ key, duration_minutes: z.number().int().min(1).max(1440) }).optional(),
}).refine((rule) => Boolean(rule.recover || rule.apply_conditions?.length || rule.remove_conditions?.length
  || rule.action_key || rule.grant_ability), 'Configure pelo menos um efeito de consumo.')
  .refine(({ apply_conditions, remove_conditions }) => !apply_conditions?.some((effect) => remove_conditions?.includes(effect)),
    'Uma condição só pode ser aplicada ou removida pelo mesmo consumível.');

export const itemRulesSchema = z.strictObject({ properties: properties.optional(), consumable: consumable.optional() });
export const itemConsumptionSchema = z.strictObject({ stack_id: z.uuid(), request_id: z.uuid() });
export const itemConsumptionResultSchema = z.strictObject({
  quantity: z.number().int().min(0).max(2_147_483_647),
  recovered: measure.int(),
});
