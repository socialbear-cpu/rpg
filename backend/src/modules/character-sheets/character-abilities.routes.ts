import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterAbilitiesSchema, characterAbilityUpdateSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';

const path = '/api/v1/game-systems/:systemId/characters/:characterId/abilities';
const paramsSchema = z.strictObject({
  systemId: z.uuid(), characterId: z.uuid(), key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(),
});
const responseSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterAbilitiesSchema }),
  z.object({ status: z.enum(['forbidden', 'not_found', 'invalid_input']) }),
]);
const errors = {
  forbidden: { code: 403, message: 'Você não tem permissão para acessar ou conceder estas habilidades.' },
  not_found: { code: 404, message: 'Personagem ou habilidade indisponível nesta ficha.' },
  invalid_input: { code: 400, message: 'Solicitação de habilidade inválida.' },
} as const;

export async function characterAbilityRoutes(app: FastifyInstance) {
  for (const mutation of [false, true]) {
    app.route({
      method: mutation ? 'PATCH' : 'GET',
      url: mutation ? path + '/:key' : path,
      ...authOptions,
      schema: { ...authOptions.schema, response: {
        200: z.toJSONSchema(characterAbilitiesSchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
      } },
      ...(mutation && { config: { swaggerTransform: ({ schema, url }) => ({
        url, schema: { ...schema, body: z.toJSONSchema(characterAbilityUpdateSchema, { target: 'draft-7' }) },
      }) } }),
      handler: async (request, reply) => {
        const params = paramsSchema.safeParse(request.params);
        const input = mutation ? characterAbilityUpdateSchema.safeParse(request.body) : null;
        if (!params.success || input?.success === false) return reply.code(400).send({ error: errors.invalid_input.message });
        const { systemId, characterId, key } = params.data;
        try {
          const { data, error } = await request.supabase!.rpc('character_sheet_abilities', {
            p_system: systemId, p_character: characterId,
            ...(input && { p_key: key, p_granted: input.data.granted }),
          });
          if (error) throw error;
          const result = responseSchema.parse(data);
          if (result.status === 'ok') return reply.send(result.data);
          const failure = errors[result.status];
          return reply.code(failure.code).send({ error: failure.message });
        } catch {
          return reply.code(500).send({ error: 'Não foi possível acessar ou atualizar as habilidades da ficha.' });
        }
      },
    });
  }
}
