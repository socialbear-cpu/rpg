import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import{communityPageQuerySchema,communityActionSchema}from'@rpg/contracts/community-publications';
import{pollSaveSchema,pollVoteSchema,pollResultSchema,pollsResultSchema,suggestionSaveSchema,suggestionResponseSchema,suggestionResultSchema,suggestionsResultSchema,suggestionHistorySchema}from'@rpg/contracts/community-participation';
const empty=z.strictObject({});
const params=z.strictObject({systemId:z.uuid(),resourceId:z.uuid().optional(),action:z.enum(['open_poll','close_poll']).optional()});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','invalid_time','ambiguous_time','conflict','reward_blocked'])});
export async function communityParticipationRoutes(app:FastifyInstance){
 const routes:Array<{method:'GET'|'POST'|'PUT';url:string;action:string;owner:boolean;input?:z.ZodType;query?:z.ZodType;output:z.ZodType}>=[
  {method:'GET',url:'/polls',action:'polls',owner:false,query:communityPageQuerySchema,output:pollsResultSchema},
  {method:'GET',url:'/polls/:resourceId',action:'poll',owner:false,output:pollResultSchema},
  {method:'POST',url:'/polls',action:'save_poll',owner:true,input:pollSaveSchema,output:pollResultSchema},
  {method:'PUT',url:'/polls/:resourceId',action:'save_poll',owner:true,input:pollSaveSchema,output:pollResultSchema},
  {method:'POST',url:'/polls/:resourceId/actions/:action',action:'transition',owner:true,input:communityActionSchema,output:pollResultSchema},
  {method:'POST',url:'/polls/:resourceId/votes',action:'vote',owner:false,input:pollVoteSchema,output:pollResultSchema},
  {method:'GET',url:'/suggestions',action:'suggestions',owner:false,query:communityPageQuerySchema,output:suggestionsResultSchema},
  {method:'GET',url:'/suggestions/:resourceId/history',action:'suggestion_history',owner:false,query:communityPageQuerySchema,output:suggestionHistorySchema},
  {method:'POST',url:'/suggestions',action:'save_suggestion',owner:false,input:suggestionSaveSchema,output:suggestionResultSchema},
  {method:'PUT',url:'/suggestions/:resourceId',action:'save_suggestion',owner:false,input:suggestionSaveSchema,output:suggestionResultSchema},
  {method:'POST',url:'/suggestions/:resourceId/response',action:'respond_suggestion',owner:true,input:suggestionResponseSchema,output:suggestionResultSchema},
 ];
 for(const route of routes)app.route({method:route.method,url:'/api/v1/'+(route.owner?'owner/':'')+'game-systems/:systemId/community'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:errorSchema,500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),q=(route.query??empty).safeParse(request.query),body=(route.input??empty).safeParse(request.body??{});
  if(!p.success||!q.success||!body.success)return reply.code(400).send({error:'Confira os dados da comunidade.'});
  try{const {data,error}=await request.supabase!.rpc('manage_community_participation',{p_action:route.action==='transition'?p.data.action:route.action,p_system:p.data.systemId,p_resource:p.data.resourceId??null,p_payload:route.method==='GET'?q.data:body.data});if(error)throw error;
   const denied=failure.safeParse(data);if(denied.success){const messages={forbidden:'Você não pode executar esta ação.',not_found:'Registro não encontrado.',invalid_input:'Confira os dados da participação na comunidade.',invalid_time:'Horário inválido ou inexistente no fuso escolhido.',ambiguous_time:'Escolha explicitamente o deslocamento do horário repetido.',reward_blocked:'Valide as presenças e confira a disponibilidade das fontes, itens e participantes. Nenhuma recompensa foi concedida.',conflict:'O registro mudou ou a transição não está disponível. Recarregue antes de tentar novamente.'};return reply.code(({forbidden:403,not_found:404,invalid_input:400,invalid_time:400,ambiguous_time:409,conflict:409,reward_blocked:409} as const)[denied.data.status]).send({error:messages[denied.data.status]});}
   return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
  }catch{return reply.code(500).send({error:'Não foi possível carregar ou salvar a agenda.'});}
 }});
}
