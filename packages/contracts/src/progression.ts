import {z} from 'zod';
const positive=z.number().int().min(1).max(1_000_000);
export const progressionRuleSchema=z.discriminatedUnion('mode',[
 z.strictObject({mode:z.literal('linear'),cost:positive}),
 z.strictObject({mode:z.literal('progressive'),base:positive,increment:z.number().int().min(0).max(1_000_000)}),
 z.strictObject({mode:z.literal('custom'),thresholds:z.array(z.number().int().min(0).max(1_000_000_000_000)).min(2).max(500).refine(points=>points[0]===0&&points.every((v,i)=>i===0||v>points[i-1]!),'Marcos devem começar em zero e crescer estritamente.')}),
]);
export const progressionVersionSchema=z.strictObject({id:z.uuid(),revision:z.number().int().positive(),rule:progressionRuleSchema,created_at:z.iso.datetime({offset:true})});
export const progressionSettingsSchema=z.strictObject({active_version:progressionVersionSchema,existing_characters:z.number().int().nonnegative()});
export const progressionPreviewInputSchema=z.strictObject({rule:progressionRuleSchema,sample_xp:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1)});
export const progressionPublishInputSchema=z.strictObject({rule:progressionRuleSchema,expected_revision:z.number().int().positive(),application:z.literal('new_characters')});
export const progressionValuesSchema=z.strictObject({level:z.number().int().positive(),xp_in_level:z.number().int().nonnegative(),xp_to_next_level:z.number().int().positive()});
export const progressionPreviewSchema=z.strictObject({values:progressionValuesSchema,levels:z.array(z.strictObject({level:z.number().int().positive(),total_xp:z.number().int().nonnegative()})).max(20),preserved_characters:z.number().int().nonnegative()});
