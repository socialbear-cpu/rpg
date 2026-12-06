import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

const rpcResult=z.object({status:z.enum(['ok','forbidden','invalid_character','not_found','invalid_input','room_full'])}).passthrough();
export async function voiceLobbyOperation(client:SupabaseClient, action:string, systemId:string, characterId:string, tableId:string|null, payload:unknown={}) {
  const {data,error}=await client.rpc('voice_lobby',{p_action:action,p_system:systemId,p_character:characterId,p_table:tableId,p_payload:payload});
  if(error)throw error;
  return rpcResult.parse(data);
}
