import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import {eventAgendaQuerySchema,eventAgendaSchema,eventSaveSchema,eventTimeInputSchema,eventTimePreviewSchema,eventActionSchema,eventMutationSchema,eventHistorySchema} from '@rpg/contracts/event-administration';
import{eventRewardSaveSchema,eventRewardResultSchema}from'@rpg/contracts/event-rewards';
const empty=z.strictObject({});
const params=z.strictObject({systemId:z.uuid(),eventId:z.uuid().optional(),action:z.enum(['start','finish','cancel','delete']).optional()});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','invalid_time','ambiguous_time','conflict'])});
export async function eventRewardsRoutes(app:FastifyInstance){
 const routes:Array<{method:'GET'|'POST'|'PUT';url:string;action:string;owner:boolean;input?:z.ZodType;query?:z.ZodType;output:z.ZodType}>=[
  {method:'GET',url:'/:eventId/rewards',action:'get',owner:true,output:eventRewardResultSchema},
  {method:'PUT',url:'/:eventId/rewards',action:'save',owner:true,input:eventRewardSaveSchema,output:eventRewardResultSchema},
 ];
 for(const route of routes)app.route({method:route.method,url:'/api/v1/'+(route.owner?'owner/':'')+'game-systems/:systemId/events'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:errorSchema,500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),q=(route.query??empty).safeParse(request.query),body=(route.input??empty).safeParse(request.body??{});
  if(!p.success||!q.success||!body.success)return reply.code(400).send({error:'Confira os dados da agenda.'});
  try{const {data,error}=await request.supabase!.rpc('manage_event_rewards',{p_action:route.action==='transition'?p.data.action:route.action,p_system:p.data.systemId,p_event:p.data.eventId??null,p_payload:route.method==='GET'?q.data:body.data});if(error)throw error;
   const denied=failure.safeParse(data);if(denied.success){const messages={forbidden:'Você não pode executar esta ação.',not_found:'Evento não encontrado.',invalid_input:'Confira os dados do evento.',invalid_time:'Horário inválido ou inexistente no fuso escolhido.',ambiguous_time:'Escolha explicitamente o deslocamento do horário repetido.',conflict:'O evento mudou ou a transição não está disponível. Recarregue antes de tentar novamente.'};return reply.code(({forbidden:403,not_found:404,invalid_input:400,invalid_time:400,ambiguous_time:409,conflict:409} as const)[denied.data.status]).send({error:messages[denied.data.status]});}
   return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
  }catch{return reply.code(500).send({error:'Não foi possível carregar ou salvar a agenda.'});}
 }});
}
