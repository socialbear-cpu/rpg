import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { creationRequestsSchema } from '@rpg/contracts/creation-schema';
import { authOptions, errorSchema } from '../../http/route-options.js';

const params = z.strictObject({ systemId: z.uuid(), requestId: z.uuid().optional() });
const decisionSchema = z.strictObject({ decision: z.enum(['approved', 'rejected']) });
const resultSchema = z.strictObject({ status: z.literal('ok') });
const failure = z.object({ status: z.enum(['invalid_input', 'forbidden', 'not_found', 'conflict']) });
const errors = { invalid_input: 400, forbidden: 403, not_found: 404, conflict: 409 } as const;

export async function characterCreationRoutes(app: FastifyInstance) {
  const path = '/api/v1/game-systems/:systemId/character-creation-requests';
  for (const method of ['GET', 'POST'] as const) {
    const output = method === 'GET' ? creationRequestsSchema : resultSchema;
    app.route({
      method, url: method === 'GET' ? path : `${path}/:requestId`, ...authOptions,
      schema: { ...authOptions.schema, response: {
        200: z.toJSONSchema(output, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 500: errorSchema,
      } },
      handler: async (request, reply) => {
        const scope = params.safeParse(request.params);
        const decision = method === 'POST' ? decisionSchema.safeParse(request.body) : undefined;
        if (!scope.success || (decision && !decision.success)) return reply.code(400).send({ error: 'Pedido inválido.' });
        try {
          const { data, error } = await request.supabase!.rpc('character_creation_requests', {
            p_system: scope.data.systemId, p_request: scope.data.requestId ?? null, p_decision: decision?.data?.decision ?? null,
          });
          if (error) throw error;
          const refusal = failure.safeParse(data);
          if (refusal.success) return reply.code(errors[refusal.data.status]).send({
            error: refusal.data.status === 'conflict' ? 'O pedido ou a ficha publicada mudou. Confira a versão antes de decidir.' : 'Não foi possível processar o pedido.',
          });
          return reply.send(method === 'GET' ? creationRequestsSchema.parse(data.data) : resultSchema.parse(data));
        } catch {
          return reply.code(500).send({ error: 'Não foi possível carregar os pedidos de criação.' });
        }
      },
    });
  }
}
