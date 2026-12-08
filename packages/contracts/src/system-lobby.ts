import { z } from 'zod';
import { chatSchema } from './chats.js';
import { lobbyMessageSchema } from './voice-lobby.js';

export const systemLobbyParamsSchema = z.strictObject({ systemId: z.uuid(), characterId: z.uuid(), roomId: z.uuid().optional() });
export const lobbyRoomKindSchema = z.enum(['locality', 'arena', 'table']);
export const lobbyRoomSettingsSchema = z.strictObject({ kind: lobbyRoomKindSchema, featured: z.boolean() });
export const createLobbyRoomSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).default(''),
  kind: lobbyRoomKindSchema,
  featured: z.boolean().default(false),
  max_players: z.number().int().min(1).max(30).nullable().default(null),
  open_to_members: z.boolean().default(false),
});
export const lobbyRoomSchema = z.object({ chat: chatSchema, kind: lobbyRoomKindSchema, featured: z.boolean(), host_name: z.string(), image_path: z.string().nullable().optional(), sort_order: z.number().int().nonnegative().optional(), is_visible: z.boolean().optional() });
export const systemLobbySchema = z.object({ can_manage: z.boolean(), rooms: z.array(lobbyRoomSchema), messages: z.array(lobbyMessageSchema) });
