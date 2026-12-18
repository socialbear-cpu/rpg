import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterEquipmentSchema } from '@rpg/contracts/equipment';
import { authOptions, errorSchema } from '../../http/route-options.js';

const params = z.strictObject({ systemId: z.uuid(), characterId: z.uuid() });
const response = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterEquipmentSchema }),
  z.object({ status: z.enum(['forbidden', 'not_found']) }),
]);

export async function characterEquipmentRoutes(app: FastifyInstance) {
  app.get('/api/v1/game-systems/:systemId/characters/:characterId/equipment', {
    ...authOptions,
    schema: { ...authOptions.schema, response: {
      200: z.toJSONSchema(characterEquipmentSchema, { target: 'draft-7' }),
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
    } },
  }, async (request, reply) => {
    const scope = params.safeParse(request.params);
    if (!scope.success) return reply.code(400).send({ error: 'Personagem ou sistema inválido.' });
    try {
      const { data, error } = await request.supabase!.rpc('get_character_equipment', {
        p_system: scope.data.systemId, p_character: scope.data.characterId,
      });
      if (error) throw error;
      const result = response.parse(data);
      if (result.status === 'ok') return reply.send(result.data);
      if (result.status === 'forbidden') return reply.code(403).send({ error: 'Você não tem acesso aos equipamentos deste personagem.' });
      return reply.code(404).send({ error: 'Personagem indisponível.' });
    } catch {
      return reply.code(500).send({ error: 'Não foi possível consultar a compatibilidade dos equipamentos.' });
    }
  });
}
