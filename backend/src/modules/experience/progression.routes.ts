import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import {progressionSettingsSchema,progressionPreviewInputSchema,progressionPreviewSchema,progressionPublishInputSchema} from '@rpg/contracts/progression';
import {
 characterMilestonesSchema,milestoneClaimSchema,milestoneKeySchema,milestoneQueueSchema,milestoneResultSchema,
 milestoneReviewSchema,progressionCreditResultSchema,progressionCreditSchema,
} from '@rpg/contracts/progression';
const params=z.strictObject({systemId:z.uuid()}),empty=z.strictObject({});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','conflict'])});
export async function progressionRoutes(app:FastifyInstance){
 for(const route of [
  {method:'GET' as const,url:'',action:'settings',input:empty,output:progressionSettingsSchema},
  {method:'POST' as const,url:'/preview',action:'preview',input:progressionPreviewInputSchema,output:progressionPreviewSchema},
  {method:'POST' as const,url:'/publish',action:'publish',input:progressionPublishInputSchema,output:progressionSettingsSchema},
 ])app.route({method:route.method,url:'/api/v1/owner/game-systems/:systemId/progression'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:errorSchema,500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),query=empty.safeParse(request.query),input=route.input.safeParse(request.body??{});
  if(!p.success||!query.success||!input.success)return reply.code(400).send({error:'Configuração de progressão inválida.'});
  try{
   const {data,error}=await request.supabase!.rpc('system_progression',{p_action:route.action,p_system:p.data.systemId,p_payload:input.data});
   if(error)throw error;
   const denied=failure.safeParse(data);
   if(denied.success)return reply.code(({forbidden:403,not_found:404,invalid_input:400,conflict:409} as const)[denied.data.status]).send({error:denied.data.status==='conflict'?'A configuração mudou. Recarregue antes de publicar.':'Não foi possível acessar esta progressão.'});
   return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
  }catch{return reply.code(500).send({error:'Não foi possível carregar a progressão.'});}
 }});

 const scope=z.strictObject({systemId:z.uuid(),characterId:z.uuid().optional(),milestoneKey:milestoneKeySchema.optional()});
 const character='/api/v1/game-systems/:systemId/characters/:characterId/milestones';
 const owner='/api/v1/owner/game-systems/:systemId/progression';
 const eventError=z.object({status:z.enum(['invalid_input','forbidden','not_found','conflict','unavailable','formula_error'])});
 const errors={invalid_input:400,forbidden:403,not_found:404,conflict:409,unavailable:422,formula_error:422} as const;
 for(const route of [
  {method:'GET',url:character,action:'status',input:empty,output:characterMilestonesSchema},
  {method:'POST',url:character+'/:milestoneKey',action:'claim',input:milestoneClaimSchema,output:milestoneResultSchema},
  {method:'GET',url:owner+'/milestone-reviews',action:'queue',input:empty,output:milestoneQueueSchema},
  {method:'POST',url:owner+'/milestone-reviews/:characterId/:milestoneKey',action:'review',input:milestoneReviewSchema,output:milestoneResultSchema},
  {method:'POST',url:owner+'/credits',action:'credit',input:progressionCreditSchema,output:progressionCreditResultSchema},
 ] as const)app.route({
  method:route.method,url:route.url,...authOptions,schema:{...authOptions.schema,response:{
   200:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,
   409:errorSchema,422:errorSchema,500:errorSchema,
  }},
  handler:async(request,reply)=>{
   const p=scope.safeParse(request.params);
   const input=route.input.safeParse(request.body??{});
   if(!p.success||!input.success)return reply.code(400).send({error:'Comando de progressão inválido.'});
   const {character_id,...values}=input.data as {character_id?:string;[key:string]:unknown};
   try{
    const {data,error}=await request.supabase!.rpc('character_progression_events',{
     p_system:p.data.systemId,p_character:p.data.characterId??character_id??null,p_action:route.action,
     p_payload:{...values,...(p.data.milestoneKey&&{milestone_key:p.data.milestoneKey})},
    });
    if(error)throw error;
    const refused=eventError.safeParse(data);
    if(refused.success)return reply.code(errors[refused.data.status]).send({error:
     refused.data.status==='formula_error'?'O resultado deixaria a ficha inválida.':
     refused.data.status==='conflict'?'Já existe outra escolha ou concessão com este registro.':'Esta operação de progressão está indisponível.',
    });
    return reply.send(z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data);
   }catch{return reply.code(500).send({error:'Não foi possível processar a progressão.'});}
  },
 });
}
