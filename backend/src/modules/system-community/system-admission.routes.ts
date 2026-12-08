import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import{communityActionSchema}from'@rpg/contracts/community-publications';
import{admissionInputSchema,admissionQuerySchema,admissionDecisionSchema,admissionResultSchema,admissionsResultSchema}from'@rpg/contracts/community-participation';
const empty=z.strictObject({});
const params=z.strictObject({systemId:z.uuid(),requestId:z.uuid().optional(),action:z.enum(['publish','archive']).optional()});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','invalid_time','ambiguous_time','conflict','quota_exceeded','reward_blocked'])});
export async function systemAdmissionRoutes(app:FastifyInstance){
 const routes:Array<{method:'GET'|'POST'|'PUT';url:string;action:string;owner:boolean;input?:z.ZodType;query?:z.ZodType;output:z.ZodType}>=[
  {method:'GET',url:'',action:'list',owner:false,query:admissionQuerySchema,output:admissionsResultSchema},
  {method:'POST',url:'',action:'request',owner:false,input:admissionInputSchema,output:admissionResultSchema},
  {method:'POST',url:'/:requestId/cancel',action:'cancel',owner:false,input:communityActionSchema,output:admissionResultSchema},
  {method:'POST',url:'/:requestId/decision',action:'decide',owner:true,input:admissionDecisionSchema,output:admissionResultSchema},
 ];
 for(const route of routes)app.route({method:route.method,url:'/api/v1/'+(route.owner?'owner/':'')+'game-systems/:systemId/admission-requests'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:errorSchema,429:errorSchema,500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),q=(route.query??empty).safeParse(request.query),body=(route.input??empty).safeParse(request.body??{});
  if(!p.success||!q.success||!body.success)return reply.code(400).send({error:'Confira os dados da comunidade.'});
  try{const {data,error}=await request.supabase!.rpc('manage_system_admission',{p_action:route.action==='transition'?p.data.action:route.action,p_system:p.data.systemId,p_request:p.data.requestId??null,p_payload:route.method==='GET'?q.data:body.data});if(error)throw error;
   const denied=failure.safeParse(data);if(denied.success){const messages={forbidden:'Você não pode executar esta ação.',not_found:'Registro não encontrado.',invalid_input:'Confira os dados da solicitação.',invalid_time:'Horário inválido ou inexistente no fuso escolhido.',ambiguous_time:'Escolha explicitamente o deslocamento do horário repetido.',reward_blocked:'Valide as presenças e confira a disponibilidade das fontes, itens e participantes. Nenhuma recompensa foi concedida.',quota_exceeded:'Limite de pedidos atingido: até 3 por sistema e 10 no total a cada 24 horas, com até 5 pendentes.',conflict:'O pedido mudou ou a transição não está disponível. Recarregue antes de tentar novamente.'};return reply.code(({forbidden:403,not_found:404,invalid_input:400,invalid_time:400,ambiguous_time:409,conflict:409,quota_exceeded:429,reward_blocked:409} as const)[denied.data.status]).send({error:messages[denied.data.status]});}
   return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
  }catch{return reply.code(500).send({error:'Não foi possível carregar ou salvar a agenda.'});}
 }});
}
