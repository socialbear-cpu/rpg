import{z}from'zod';import{storeMoneySchema}from'./store.js';
export const eventRewardPlanSchema=z.strictObject({item_id:z.uuid().nullable(),quantity:z.number().int().min(0).max(1000000),currency_amount:storeMoneySchema,xp_source_id:z.uuid().nullable()}).refine(v=>v.item_id===null?v.quantity===0:v.quantity>0);
export const eventRewardSaveSchema=eventRewardPlanSchema.safeExtend({expected_revision:z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)});
export const eventRewardSnapshotSchema=z.strictObject({...eventRewardPlanSchema.shape,item_name:z.string().nullable(),currency_name:z.string(),xp_name:z.string().nullable(),xp_type:z.enum(['daily_login','mission','fight','custom']).nullable(),xp_amount:z.number().int().min(0).max(1000000)});
export const eventRewardResultSchema=z.strictObject({event_revision:z.number().int().positive(),editable:z.boolean(),plan:eventRewardPlanSchema,snapshot:eventRewardSnapshotSchema.nullable(),grants:z.number().int().nonnegative()});
export type EventRewardPlan=z.infer<typeof eventRewardPlanSchema>;export type EventRewardResult=z.infer<typeof eventRewardResultSchema>;
