import { z } from 'zod';
import { roomSettingsInputSchema, rolePermissionSchema, userPermissionSchema } from './chats.js';
import { systemEventSchema } from './system-events.js';
const uuid = z.uuid();
const count = z.number().int().nonnegative();
const role = z.enum(['owner', 'mod', 'user']);
export const memberStatusSchema = z.enum(['active', 'suspended', 'removed']);
export const administrativeLocationKindSchema = z.enum(['locality', 'arena', 'voice']);
const locationStatus = z.enum(['active', 'archived']);
const imagePath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/i);
export const administrativeListQuerySchema = z.strictObject({
 query: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(1).default(1), page_size: z.coerce.number().int().min(1).max(100).default(20),
 role: role.optional(), member_status: memberStatusSchema.optional(), kind: administrativeLocationKindSchema.optional(), location_status: locationStatus.optional(), availability: z.enum(['available', 'full']).optional(),
});
export const administrativeLocationInputSchema = z.strictObject({
 name: z.string().trim().min(1).max(80), description: z.string().trim().max(2000).nullable(), kind: administrativeLocationKindSchema,
 featured: z.boolean(), sort_order: count, is_visible: z.boolean(), image_path: imagePath.nullable(), max_players: z.number().int().min(1).max(2147483647).nullable(),
 roles: z.array(rolePermissionSchema).max(3), users: z.array(userPermissionSchema).max(1000),
}).refine(v => new Set(v.roles.map(r=>r.role)).size === v.roles.length && new Set(v.users.map(r=>r.user_id)).size === v.users.length, 'Duplicate permission rules');
export const administrativeCharacterSchema = z.strictObject({id:uuid,name:z.string(),status:z.string()});
export const administrativeMemberSchema = z.strictObject({user_id:uuid,username:z.string().nullable(),display_name:z.string(),role,status:memberStatusSchema,joined_at:z.iso.datetime({offset:true}),characters:z.array(administrativeCharacterSchema)});
export const administrativeActivitySchema = z.strictObject({id:z.number().int(),actor_name:z.string(),action:z.string(),resource_id:uuid.nullable(),occurred_at:z.iso.datetime({offset:true})});
export const administrativeLocationSchema = z.strictObject({id:uuid,name:z.string(),description:z.string().nullable(),kind:administrativeLocationKindSchema,status:locationStatus,featured:z.boolean(),sort_order:count,is_visible:z.boolean(),image_path:imagePath.nullable(),max_players:z.number().int().positive().nullable(),player_count:count});
export const administrativeLocationDetailSchema = z.strictObject({location:administrativeLocationSchema,settings:roomSettingsInputSchema,members:z.array(z.strictObject({user_id:uuid,display_name:z.string(),role})),participants:z.array(z.strictObject({user_id:uuid,display_name:z.string(),characters:z.array(administrativeCharacterSchema)}))});
export const administrativeOverviewSchema = z.strictObject({counts:z.strictObject({members:count,characters:count,localities:count}),upcoming_events:z.array(systemEventSchema),activities:z.array(administrativeActivitySchema),pending_configuration:z.array(z.string())});
export const moderatorPermissionsSchema = z.strictObject({
  revision: count,
  permissions: z.array(z.enum(['edit', 'order', 'archive', 'remove'])).max(4).refine(values => new Set(values).size === values.length),
});
export const administrativeMemberPageSchema = z.strictObject({moderation:moderatorPermissionsSchema.optional(),members:z.array(administrativeMemberSchema),total:count,page:z.number().int().positive(),page_size:z.number().int().min(1).max(100)});
export const administrativeLocationPageSchema = z.strictObject({moderation:moderatorPermissionsSchema.optional(),locations:z.array(administrativeLocationSchema),total:count,page:z.number().int().positive(),page_size:z.number().int().min(1).max(100)});
export const administrativeActivityPageSchema = z.strictObject({activities:z.array(administrativeActivitySchema)});
export const administrativeMutationSchema = z.strictObject({status:z.literal('ok'),location_id:uuid.optional()});
export const administrativeImageSchema = z.strictObject({image_path:imagePath.nullable()});
export const administrativeImageUrlSchema = z.strictObject({url:z.url().nullable()});
export const administrativeReorderSchema = z.strictObject({ids:z.array(uuid).max(10000)}).refine(v=>new Set(v.ids).size===v.ids.length,'Duplicate location IDs');
export const administrativeMemberStatusInputSchema = z.strictObject({status:memberStatusSchema});
export const administrativeMemberRoleInputSchema = z.strictObject({role:z.enum(['mod','user'])});
export const administrativeParticipantInputSchema = z.strictObject({user_id:uuid});
