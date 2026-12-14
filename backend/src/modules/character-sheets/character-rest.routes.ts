import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterRestRequestSchema, characterRestResultSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';

const paramsSchema = z.strictObject({ systemId: z.uuid(), characterId: z.uuid() });
const errors = {
  forbidden: { code: 403, message: 'Você não tem permissão para descansar neste sistema.' },
  not_found: { code: 404, message: 'Personagem indisponível.' },
  invalid_input: { code: 400, message: 'Solicitação de descanso inválida.' },
  unavailable: { code: 409, message: 'Esta ficha não possui condições ou recursos configurados para descanso.' },
  formula_error: { code: 422, message: 'O descanso deixaria um cálculo da ficha inválido.' },
} as const;
const resultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterRestResultSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'unavailable', 'formula_error']) }),
]);

export async function characterRestRoutes(app: FastifyInstance) {
  app.post('/api/v1/game-systems/:systemId/characters/:characterId/rest', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      response: {
        200: z.toJSONSchema(characterRestResultSchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({
        url, schema: { ...schema, body: z.toJSONSchema(characterRestRequestSchema, { target: 'draft-7' }) },
      }),
    },
  }, async (request, reply) => {
    const params = paramsSchema.safeParse(request.params);
    const input = characterRestRequestSchema.safeParse(request.body);
    if (!params.success || !input.success) return reply.code(400).send({ error: errors.invalid_input.message });

    try {
      const { data, error } = await request.supabase!.rpc('rest_character', {
        p_system: params.data.systemId, p_character: params.data.characterId, p_request: input.data.request_id,
      });
      if (error) throw error;
      const result = resultSchema.parse(data);
      if (result.status === 'ok') return reply.send(result.data);
      const failure = errors[result.status];
      return reply.code(failure.code).send({ error: failure.message });
    } catch {
      return reply.code(500).send({ error: 'Não foi possível registrar o descanso.' });
    }
  });
}
