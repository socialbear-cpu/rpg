import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterActionHistorySchema, characterActionExecutionRequestSchema, characterActionResultSchema, characterActionUsesSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';

const characterPath = '/api/v1/game-systems/:systemId/characters/:characterId/actions';
const characterParams = z.strictObject({ systemId: z.uuid(), characterId: z.uuid() });
const paramsSchema = characterParams.extend({ key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/) });
const historyQuerySchema = z.strictObject({ before: z.uuid().optional() });
const errors = {
  forbidden: { code: 403, message: 'Você não tem permissão para executar esta ação.' },
  not_found: { code: 404, message: 'Personagem ou ação indisponível.' },
  invalid_input: { code: 400, message: 'Solicitação de ação inválida.' },
  conflict: { code: 409, message: 'A solicitação conflita com uma ação da ficha. Atualize a ficha e tente novamente.' },
  insufficient: { code: 422, message: 'Saldo insuficiente para executar esta ação.' },
  uses_exhausted: { code: 422, message: 'Os usos desta ação se esgotaram. Descanse para recuperá-los.' },
  recharging: { code: 422, message: 'A ação está recarregando. Consulte a ficha para ver quando os usos voltam.' },
  target_unavailable: { code: 422, message: 'O alvo precisa estar disponível na mesma mesa de voz.' },
  turn_unavailable: { code: 422, message: 'A ação com alvo exige o turno atual e participantes elegíveis no encontro.' },
  prerequisite_unmet: { code: 422, message: 'O personagem não atende aos pré-requisitos desta ação.' },
  attribute_unavailable: { code: 422, message: 'Preencha o atributo vinculado para executar esta ação.' },
  formula_error: { code: 422, message: 'A ação deixaria um cálculo da ficha inválido.' },
} as const;
const resultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterActionResultSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'insufficient', 'uses_exhausted', 'recharging', 'target_unavailable', 'turn_unavailable', 'prerequisite_unmet', 'attribute_unavailable', 'formula_error']) }),
]);
const historyResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterActionHistorySchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input']) }),
]);
const usesResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterActionUsesSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found']) }),
]);

export async function characterActionRoutes(app: FastifyInstance) {
  app.get(characterPath + '/uses', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      response: {
        200: z.toJSONSchema(characterActionUsesSchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    const params = characterParams.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Personagem inválido.' });
    try {
      const { systemId, characterId } = params.data;
      const { data, error } = await request.supabase!.rpc('get_character_sheet_action_uses', {
        p_system: systemId, p_character: characterId,
      });
      if (error) throw error;
      const result = usesResultSchema.parse(data);
      if (result.status === 'ok') return reply.send(result.data);
      const unavailable = errors[result.status];
      return reply.code(unavailable.code).send({ error: unavailable.message });
    } catch {
      return reply.code(500).send({ error: 'Não foi possível consultar os usos das ações.' });
    }
  });

  app.get(characterPath, {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      response: {
        200: z.toJSONSchema(characterActionHistorySchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({
        url, schema: { ...schema, querystring: z.toJSONSchema(historyQuerySchema, { target: 'draft-7' }) },
      }),
    },
  }, async (request, reply) => {
    const params = characterParams.safeParse(request.params);
    const input = historyQuerySchema.safeParse(request.query);
    if (!params.success || !input.success) return reply.code(400).send({ error: 'Consulta de histórico inválida.' });
    const { systemId, characterId } = params.data;
    try {
      const { data, error } = await request.supabase!.rpc('list_character_sheet_actions', {
        p_system: systemId, p_character: characterId, p_before: input.data.before ?? null,
      });
      if (error) throw error;
      const result = historyResultSchema.parse(data);
      switch (result.status) {
        case 'ok': return reply.send(result.data);
        case 'forbidden': return reply.code(403).send({ error: 'Você não tem permissão para consultar este histórico.' });
        case 'not_found': return reply.code(404).send({ error: 'Personagem indisponível.' });
        case 'invalid_input': return reply.code(400).send({ error: 'Página de histórico indisponível.' });
      }
    } catch {
      return reply.code(500).send({ error: 'Não foi possível carregar o histórico de ações.' });
    }
  });

  app.post(characterPath + '/:key', {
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
        url, schema: { ...schema, body: z.toJSONSchema(characterActionExecutionRequestSchema, { target: 'draft-7' }) },
      }),
    },
  }, async (request, reply) => {
    const params = paramsSchema.safeParse(request.params);
    const input = characterActionExecutionRequestSchema.safeParse(request.body);
    if (!params.success || !input.success) return reply.code(400).send({ error: errors.invalid_input.message });
    const { systemId, characterId, key } = params.data;
    try {
      const { data, error } = await request.supabase!.rpc('execute_character_sheet_action', {
        p_system: systemId, p_character: characterId, p_key: key, p_request: input.data.request_id,
        ...(input.data.target && { p_table: input.data.target.table_id, p_target: input.data.target.character_id }),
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
