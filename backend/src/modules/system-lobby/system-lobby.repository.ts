import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

const resultSchema = z.object({ status: z.enum(['ok', 'forbidden', 'invalid_character', 'not_found', 'invalid_input']) }).passthrough();

export async function manageSystemLocalities(client: SupabaseClient, action: string, systemId: string, roomId: string | null, payload: unknown = {}) {
  const { data, error } = await client.rpc('manage_system_localities', { p_action: action, p_system: systemId, p_room: roomId, p_payload: payload });
  if (error) throw error;
  return resultSchema.parse(data);
}

export async function systemLobbyOperation(client: SupabaseClient, action: string, systemId: string, characterId: string, roomId: string | null, payload: unknown = {}) {
  const { data, error } = await client.rpc('system_lobby', { p_action: action, p_system: systemId, p_character: characterId, p_room: roomId, p_payload: payload });
  if (error) throw error;
  return resultSchema.parse(data);
}
