import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterActionRequestSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';
import { voiceLobbyOperation } from './voice-lobby.repository.js';
import { configureVoiceTableSchema, createVoiceTableSchema, lobbyMessageInputSchema, lobbyMessageSchema, rollResponseSchema, voiceLobbySchema, voiceParamsSchema, voiceRollInputSchema, voiceTableResponseSchema } from './voice-lobby.schema.js';

const shareParams = z.strictObject({ systemId: z.uuid(), characterId: z.uuid(), tableId: z.uuid() });
const shareData = z.strictObject({ message_id: z.uuid() });
const shareResult = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: shareData }),
  z.strictObject({ status: z.enum(['not_found', 'forbidden', 'invalid_input', 'removed']) }),
]);

export async function voiceLobbyRoutes(app:FastifyInstance) {
  const prefix='/api/v1/game-systems/:systemId/characters/:characterId/voice-lobby';
  for(const [method,suffix,action] of [
    ['GET','','lobby'],['POST','/tables','create'],['POST','/messages','send_lobby'],
    ['GET','/tables/:tableId','table'],['POST','/tables/:tableId/membership','join'],['DELETE','/tables/:tableId/membership','leave'],
    ['PATCH','/tables/:tableId','configure'],['POST','/tables/:tableId/rolls','roll'],
  ] as const) {
    app.route({method,url:prefix+suffix,...authOptions,handler:async(request,reply)=>{
      const params=voiceParamsSchema.safeParse(request.params);
      const schema=action==='create'?createVoiceTableSchema:action==='send_lobby'?lobbyMessageInputSchema:action==='configure'?configureVoiceTableSchema:action==='roll'?voiceRollInputSchema:null;
      const input=schema?.safeParse(request.body);
      if(!params.success||(input&&!input.success))return reply.code(400).send({error:'Dados da mesa inválidos.'});
      try {
        const result=await voiceLobbyOperation(request.supabase!,action,params.data.systemId,params.data.characterId,params.data.tableId??null,input?.data??{});
        if(result.status!=='ok')return reply.code(result.status==='forbidden'?403:result.status==='room_full'?409:result.status==='invalid_input'?400:404).send({error:result.status==='forbidden'?'Você não tem permissão para esta ação.':result.status==='room_full'?'Esta mesa está completa.':result.status==='invalid_input'?'Dados da mesa inválidos.':'Mesa ou personagem indisponível.'});
        if(action==='lobby')return reply.send(voiceLobbySchema.parse(result));
        if(action==='send_lobby')return reply.code(201).send({message:lobbyMessageSchema.parse(result.message)});
        if(action==='roll')return reply.code(201).send(rollResponseSchema.parse(result));
        if(action==='leave')return reply.send({status:'ok'});
        return reply.code(action==='create'?201:200).send(voiceTableResponseSchema.parse(result));
      }catch{return reply.code(500).send({error:'Não foi possível acessar o lobby de voz. Tente novamente.'});}
    }});
  }
  app.post(prefix + '/tables/:tableId/action-rolls', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      response: {
        200: z.toJSONSchema(shareData, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 429: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({
        url, schema: { ...schema, body: z.toJSONSchema(characterActionRequestSchema, { target: 'draft-7' }) },
      }),
    },
  }, async (request, reply) => {
    const params = shareParams.safeParse(request.params);
    const input = characterActionRequestSchema.safeParse(request.body);
    if (!params.success || !input.success) return reply.code(400).send({ error: 'Solicitação de compartilhamento inválida.' });
    try {
      const { systemId, characterId, tableId } = params.data;
      const { data, error } = await request.supabase!.rpc('share_character_action_roll', {
        p_system: systemId, p_character: characterId, p_table: tableId, p_request: input.data.request_id,
      });
      if (error?.code === 'PT429') return reply.code(429).send({ error: 'Limite de mensagens atingido. Tente novamente em instantes.' });
      if (error) throw error;
      const result = shareResult.parse(data);
      switch (result.status) {
        case 'ok': return reply.send(result.data);
        case 'forbidden': return reply.code(403).send({ error: 'Você não tem permissão para compartilhar nesta mesa.' });
        case 'not_found': return reply.code(404).send({ error: 'Mesa, personagem ou rolagem indisponível.' });
        case 'invalid_input': return reply.code(400).send({ error: 'Solicitação de compartilhamento inválida.' });
        case 'removed': return reply.code(409).send({ error: 'O compartilhamento anterior foi removido da mesa.' });
      }
    } catch {
      return reply.code(500).send({ error: 'Não foi possível compartilhar a rolagem.' });
    }
  });
}
