import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterActionRequestSchema, characterActionResultSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';

const paramsSchema = z.strictObject({ systemId: z.uuid(), characterId: z.uuid(), key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/) });
const errors = {
  forbidden: { code: 403, message: 'Você não tem permissão para executar esta ação.' },
  not_found: { code: 404, message: 'Personagem ou ação indisponível.' },
  invalid_input: { code: 400, message: 'Solicitação de ação inválida.' },
  conflict: { code: 409, message: 'A solicitação conflita com uma ação da ficha. Atualize a ficha e tente novamente.' },
  insufficient: { code: 422, message: 'Saldo insuficiente para executar esta ação.' },
  attribute_unavailable: { code: 422, message: 'Preencha o atributo vinculado para executar esta ação.' },
  formula_error: { code: 422, message: 'A ação deixaria um cálculo da ficha inválido.' },
} as const;
const resultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterActionResultSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'insufficient', 'attribute_unavailable', 'formula_error']) }),
]);

export async function characterActionRoutes(app: FastifyInstance) {
  app.post('/api/v1/game-systems/:systemId/characters/:characterId/actions/:key', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      response: {
        200: z.toJSONSchema(characterActionResultSchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({
        url, schema: { ...schema, body: z.toJSONSchema(characterActionRequestSchema, { target: 'draft-7' }) },
      }),
    },
  }, async (request, reply) => {
    const params = paramsSchema.safeParse(request.params);
    const input = characterActionRequestSchema.safeParse(request.body);
    if (!params.success || !input.success) return reply.code(400).send({ error: errors.invalid_input.message });
    const { systemId, characterId, key } = params.data;
    try {
      const { data, error } = await request.supabase!.rpc('execute_character_sheet_action', {
        p_system: systemId, p_character: characterId, p_key: key, p_request: input.data.request_id,
      });
      if (error) throw error;
      const result = resultSchema.parse(data);
      if (result.status === 'ok') return reply.send(result.data);
      const failure = errors[result.status];
      return reply.code(failure.code).send({ error: failure.message });
    } catch {
      return reply.code(500).send({ error: 'Não foi possível executar a ação.' });
    }
  });
}
