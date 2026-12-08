import type { SupabaseClient } from '@supabase/supabase-js';
import { readManagementCapabilities } from '../system-membership/system-membership.repository.js';
import { systemEventSchema, systemEventsResponseSchema, type SystemEvent, type SystemEventInput } from './system-events.schema.js';


export async function canManageSystemEvents(client: SupabaseClient, systemId: string) {
  return (await readManagementCapabilities(client, systemId)).manageSettings;
}

export async function listSystemEvents(client: SupabaseClient, systemId: string): Promise<SystemEvent[]> {
  const { data, error } = await client.rpc('manage_system_event',{p_action:'legacy_list',p_system:systemId,p_event:null,p_payload:{}});
  if (error) throw error;
  const parsed = systemEventsResponseSchema.safeParse(data?.status==='ok'?data.data:null);
  if (!parsed.success) throw new Error('Invalid system events response');
  return parsed.data.events;
}


export class SystemEventError extends Error {
 constructor(public readonly status:400|403|404|409,message:string){super(message);}
}
async function mutateEvent(client:SupabaseClient,systemId:string,eventId:string|null,action:string,payload:unknown):Promise<SystemEvent>{
 const {data,error}=await client.rpc('manage_system_event',{p_action:action,p_system:systemId,p_event:eventId,p_payload:payload});
 if(error)throw error;
 if(data?.status!=='ok'){
  const status=({forbidden:403,not_found:404,conflict:409,reward_blocked:409,invalid_input:400,invalid_time:400,ambiguous_time:409} as Record<string,400|403|404|409>)[data?.status];
  if(status)throw new SystemEventError(status,status===404?'System event not found':status===409?'O evento mudou. Recarregue antes de tentar novamente.':'Não foi possível alterar o evento.');
  throw new Error('Invalid event mutation response');
 }
 return systemEventSchema.parse(data.data?.event);
}
export function createSystemEvent(client:SupabaseClient,systemId:string,input:SystemEventInput){return mutateEvent(client,systemId,null,'save_legacy',input);}
export function updateSystemEvent(client:SupabaseClient,systemId:string,eventId:string,input:SystemEventInput){return mutateEvent(client,systemId,eventId,'save_legacy',input);}
export async function deleteSystemEvent(client:SupabaseClient,systemId:string,eventId:string,revision:number){await mutateEvent(client,systemId,eventId,'delete',{expected_revision:revision});return true;}
export async function startSystemEvent(client:SupabaseClient,systemId:string,eventId:string,revision:number){return {status:'started' as const,event:await mutateEvent(client,systemId,eventId,'start',{expected_revision:revision})};}
