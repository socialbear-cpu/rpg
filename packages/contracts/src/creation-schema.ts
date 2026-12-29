import { z } from 'zod';
import { voiceRollInputSchema } from './voice-lobby.js';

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

const roll = voiceRollInputSchema.extend({
  field_key: creationKeySchema,
  dice_by_choice: z.strictObject({
    level_up: z.boolean().optional(),
    adjustment: z.strictObject({ kind: z.enum(['ability', 'value', 'modifier']), key: creationKeySchema }).optional(),
    field_key: creationKeySchema,
    options: z.array(z.strictObject({ option: optionValue, faces: voiceRollInputSchema.shape.faces }))
      .min(1).max(50).refine(entries => uniqueBy(entries, entry => entry.option)),
  }).optional(),
  result_key: creationKeySchema.optional(),
  bonuses: z.array(z.strictObject({
    field_key: creationKeySchema, option: optionValue, amount: z.number().int().min(-100).max(100),
  })).max(20).refine(entries => uniqueBy(entries, entry => JSON.stringify([entry.field_key, entry.option]))).optional(),
  keep: z.strictObject({ mode: z.enum(['highest', 'lowest']), count: z.number().int().min(1).max(20) }).optional(),
  attempts: z.number().int().min(1).max(100),
  minimum: z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).optional(),
  maximum: z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).optional(),
}).refine(({ keep, quantity, minimum, maximum }) => (!keep || keep.count <= quantity)
  && (minimum === undefined || maximum === undefined || minimum <= maximum));

export const sheetCreationSchema = z.strictObject({
  rolls: z.array(roll).max(50).refine((values) => uniqueBy(values, ({ field_key }) => field_key)).optional(),
  budgets: z.array(budget).max(10).refine((values) => uniqueBy(values, ({ key }) => key)).optional(),
  groups: z.array(group).max(20).refine((values) => uniqueBy(values, ({ field_key }) => field_key)).optional(),
  templates: z.array(template).max(20).refine((values) => uniqueBy(values, ({ key }) => key)).optional(),
  requires_approval: z.boolean().optional(),
});

export const creationRollSubmissionSchema = z.strictObject({
  draft_id: z.uuid(), revision: z.number().int().min(0).max(250000), request_id: z.uuid(),
});

export const creationRollInputSchema = creationRollSubmissionSchema.extend({ field_key: creationKeySchema, choice: optionValue.optional() });

const die = z.number().int().min(1).max(100);
const rollResult = z.strictObject({
  choice: optionValue.optional(),
  attempt: z.number().int().min(1).max(100), rolls: z.array(die).min(1).max(20),
  kept: z.array(die).min(1).max(20), total: z.number().int(),
});
export const creationRollDraftSchema = creationRollSubmissionSchema.omit({ request_id: true }).extend({
  results: z.record(z.string().regex(/^[a-z][a-z0-9_]{0,39}(?::[\s\S]{1,80})?$/), rollResult),
});
export const creationRollResultSchema = z.strictObject({
  revision: creationRollSubmissionSchema.shape.revision, result: rollResult,
});

export const creationRequestsSchema = z.strictObject({
  can_review: z.boolean(),
  requests: z.array(z.strictObject({
    id: z.uuid(), character_name: label, attributes: z.record(z.string(), z.unknown()),
    status: z.enum(['pending', 'approved', 'rejected']),
  })),
});
