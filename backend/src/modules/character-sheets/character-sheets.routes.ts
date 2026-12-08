import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import {sheetDraftSchema,sheetRevisionSchema,sheetSaveSchema,sheetImpactSchema,sheetImpactInputSchema,sheetVersionsSchema} from '@rpg/contracts/sheet-publishing';
const params=z.strictObject({systemId:z.uuid(),versionId:z.uuid().optional()}),empty=z.strictObject({});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','conflict','incompatible'])});
export async function characterSheetPublishingRoutes(app:FastifyInstance){
 for(const route of [
  {method:'GET' as const,url:'/draft',action:'draft',input:empty,output:sheetDraftSchema},
  {method:'PUT' as const,url:'/draft',action:'save_draft',input:sheetSaveSchema,output:sheetDraftSchema},
  {method:'POST' as const,url:'/impact',action:'impact',input:sheetImpactInputSchema,output:sheetImpactSchema},
  {method:'POST' as const,url:'/publish',action:'publish',input:sheetRevisionSchema,output:sheetDraftSchema},
  {method:'GET' as const,url:'/versions',action:'versions',input:empty,output:sheetVersionsSchema},
  {method:'POST' as const,url:'/versions/:versionId/impact',action:'restore_impact',input:empty,output:sheetImpactSchema},
  {method:'POST' as const,url:'/versions/:versionId/restore',action:'restore',input:sheetRevisionSchema,output:sheetDraftSchema},
 ])app.route({method:route.method,url:'/api/v1/owner/game-systems/:systemId/character-sheet'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:z.toJSONSchema(z.strictObject({error:z.string(),impact:sheetImpactSchema.optional()}),{target:'draft-7'}),500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),query=empty.safeParse(request.query),input=route.input.safeParse(request.body??{});
  if(!p.success||!query.success||!input.success)return reply.code(400).send({error:'Configuração de ficha inválida.'});
  try{
   const {data,error}=await request.supabase!.rpc('manage_character_sheet',{p_action:route.action,p_system:p.data.systemId,p_resource:p.data.versionId??null,p_payload:input.data});
   if(error)throw error;
   const denied=failure.safeParse(data);
   if(denied.success){const impact=sheetImpactSchema.safeParse((data as {impact?:unknown})?.impact);return reply.code(({forbidden:403,not_found:404,invalid_input:400,conflict:409,incompatible:409} as const)[denied.data.status]).send({error:denied.data.status==='incompatible'?'A publicação altera respostas existentes. Revise o impacto; uma migração aprovada é necessária.':denied.data.status==='conflict'?'A ficha mudou. Recarregue antes de publicar.':'Não foi possível acessar esta ficha.',...(impact.success?{impact:impact.data}:{})});}
   return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
  }catch{return reply.code(500).send({error:'Não foi possível carregar a ficha.'});}
 }});
}
