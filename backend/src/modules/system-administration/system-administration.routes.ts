import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authOptions } from '../../http/route-options.js';
import {
 moderatorPermissionsSchema, administrativeListQuerySchema, administrativeLocationInputSchema, administrativeLocationDetailSchema,
 administrativeOverviewSchema, administrativeMemberPageSchema, administrativeLocationPageSchema,
 administrativeActivityPageSchema, administrativeMutationSchema, administrativeImageSchema,
 administrativeReorderSchema, administrativeMemberStatusInputSchema, administrativeMemberRoleInputSchema, administrativeParticipantInputSchema,
} from '@rpg/contracts/system-administration';
const empty = z.strictObject({});
const paramsSchema = z.strictObject({systemId:z.uuid(),roomId:z.uuid().optional(),userId:z.uuid().optional()});
const activityQuery = z.strictObject({user_id:z.uuid().optional()});
const rpcFailure = z.strictObject({status:z.enum(['forbidden','not_found','invalid_input','conflict']),error:z.string().optional()});
const prefix='/api/v1/owner/game-systems/:systemId/administration';
export async function systemAdministrationRoutes(app:FastifyInstance) {
 const routes: Array<{method:'GET'|'POST'|'PUT';url:string;action:string;input?:z.ZodType;output:z.ZodType;query?:z.ZodType}> = [
  {method:'PUT',url:'/moderation',action:'save_moderation',input:moderatorPermissionsSchema,output:moderatorPermissionsSchema},
  {method:'GET',url:'/overview',action:'overview',output:administrativeOverviewSchema},
  {method:'GET',url:'/members',action:'members',query:administrativeListQuerySchema,output:administrativeMemberPageSchema},
  {method:'GET',url:'/activity',action:'activity',query:activityQuery,output:administrativeActivityPageSchema},
  {method:'GET',url:'/locations',action:'locations',query:administrativeListQuerySchema,output:administrativeLocationPageSchema},
  {method:'GET',url:'/locations/:roomId',action:'location',output:administrativeLocationDetailSchema},
  {method:'POST',url:'/locations',action:'save_location',input:administrativeLocationInputSchema,output:administrativeMutationSchema},
  {method:'PUT',url:'/locations/order',action:'reorder_locations',input:administrativeReorderSchema,output:administrativeMutationSchema},
  {method:'PUT',url:'/locations/:roomId',action:'save_location',input:administrativeLocationInputSchema,output:administrativeMutationSchema},
  ...(['archive','restore','delete'] as const).map(action=>({method:'POST' as const,url:`/locations/:roomId/${action}`,action:`${action}_location`,input:empty,output:administrativeMutationSchema})),
  {method:'POST',url:'/locations/:roomId/participants/remove',action:'remove_participant',input:administrativeParticipantInputSchema,output:administrativeMutationSchema},
  {method:'PUT',url:'/members/:userId/status',action:'set_member_status',input:administrativeMemberStatusInputSchema,output:administrativeMutationSchema},
  {method:'PUT',url:'/members/:userId/role',action:'set_member_role',input:administrativeMemberRoleInputSchema,output:administrativeMutationSchema},
  {method:'GET',url:'/api/v1/game-systems/:systemId/localities/:roomId/image',action:'image',output:administrativeImageSchema},
 ];
 for(const route of routes) app.route({method:route.method,url:route.action==='image'?route.url:prefix+route.url,...authOptions,handler:async(request,reply)=>{
  const params=paramsSchema.safeParse(request.params);
  const query=(route.query??empty).safeParse(request.query);
  const input=(route.input??empty).safeParse(request.body??{});
  if(!params.success||!query.success||!input.success) return reply.code(400).send({error:'Dados administrativos inválidos.'});
  const payload=route.method==='GET'?{...query.data as Record<string,unknown>} : input.data as Record<string,unknown>;
  const userId=route.action==='activity'?payload.user_id:undefined;
  if(route.action==='activity') delete payload.user_id;
  const resource=params.data.roomId??params.data.userId??userId??null;
  if(route.action==='save_location' && typeof payload.image_path==='string' && (!payload.image_path.startsWith(params.data.systemId+'/') || (params.data.roomId && !payload.image_path.startsWith(`${params.data.systemId}/${params.data.roomId}/`)))) return reply.code(400).send({error:'Imagem inválida.'});
  try {
   const {data,error}=await request.supabase!.rpc('system_administration',{p_action:route.action,p_system:params.data.systemId,p_resource:resource,p_payload:payload});
   if(error) throw error;
   const denied=rpcFailure.safeParse(data);
   if(denied.success) return reply.code({forbidden:403,not_found:404,invalid_input:400,conflict:409}[denied.data.status]).send({error:'Não foi possível executar esta ação administrativa.'});
   const result=z.strictObject({status:z.literal('ok'),data:route.output}).parse(data);
   if(route.action!=='image') return reply.send(result.data);
   const image=administrativeImageSchema.parse(result.data);
   if(!image.image_path) return reply.send({url:null});
   if(!image.image_path.startsWith(`${params.data.systemId}/${params.data.roomId}/`)) throw Error('Invalid image reference');
   const signed=await request.supabase!.storage.from('system-locality-images').createSignedUrl(image.image_path,60);
   if(signed.error||!signed.data?.signedUrl) throw Error('Unable to sign image');
   return reply.send({url:z.url().parse(signed.data.signedUrl)});
  } catch { return reply.code(500).send({error:'Não foi possível carregar os dados administrativos.'}); }
 }});
}
