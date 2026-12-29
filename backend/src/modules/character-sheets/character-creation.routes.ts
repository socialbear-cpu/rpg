import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { creationRequestsSchema, creationRollDraftSchema, creationRollInputSchema, creationRollResultSchema } from '@rpg/contracts/creation-schema';
import { authOptions, errorSchema } from '../../http/route-options.js';

const params = z.strictObject({ systemId: z.uuid(), requestId: z.uuid().optional() });
const decisionSchema = z.strictObject({ decision: z.enum(['approved', 'rejected']) });
const resultSchema = z.strictObject({ status: z.literal('ok') });
const failure = z.object({ status: z.enum(['invalid_input', 'forbidden', 'not_found', 'conflict']) });
const errors = { invalid_input: 400, forbidden: 403, not_found: 404, conflict: 409 } as const;

export async function characterCreationRoutes(app: FastifyInstance) {
  const rollPath = '/api/v1/game-systems/:systemId/creation-rolls';
  for (const method of ['GET', 'POST'] as const) {
    const output = method === 'GET' ? creationRollDraftSchema : creationRollResultSchema;
    app.route({
      method, url: rollPath, ...authOptions,
      schema: { ...authOptions.schema, response: {
        200: z.toJSONSchema(output, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 500: errorSchema,
      } },
      handler: async (request, reply) => {
        const scope = params.safeParse(request.params);
        if (!scope.success) return reply.code(400).send({ error: 'Sistema inválido.' });
        const p_system = scope.data.systemId;
        try {
          reply.header('Cache-Control', 'no-store');
          if (method === 'GET') {
            const input = z.strictObject({ publication_id: z.uuid() }).safeParse(request.query);
            if (!input.success) return reply.code(400).send({ error: 'Versão da ficha inválida.' });
            const { data, error } = await request.supabase!.rpc('get_creation_roll_draft', {
              p_system, p_publication: input.data.publication_id,
            });
            if (error) throw error;
            return reply.send(creationRollDraftSchema.parse(data));
          }
          const input = creationRollInputSchema.safeParse(request.body);
          if (!input.success) return reply.code(400).send({ error: 'Rolagem inválida.' });
          const { draft_id, revision, field_key, request_id } = input.data;
          const { data, error } = await request.supabase!.rpc('roll_creation_attribute', {
            p_system, p_draft: draft_id, p_revision: revision, p_field: field_key, p_request: request_id,
            ...(input.data.choice !== undefined && { p_choice: input.data.choice }),
          });
          if (error) throw error;
          return reply.send(creationRollResultSchema.parse(data));
        } catch (error) {
          const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
          if (code === '42501') return reply.code(403).send({ error: 'Rolagem indisponível neste sistema.' });
          if (code === 'P0002') return reply.code(404).send({ error: 'Criação indisponível.' });
          if (code === 'P1390') return reply.code(409).send({ error: 'A ficha ou as tentativas disponíveis mudaram. Confira as rolagens.' });
          request.log.error(error);
          return reply.code(500).send({ error: 'Não foi possível obter a rolagem.' });
        }
      },
    });
  }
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
