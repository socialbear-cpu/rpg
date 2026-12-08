import type { FastifyInstance } from 'fastify';
import { authOptions } from '../../http/route-options.js';
import { lobbyMessageInputSchema, lobbyMessageSchema } from '../voice-lobby/voice-lobby.schema.js';
import { systemLobbyOperation, manageSystemLocalities } from './system-lobby.repository.js';
import { z } from 'zod';
import { createLobbyRoomSchema, lobbyRoomSchema, lobbyRoomSettingsSchema, systemLobbyParamsSchema, systemLobbySchema } from './system-lobby.schema.js';

export async function systemLobbyRoutes(app: FastifyInstance) {
  for (const [method, suffix, action] of [['GET', '', 'list'], ['POST', '', 'create'], ['PUT', '/:roomId', 'configure']] as const) {
    app.route({ method, url: '/api/v1/owner/game-systems/:systemId/localities' + suffix, ...authOptions, handler: async (request, reply) => {
      const params = z.strictObject({ systemId: z.uuid(), roomId: z.uuid().optional() }).safeParse(request.params);
      const input = action === 'list' ? null : (action === 'create' ? createLobbyRoomSchema : lobbyRoomSettingsSchema).safeParse(request.body);
      if (!params.success || (input && !input.success)) return reply.code(400).send({ error: 'Localidade inválida.' });
      try {
        const result = await manageSystemLocalities(request.supabase!, action, params.data.systemId, params.data.roomId ?? null, input?.data ?? {});
        if (result.status !== 'ok') return reply.code(result.status === 'forbidden' ? 403 : result.status === 'invalid_input' ? 400 : 404).send({ error: 'Não foi possível acessar esta localidade.' });
        if (action === 'list') return reply.send(systemLobbySchema.parse(result));
        return reply.code(action === 'create' ? 201 : 200).send({ room: lobbyRoomSchema.parse(result.room) });
      } catch { return reply.code(500).send({ error: 'Não foi possível gerenciar as localidades.' }); }
    } });
  }
  const prefix = '/api/v1/game-systems/:systemId/characters/:characterId/lobby';
  for (const [method, suffix, action] of [['GET', '', 'lobby'], ['POST', '/messages', 'send'], ['POST', '/rooms', 'create'], ['PUT', '/rooms/:roomId', 'configure']] as const) {
    app.route({ method, url: prefix + suffix, ...authOptions, handler: async (request, reply) => {
      const params = systemLobbyParamsSchema.safeParse(request.params);
      const schema = action === 'send' ? lobbyMessageInputSchema : action === 'create' ? createLobbyRoomSchema : action === 'configure' ? lobbyRoomSettingsSchema : null;
      const input = schema?.safeParse(request.body);
      if (!params.success || (input && !input.success)) return reply.code(400).send({ error: 'Dados do saguão inválidos.' });
      try {
        const result = await systemLobbyOperation(request.supabase!, action, params.data.systemId, params.data.characterId, params.data.roomId ?? null, input?.data ?? {});
        if (result.status !== 'ok') return reply.code(result.status === 'forbidden' ? 403 : result.status === 'invalid_input' ? 400 : 404).send({ error: result.status === 'forbidden' ? 'Você não tem permissão para esta ação.' : result.status === 'invalid_input' ? 'Dados do saguão inválidos.' : 'Sala ou personagem indisponível.' });
        if (action === 'lobby') return reply.send(systemLobbySchema.parse(result));
        if (action === 'send') return reply.code(201).send({ message: lobbyMessageSchema.parse(result.message) });
        return reply.code(action === 'create' ? 201 : 200).send({ room: lobbyRoomSchema.parse(result.room) });
      } catch { return reply.code(500).send({ error: 'Não foi possível acessar o saguão. Tente novamente.' }); }
    } });
  }
}
