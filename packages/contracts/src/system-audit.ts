import { z } from 'zod';

const resourceTypes = [
  'system', 'invitation', 'member', 'locality', 'locality_permission', 'store_item', 'store_offer', 'store_taxonomy',
  'stock', 'experience', 'progression', 'sheet', 'event', 'publication', 'poll', 'suggestion', 'admission', 'daily_rewards',
  'administration', 'currency', 'storefront', 'mission', 'mission_run', 'system_template', 'encounter', 'character', 'entity_template',
] as const;

export type SystemAuditResourceType = (typeof resourceTypes)[number];

export const systemAuditQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  actor_user_id: z.uuid().optional(),
  subject_user_id: z.uuid().optional(),
  resource_id: z.uuid().optional(),
  resource_type: z.enum(resourceTypes).optional(),
  action: z.string().max(64).regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(query => !query.from || !query.to || query.from < query.to, { message: 'Período inválido' });

const snapshot = z.record(z.string(), z.unknown()).nullable();
export const systemAuditSchema = z.strictObject({
  entries: z.array(z.strictObject({
    id: z.string(),
    actor_user_id: z.uuid().nullable(),
    actor_name: z.string().nullable(),
    subject_user_id: z.uuid().nullable().optional(),
    occurred_at: z.string(),
    action: z.string(),
    resource_type: z.string(),
    resource_id: z.uuid().nullable(),
    format_version: z.number().int().min(0).max(1),
    changes: z.strictObject({ before: snapshot, after: snapshot, fields_changed: z.array(z.string()) }).nullable(),
  })),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().min(1).max(100),
});

export type SystemAudit = z.infer<typeof systemAuditSchema>;
export type SystemAuditQuery = z.input<typeof systemAuditQuerySchema>;
