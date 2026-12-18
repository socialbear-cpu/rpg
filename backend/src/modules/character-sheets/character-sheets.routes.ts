import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import {sheetDraftSchema,sheetRevisionSchema,sheetSaveSchema,sheetImpactSchema,sheetImpactInputSchema,sheetVersionsSchema} from '@rpg/contracts/sheet-publishing';
import { characterResourcesSchema, characterResourceUpdateSchema } from '@rpg/contracts/game-systems';
import { characterEffectsRoutes } from './character-effects.routes.js';
import { characterBaseAttributeRoutes } from './character-base-attributes.routes.js';
import { characterRestRoutes } from './character-rest.routes.js';
import { characterActionRoutes } from './character-action.routes.js';
import { characterAbilityRoutes } from './character-abilities.routes.js';
import { characterEquipmentRoutes } from './character-equipment.routes.js';
import { characterConsumptionRoutes } from './character-consumption.routes.js';
import { characterCreationRoutes } from './character-creation.routes.js';
const params=z.strictObject({systemId:z.uuid(),versionId:z.uuid().optional()}),empty=z.strictObject({});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','conflict','incompatible'])});
export async function characterSheetPublishingRoutes(app:FastifyInstance){
 app.register(characterResourceRoutes);
 app.register(characterEffectsRoutes);
 app.register(characterBaseAttributeRoutes);
 app.register(characterRestRoutes);
 app.register(characterActionRoutes);
 app.register(characterAbilityRoutes);
 app.register(characterEquipmentRoutes);
 app.register(characterConsumptionRoutes);
 app.register(characterCreationRoutes);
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

const resourceParams = z.strictObject({
  systemId: z.uuid(), characterId: z.uuid(), key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(),
});
const resourceResult = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterResourcesSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'insufficient', 'formula_error']) }),
]);

async function characterResourceRoutes(app: FastifyInstance) {
  const path = '/api/v1/game-systems/:systemId/characters/:characterId/resources';
  for (const method of ['GET', 'PATCH'] as const) {
    app.route({
      method, url: method === 'GET' ? path : path + '/:key', ...authOptions,
      schema: {
        ...authOptions.schema,
        response: {
          200: z.toJSONSchema(characterResourcesSchema, { target: 'draft-7' }),
          400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
        },
      },
      config: method === 'PATCH' ? {
        swaggerTransform: ({ schema, url }) => ({
          url, schema: { ...schema, body: z.toJSONSchema(characterResourceUpdateSchema, { target: 'draft-7' }) },
        }),
      } : {},
      handler: async (request, reply) => {
        const params = resourceParams.safeParse(request.params);
        const input = (method === 'PATCH' ? characterResourceUpdateSchema : empty).safeParse(request.body ?? {});
        if (!params.success || !input.success) return reply.code(400).send({ error: 'Recurso ou valor inválido.' });
        const { systemId, characterId, key } = params.data;
        try {
          const identity = { p_system: systemId, p_character: characterId };
          const { data, error } = 'operation' in input.data
            ? await request.supabase!.rpc('character_resource_action', {
              ...identity, p_key: key, p_operation: input.data.operation, p_expected_revision: input.data.expected_revision,
            })
            : await request.supabase!.rpc('character_resource_state', {
              ...identity, ...('value' in input.data ? {
                p_key: key, p_value: input.data.value, p_expected_revision: input.data.expected_revision,
              } : {}),
            });
          if (error) throw error;
          const result = resourceResult.parse(data);
          switch (result.status) {
            case 'ok': return reply.send(result.data);
            case 'invalid_input': return reply.code(400).send({
              error: 'operation' in input.data ? 'A ação não está configurada para este recurso.' : 'O valor deve estar dentro dos limites do recurso.',
            });
            case 'insufficient': return reply.code(422).send({ error: 'Saldo insuficiente para consumir este recurso.' });
            case 'formula_error': return reply.code(422).send({ error: 'A alteração deixaria um cálculo da ficha inválido.' });
            case 'forbidden': return reply.code(403).send({ error: 'Você não tem permissão para acessar ou alterar este recurso.' });
            case 'not_found': return reply.code(404).send({ error: 'Personagem ou recurso indisponível.' });
            case 'conflict': return reply.code(409).send({ error: 'O recurso mudou. Confira o valor atualizado antes de tentar novamente.' });
          }
        } catch {
          return reply.code(500).send({ error: 'Não foi possível acessar os recursos do personagem.' });
        }
      },
    });
  }
}
