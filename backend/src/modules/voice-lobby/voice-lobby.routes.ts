import type { FastifyInstance } from 'fastify';
import { authOptions } from '../../http/route-options.js';
import { voiceLobbyOperation } from './voice-lobby.repository.js';
import { configureVoiceTableSchema, createVoiceTableSchema, lobbyMessageInputSchema, lobbyMessageSchema, rollResponseSchema, voiceLobbySchema, voiceParamsSchema, voiceRollInputSchema, voiceTableResponseSchema } from './voice-lobby.schema.js';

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
}
