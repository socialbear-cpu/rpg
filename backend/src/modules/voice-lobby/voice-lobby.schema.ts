import { z } from 'zod';
import { chatSchema } from '../chats/chats.schema.js';

export const voiceParamsSchema = z.object({ systemId:z.uuid(), characterId:z.uuid(), tableId:z.uuid().optional() });
export const createVoiceTableSchema = z.strictObject({ name:z.string().trim().min(1).max(80), description:z.string().trim().max(2000).default(''), max_players:z.number().int().min(1).max(30) });
export const lobbyMessageInputSchema = z.strictObject({ content:z.string().trim().min(1).max(2000) });
export const tokenSchema = z.strictObject({ character_id:z.uuid(), x:z.number().min(4).max(96), y:z.number().min(4).max(96) });
export const configureVoiceTableSchema = z.strictObject({
  phase:z.enum(['waiting','playing','closed']).optional(),
  scene:z.enum(['ruins','forest']).optional(),
  scene_image_url:z.url().max(2048).refine(value=>value.startsWith('https://'),'Use an HTTPS image URL').nullable().optional(),
  tokens:z.array(tokenSchema).min(1).max(30).optional(),
}).refine(value=>Object.keys(value).length>0,'Empty update');
export const voiceRollInputSchema = z.strictObject({ faces:z.union([z.literal(4),z.literal(6),z.literal(8),z.literal(10),z.literal(12),z.literal(20),z.literal(100)]), quantity:z.number().int().min(1).max(20), modifier:z.number().int().min(-100).max(100) });
export const lobbyMessageSchema = z.object({ id:z.uuid(), character_id:z.uuid(), character_name:z.string(), content:z.string(), created_at:z.iso.datetime({offset:true}) });
export const voiceParticipantSchema = z.object({ character_id:z.uuid(), character_name:z.string(), x:z.number(), y:z.number() });
export const voiceTableSchema = z.object({
  chat:chatSchema, host_name:z.string(), phase:z.enum(['waiting','playing','closed']), scene:z.enum(['ruins','forest']), scene_image_url:z.string().nullable(), participants:z.array(voiceParticipantSchema),
});
export const voiceLobbySchema = z.object({ can_manage:z.boolean(), tables:z.array(voiceTableSchema), messages:z.array(lobbyMessageSchema) });
export const voiceTableResponseSchema = z.object({ table:voiceTableSchema });
export const rollResponseSchema = z.object({ rolls:z.array(z.number().int()), total:z.number().int() });
