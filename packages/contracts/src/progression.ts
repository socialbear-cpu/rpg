import {z} from 'zod';
const positive=z.number().int().min(1).max(1_000_000);
export const progressionRuleSchema=z.discriminatedUnion('mode',[
 z.strictObject({mode:z.literal('linear'),cost:positive,max_level:positive.optional()}),
 z.strictObject({mode:z.literal('progressive'),base:positive,increment:z.number().int().min(0).max(1_000_000),max_level:positive.optional()}),
 z.strictObject({mode:z.literal('custom'),max_level:positive.optional(),extrapolate:z.boolean().optional(),thresholds:z.array(z.number().int().min(0).max(1_000_000_000_000)).min(2).max(500).refine(points=>points[0]===0&&points.every((v,i)=>i===0||v>points[i-1]!),'Marcos devem começar em zero e crescer estritamente.')}),
]);
export const progressionVersionSchema=z.strictObject({id:z.uuid(),revision:z.number().int().positive(),rule:progressionRuleSchema,created_at:z.iso.datetime({offset:true})});
export const progressionSettingsSchema=z.strictObject({active_version:progressionVersionSchema,existing_characters:z.number().int().nonnegative()});
export const progressionPreviewInputSchema=z.strictObject({rule:progressionRuleSchema,sample_xp:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1)});
export const progressionPublishInputSchema=z.strictObject({rule:progressionRuleSchema,expected_revision:z.number().int().positive(),application:z.literal('new_characters')});
export const progressionValuesSchema=z.strictObject({level:z.number().int().positive(),xp_in_level:z.number().int().nonnegative(),xp_to_next_level:z.number().int().nonnegative()});
export const progressionPreviewSchema=z.strictObject({values:progressionValuesSchema,levels:z.array(z.strictObject({level:z.number().int().positive(),total_xp:z.number().int().nonnegative()})).max(20),preserved_characters:z.number().int().nonnegative()});

export const milestoneKeySchema=z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const label=z.string().trim().min(1).max(80);
const unique=<T>(values:T[], key:(entry:T)=>string)=>new Set(values.map(key)).size===values.length;
const attributeDeltas=z.record(milestoneKeySchema,z.number().int().min(-1_000_000).max(1_000_000).refine((value)=>value!==0));
const resourceIncrements=z.record(milestoneKeySchema,positive);
const choice=z.strictObject({
 key:milestoneKeySchema,label,
 attributes:attributeDeltas.refine((entries)=>Object.keys(entries).length<=10).optional(),
 resources:resourceIncrements.refine((entries)=>Object.keys(entries).length<=10).optional(),
 ability_keys:z.array(milestoneKeySchema).max(20).refine((keys)=>unique(keys,(key)=>key)).optional(),
});
export const sheetMilestonesSchema=z.array(z.strictObject({
 key:milestoneKeySchema,label,level:z.number().int().min(2).max(1_000_000).optional(),requires_approval:z.boolean().optional(),
 after:z.strictObject({milestone_key:milestoneKeySchema,choice_key:milestoneKeySchema}).optional(),
 choices:z.array(choice).min(1).max(10).refine((values)=>unique(values,({key})=>key)),
})).max(30).refine((entries)=>unique(entries,({key})=>key)&&entries.every(({after},index)=>!after||
 entries.slice(0,index).some(({key,choices})=>key===after.milestone_key&&choices.some(({key})=>key===after.choice_key))));
export const characterMilestonesSchema=z.strictObject({entries:z.array(z.strictObject({
 key:milestoneKeySchema,status:z.enum(['locked','available','pending','granted','rejected']),choice_key:milestoneKeySchema.optional(),
})).max(30)});
export const milestoneQueueSchema=z.strictObject({entries:z.array(z.strictObject({
 character_id:z.uuid(),character_name:label,milestone_key:milestoneKeySchema,milestone_label:label,choice_label:label,
})).max(50)});
export const milestoneResultSchema=z.strictObject({status:z.enum(['pending','granted','rejected'])});
export const milestoneClaimSchema=z.strictObject({choice_key:milestoneKeySchema});
export const milestoneReviewSchema=z.strictObject({decision:z.enum(['granted','rejected'])});
export const progressionCreditSchema=z.strictObject({character_id:z.uuid(),source_id:z.uuid(),request_id:z.uuid()});
export const progressionCreditResultSchema=z.strictObject({amount:positive});
