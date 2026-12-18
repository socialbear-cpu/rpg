import { z } from 'zod';

export const creationKeySchema = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const label = z.string().trim().min(1).max(80);
const number = z.number().int().min(-1_000_000).max(1_000_000);
const answer = z.string().min(1).max(10000);
const optionValue = z.string().min(1).max(80);
const uniqueBy = <T>(entries: T[], key: (entry: T) => string) => entries.length === new Set(entries.map(key)).size;
const keys = z.array(creationKeySchema).min(1).max(20).refine((values) => uniqueBy(values, (value) => value));
const grants = z.strictObject({
  ability_keys: keys.optional(),
  effect_keys: keys.optional(),
  items: z.array(z.strictObject({ item_id: z.uuid(), quantity: z.number().int().min(1).max(1000) }))
    .max(20).refine((values) => uniqueBy(values, ({ item_id }) => item_id.toLowerCase())).optional(),
});
const prerequisite = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('attribute'), field_key: creationKeySchema, minimum: z.number().min(-1_000_000).max(1_000_000) }),
  z.strictObject({ kind: z.literal('choice'), field_key: creationKeySchema, value: optionValue }),
]);
const budgetField = z.strictObject({
  field_key: creationKeySchema, minimum: number, maximum: number,
  costs: z.array(z.number().int().min(0).max(1_000_000)).max(40).optional(),
}).refine(({ minimum, maximum, costs }) => maximum >= minimum && (!costs
  || (costs.length === maximum - minimum && costs.every((cost, index) => index === 0 || cost >= costs[index - 1]!))));
const budget = z.strictObject({
  key: creationKeySchema, label, points: z.number().int().min(0).max(1_000_000),
  fields: z.array(budgetField).min(1).max(20).refine((fields) => uniqueBy(fields, ({ field_key }) => field_key)),
});
const group = z.strictObject({
  field_key: creationKeySchema, minimum: z.number().int().min(0).max(50), maximum: z.number().int().min(1).max(50),
  options: z.array(z.strictObject({
    value: optionValue, prerequisites: z.array(prerequisite).min(1).max(10).optional(), grants: grants.optional(),
  })).max(50).refine((options) => uniqueBy(options, ({ value }) => value)).optional(),
}).refine(({ minimum, maximum }) => minimum <= maximum);
const template = z.strictObject({
  key: creationKeySchema, label,
  values: z.record(creationKeySchema, z.union([answer, z.number(), z.array(optionValue).max(50)]))
    .refine((values) => Object.keys(values).length <= 50),
  grants: grants.optional(),
});

export const sheetCreationSchema = z.strictObject({
  budgets: z.array(budget).max(10).refine((values) => uniqueBy(values, ({ key }) => key)).optional(),
  groups: z.array(group).max(20).refine((values) => uniqueBy(values, ({ field_key }) => field_key)).optional(),
  templates: z.array(template).max(20).refine((values) => uniqueBy(values, ({ key }) => key)).optional(),
  requires_approval: z.boolean().optional(),
});

export const creationRequestsSchema = z.strictObject({
  can_review: z.boolean(),
  requests: z.array(z.strictObject({
    id: z.uuid(), character_name: label, attributes: z.record(z.string(), z.unknown()),
    status: z.enum(['pending', 'approved', 'rejected']),
  })),
});
