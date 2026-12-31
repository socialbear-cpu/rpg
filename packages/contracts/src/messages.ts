import { z } from 'zod';

export const messageContentSchema = z.strictObject({ content: z.string().trim().min(1).max(2000) });
export const directMessageSchema = z.object({ id:z.uuid(),sender_user_id:z.uuid(),recipient_user_id:z.uuid(),content:z.string(),created_at:z.string() });
export const directConversationSchema = z.object({ id:z.uuid(),user_id:z.uuid(),display_name:z.string().nullable(),username:z.string().nullable(),content:z.string(),created_at:z.string(),sender_user_id:z.uuid().optional() });
export const socialGroupSchema = z.object({ id:z.uuid(),name:z.string(),owner_user_id:z.uuid(),created_at:z.iso.datetime({offset:true}) });
export const socialGroupMessageSchema = z.object({ id:z.uuid(),group_id:z.uuid(),sender_user_id:z.uuid(),content:z.string(),created_at:z.iso.datetime({offset:true}) });
export const socialGroupMemberSchema = z.object({user_id:z.uuid(),display_name:z.string(),username:z.string().nullable()});
const name=z.string().trim().min(1).max(80);
export const socialGroupActionSchemas={
 list:z.strictObject({}),read:z.strictObject({}),leave:z.strictObject({}),
 create:z.strictObject({name,user_ids:z.array(z.uuid()).default([])}),rename:z.strictObject({name}),send:messageContentSchema,
 add:z.strictObject({user_id:z.uuid()}),remove:z.strictObject({user_id:z.uuid()}),transfer:z.strictObject({user_id:z.uuid()}),
};
export const directConversationsSchema=z.object({conversations:z.array(directConversationSchema)});
export const directMessagesSchema=z.object({messages:z.array(directMessageSchema)});
export const groupDetailSchema=z.object({group:socialGroupSchema,members:z.array(socialGroupMemberSchema),messages:z.array(socialGroupMessageSchema)});
export type DirectMessage=z.infer<typeof directMessageSchema>;
export type DirectConversation=z.infer<typeof directConversationSchema>;
export type SocialGroup=z.infer<typeof socialGroupSchema>;
export type SocialGroupMember=z.infer<typeof socialGroupMemberSchema>;
export type SocialGroupMessage=z.infer<typeof socialGroupMessageSchema>;

const summary = z.object({
  id: z.uuid(), name: z.string(), preview: z.string().max(480),
  updatedAt: z.iso.datetime({ offset: true }),
  incomingAt: z.iso.datetime({ offset: true }).nullable(),
});
export const messageSummaries = {
  group: z.object({ entries: z.array(summary) }),
  system: z.object({ entries: z.array(summary.extend({ systemId: z.uuid(), systemName: z.string() })) }),
};
export type MessageSummaries = { [K in keyof typeof messageSummaries]: z.infer<(typeof messageSummaries)[K]> };
