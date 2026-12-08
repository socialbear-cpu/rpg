import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import {eventAgendaQuerySchema,eventAgendaSchema,eventSaveSchema,eventTimeInputSchema,eventTimePreviewSchema,eventActionSchema,eventMutationSchema,eventHistorySchema} from '@rpg/contracts/event-administration';
const empty=z.strictObject({});
const params=z.strictObject({systemId:z.uuid(),eventId:z.uuid().optional(),action:z.enum(['start','finish','cancel','delete']).optional()});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','invalid_time','ambiguous_time','conflict','reward_blocked'])});
export async function eventsAdministrationRoutes(app:FastifyInstance){
 const routes:Array<{method:'GET'|'POST'|'PUT';url:string;action:string;owner:boolean;input?:z.ZodType;query?:z.ZodType;output:z.ZodType}>=[
  {method:'GET',url:'/agenda',action:'agenda',owner:false,query:eventAgendaQuerySchema,output:eventAgendaSchema},
  {method:'GET',url:'/:eventId/details',action:'details',owner:false,output:eventMutationSchema},
  {method:'GET',url:'/:eventId/history',action:'history',owner:true,output:eventHistorySchema},
  {method:'POST',url:'/time-preview',action:'time_preview',owner:true,input:eventTimeInputSchema,output:eventTimePreviewSchema},
  {method:'POST',url:'/agenda',action:'save',owner:true,input:eventSaveSchema,output:eventMutationSchema},
  {method:'PUT',url:'/:eventId/agenda',action:'save',owner:true,input:eventSaveSchema,output:eventMutationSchema},
  {method:'POST',url:'/:eventId/actions/:action',action:'transition',owner:true,input:eventActionSchema,output:eventMutationSchema},
 ];
 for(const route of routes)app.route({method:route.method,url:'/api/v1/'+(route.owner?'owner/':'')+'game-systems/:systemId/events'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:errorSchema,500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),q=(route.query??empty).safeParse(request.query),body=(route.input??empty).safeParse(request.body??{});
  if(!p.success||!q.success||!body.success)return reply.code(400).send({error:'Confira os dados da agenda.'});
  try{const {data,error}=await request.supabase!.rpc('manage_system_event',{p_action:route.action==='transition'?p.data.action:route.action,p_system:p.data.systemId,p_event:p.data.eventId??null,p_payload:route.method==='GET'?q.data:body.data});if(error)throw error;
   const denied=failure.safeParse(data);if(denied.success){const messages={forbidden:'Você não pode executar esta ação.',not_found:'Evento não encontrado.',invalid_input:'Confira os dados do evento.',invalid_time:'Horário inválido ou inexistente no fuso escolhido.',ambiguous_time:'Escolha explicitamente o deslocamento do horário repetido.',reward_blocked:'Valide as presenças e confira a disponibilidade das fontes, itens e participantes. Nenhuma recompensa foi concedida.',conflict:'O evento mudou ou a transição não está disponível. Recarregue antes de tentar novamente.'};return reply.code(({forbidden:403,not_found:404,invalid_input:400,invalid_time:400,ambiguous_time:409,conflict:409,reward_blocked:409} as const)[denied.data.status]).send({error:messages[denied.data.status]});}
   return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
  }catch{return reply.code(500).send({error:'Não foi possível carregar ou salvar a agenda.'});}
 }});
}
