import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { itemConsumptionSchema, itemConsumptionResultSchema } from '@rpg/contracts/item-rules';
import { authOptions, errorSchema } from '../../http/route-options.js';

const params = z.strictObject({ systemId: z.uuid(), characterId: z.uuid() });
const errors = {
  invalid_input: { code: 400, message: 'Solicitação de consumo inválida.' },
  forbidden: { code: 403, message: 'Você não pode consumir itens neste inventário.' },
  not_found: { code: 404, message: 'Personagem indisponível.' },
  conflict: { code: 409, message: 'A solicitação já foi usada para outra pilha.' },
  unavailable: { code: 422, message: 'O consumível está indisponível para esta ficha.' },
  ineligible: { code: 422, message: 'O personagem não atende aos requisitos do consumível ou da ação.' },
  formula_error: { code: 422, message: 'O consumível deixaria um cálculo da ficha inválido.' },
} as const;
const response = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: itemConsumptionResultSchema }),
  z.strictObject({ status: z.enum(['invalid_input', 'forbidden', 'not_found', 'conflict', 'unavailable', 'ineligible', 'formula_error']) }),
]);

export async function characterConsumptionRoutes(app: FastifyInstance) {
  app.post('/api/v1/game-systems/:systemId/characters/:characterId/inventory/consume', {
    ...authOptions,
    schema: { ...authOptions.schema, response: {
      200: z.toJSONSchema(itemConsumptionResultSchema, { target: 'draft-7' }),
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
    } },
    config: { swaggerTransform: ({ schema, url }) => ({
      url, schema: { ...schema, body: z.toJSONSchema(itemConsumptionSchema, { target: 'draft-7' }) },
    }) },
  }, async (request, reply) => {
    const scope = params.safeParse(request.params);
    const input = itemConsumptionSchema.safeParse(request.body);
    if (!scope.success || !input.success) return reply.code(400).send({ error: errors.invalid_input.message });
    try {
      const { data, error } = await request.supabase!.rpc('consume_character_item', {
        p_system: scope.data.systemId, p_character: scope.data.characterId,
        p_stack: input.data.stack_id, p_request: input.data.request_id,
      });
      if (error) throw error;
      const result = response.parse(data);
      if (result.status === 'ok') return reply.send(result.data);
      const failure = errors[result.status];
      return reply.code(failure.code).send({ error: failure.message });
    } catch {
      return reply.code(500).send({ error: 'Não foi possível consumir o item.' });
    }
  });
}
