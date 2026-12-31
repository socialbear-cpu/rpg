import { z } from 'zod/mini';

export const notificationPayloadSchemas = {
  arena_invite:z.strictObject({challenger:z.string(),room:z.string(),expires:z.iso.datetime({offset:true})}),
  community_suggestion:z.strictObject({suggestion_id:z.uuid(),title:z.string().check(z.minLength(1), z.maxLength(120)),status:z.enum(['open','under_review','accepted','rejected','closed']),response:z.nullable(z.string().check(z.maxLength(2000)))}),
  system_admission:z.strictObject({request_id:z.uuid(),status:z.enum(['approved','rejected','cancelled']),response:z.nullable(z.string().check(z.maxLength(2000)))}),
  system_event:z.strictObject({event_id:z.uuid(),title:z.string().check(z.minLength(1), z.maxLength(120)),action:z.enum(['create','update','start','finish','cancel','register','cancel_registration','attendance']),revision:z.int().check(z.positive()),starts_at:z.iso.datetime({offset:true})}),
  system_role_changed: z.strictObject({
    game_system_name: z.string(),
    previous_role: z.enum(['user', 'mod']),
    new_role: z.enum(['user', 'mod']),
  }),
  system_announcement: z.strictObject({
    title: z.string().check(z.minLength(1), z.maxLength(100)),
    body: z.string().check(z.minLength(1), z.maxLength(2000)),
  }),
} as const;
