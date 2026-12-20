import { z } from 'zod';

export const systemModuleFlagsSchema = z.strictObject({
  inventory: z.boolean(),
  economy: z.boolean(),
  store: z.boolean(),
  trading: z.boolean(),
  experience: z.boolean(),
  daily_rewards: z.boolean(),
  events: z.boolean(),
  community: z.boolean(),
  resources: z.boolean().optional(),
  abilities: z.boolean().optional(),
  effects: z.boolean().optional(),
  combat: z.boolean().optional(),
  npcs: z.boolean().optional(),
  missions: z.boolean().optional(),
});

export const systemModulesInputSchema = z.strictObject({
  modules: systemModuleFlagsSchema,
  expected_revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export const systemModulePreviewSchema = z.strictObject({
  blocked: z.boolean(),
  reasons: z.array(z.string()),
  counts: z.strictObject({
    pending_trades: z.number().int().nonnegative(),
    active_events: z.number().int().nonnegative(),
    active_encounters: z.number().int().nonnegative().optional(),
    active_npcs: z.number().int().nonnegative().optional(),
    active_missions: z.number().int().nonnegative().optional(),
    open_polls: z.number().int().nonnegative().optional(),
    pending_milestones: z.number().int().nonnegative().optional(),
  }),
});

export const systemModulesSchema = systemModulePreviewSchema.extend({
  modules: systemModuleFlagsSchema,
  revision: z.number().int().positive(),
});

export const systemModulesConflictSchema = z.strictObject({
  error: z.string(),
  preview: systemModulePreviewSchema.optional(),
});

export type SystemModuleFlags = z.infer<typeof systemModuleFlagsSchema>;
export type SystemModuleKey = keyof SystemModuleFlags;
export type SystemModules = z.infer<typeof systemModulesSchema>;
export type SystemModulesInput = z.infer<typeof systemModulesInputSchema>;
export type SystemModulePreview = z.infer<typeof systemModulePreviewSchema>;
