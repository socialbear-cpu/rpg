import type { FastifyInstance, FastifyReply } from 'fastify';
import { httpSchemas } from '@rpg/contracts/http-schemas';
import { z } from 'zod';
import { authOptions, errorSchema, systemParamsSchema } from '../../http/route-options.js';

const room = systemParamsSchema.extend({ roomId: z.uuid() });
const character = systemParamsSchema.extend({ characterId: z.uuid() });
const contentParams = character.extend({ roomId: z.uuid() });
const contentQuery = z.strictObject({ session: z.uuid().optional() });
const coordinate = z.number().int().min(0).max(100).nullable();
const save = z.strictObject({
  parent_id: z.uuid().nullable(), secret: z.boolean(), entry_mode: z.enum(['free', 'connected']),
  minimum_level: z.number().int().min(1).max(2147483647).nullable(), map_x: coordinate, map_y: coordinate,
  connections: z.array(z.uuid()).max(50), expected_revision: z.number().int().min(0).max(999999999),
}).refine(input => (input.map_x === null) === (input.map_y === null));
const move = z.strictObject({ room_id: z.uuid() });

const failures = {
  invalid_input: [400, 'Confira as opções de navegação.'],
  forbidden: [403, 'Você não tem acesso a esta ação.'],
  not_found: [404, 'Chat ou personagem indisponível neste sistema.'],
  cycle: [409, 'O chat não pode ficar dentro de si mesmo nem de um de seus subchats.'],
  conflict: [409, 'A navegação mudou. Atualize o mapa antes de salvar.'],
  archived: [409, 'Chat arquivado. Seu rascunho foi mantido.'],
  level_required: [409, 'O personagem ainda não atingiu o nível exigido.'],
  route_required: [409, 'Chegue por uma rota conectada à posição atual.'],
  room_full: [409, 'Esta sala está cheia.'],
} as const;

function sendResult(reply: FastifyReply, data: unknown, error: unknown) {
  const result = z.object({ status: z.string() }).safeParse(data);
  if (!error && result.success) {
    if (result.data.status === 'ok') return reply.send(data);
    if (Object.hasOwn(failures, result.data.status)) {
      const [code, message] = failures[result.data.status as keyof typeof failures];
      return reply.code(code).send(result.data.status === 'conflict' || result.data.status === 'archived'
        ? { code: result.data.status, error: message }
        : { error: message });
    }
  }
  return reply.code(500).send({ error: 'Não foi possível acessar a navegação de chats.' });
}

function options(response: object) {
  return { ...authOptions, schema: { ...authOptions.schema, response: {
    200: response, 400: errorSchema, 401: errorSchema, 403: errorSchema,
    404: errorSchema, 409: {
      ...errorSchema, properties: { ...errorSchema.properties, code: { type: 'string', enum: ['conflict', 'archived'] } },
    }, 500: errorSchema,
  } } };
}

const invalid = { status: 'invalid_input' };

export async function localityNavigationRoutes(app: FastifyInstance) {
  const owner = '/api/v1/owner/game-systems/:systemId/locality-navigation';
  const player = '/api/v1/game-systems/:systemId/characters/:characterId/locality-navigation';
  for (const [path, schema] of [[owner, systemParamsSchema], [player, character]] as const) {
    app.get(path, options(httpSchemas.LocalityMapPage), async (request, reply) => {
      const p = schema.safeParse(request.params);
      if (!p.success) return sendResult(reply, invalid, null);
      const { data, error } = await request.supabase!.rpc('read_locality_navigation', {
        p_system: p.data.systemId, p_character: 'characterId' in p.data ? p.data.characterId : null,
      });
      return sendResult(reply, data, error);
    });
  }
  app.get(player + '/rooms/:roomId/content', options(httpSchemas.LocalityCampaignContent), async (request, reply) => {
    const p = contentParams.safeParse(request.params);
    const query = contentQuery.safeParse(request.query);
    if (!p.success || !query.success) return sendResult(reply, invalid, null);
    const { data, error } = await request.supabase!.rpc('read_locality_campaign', {
      p_system: p.data.systemId, p_character: p.data.characterId, p_room: p.data.roomId, p_session: query.data.session ?? null,
    });
    return sendResult(reply, data, error);
  });
  app.put(owner + '/:roomId', options(httpSchemas.LocalityNavigationSaved), async (request, reply) => {
    const p = room.safeParse(request.params);
    const input = save.safeParse(request.body);
    if (!p.success || !input.success) return sendResult(reply, invalid, null);
    const { data, error } = await request.supabase!.rpc('save_locality_navigation', {
      p_system: p.data.systemId, p_room: p.data.roomId, p_input: input.data,
    });
    return sendResult(reply, data, error);
  });
  app.post(player + '/moves', options(httpSchemas.LocalityMoveResult), async (request, reply) => {
    const p = character.safeParse(request.params);
    const input = move.safeParse(request.body);
    if (!p.success || !input.success) return sendResult(reply, invalid, null);
    const { data, error } = await request.supabase!.rpc('move_character_locality', {
      p_system: p.data.systemId, p_character: p.data.characterId, p_room: input.data.room_id,
    });
    return sendResult(reply, data, error);
  });
}
