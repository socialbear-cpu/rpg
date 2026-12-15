import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterEffectsSchema, characterEffectUpdateSchema, characterRuleEventRequestSchema, characterRuleEventResultSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';

const paramsSchema = z.strictObject({
  systemId: z.uuid(), characterId: z.uuid(), key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(),
});
const empty = z.strictObject({});
const errors = {
  forbidden: { code: 403, message: 'Você não tem permissão para acessar ou alterar os efeitos deste personagem.' },
  not_found: { code: 404, message: 'Personagem ou efeito indisponível.' },
  invalid_input: { code: 400, message: 'Alteração de efeito inválida.' },
  conflict: { code: 409, message: 'O efeito mudou. Confira o estado atualizado antes de tentar novamente.' },
  formula_error: { code: 422, message: 'A alteração deixaria um cálculo da ficha inválido.' },
} as const;
const resultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterEffectsSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'formula_error']) }),
]);
const eventResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterRuleEventResultSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'formula_error']) }),
]);

export async function characterEffectsRoutes(app: FastifyInstance) {
  const path = '/api/v1/game-systems/:systemId/characters/:characterId/effects';
  for (const method of ['GET', 'PATCH'] as const) {
    app.route({
      method, url: method === 'PATCH' ? path + '/:key' : path, ...authOptions,
      schema: {
        ...authOptions.schema,
        response: {
          200: z.toJSONSchema(characterEffectsSchema, { target: 'draft-7' }),
          400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
        },
      },
      config: method === 'PATCH' ? {
        swaggerTransform: ({ schema, url }) => ({
          url, schema: { ...schema, body: z.toJSONSchema(characterEffectUpdateSchema, { target: 'draft-7' }) },
        }),
      } : {},
      handler: async (request, reply) => {
        const params = paramsSchema.safeParse(request.params);
        const input = (method === 'PATCH' ? characterEffectUpdateSchema : empty).safeParse(request.body ?? {});
        if (!params.success || !input.success || !empty.safeParse(request.query ?? {}).success) {
          return reply.code(400).send({ error: errors.invalid_input.message });
        }
        const { systemId, characterId, key } = params.data;
        try {
          const { data, error } = await request.supabase!.rpc('character_effect_state', {
            p_system: systemId, p_character: characterId,
            ...('active' in input.data ? { p_key: key, p_active: input.data.active, p_expected_revision: input.data.expected_revision } : {}),
          });
          if (error) throw error;
          const result = resultSchema.parse(data);
          if (result.status === 'ok') return reply.send(result.data);
          const failure = errors[result.status];
          return reply.code(failure.code).send({ error: failure.message });
        } catch {
          return reply.code(500).send({ error: 'Não foi possível acessar os efeitos do personagem.' });
        }
      },
    });
  }
  app.post('/api/v1/game-systems/:systemId/characters/:characterId/rule-events', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      response: {
        200: z.toJSONSchema(characterRuleEventResultSchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema,
        409: errorSchema, 422: errorSchema, 429: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({
        url, schema: { ...schema, body: z.toJSONSchema(characterRuleEventRequestSchema, { target: 'draft-7' }) },
      }),
    },
  }, async (request, reply) => {
    const params = paramsSchema.safeParse(request.params);
    const input = characterRuleEventRequestSchema.safeParse(request.body);
    if (!params.success || !input.success || !empty.safeParse(request.query ?? {}).success) {
      return reply.code(400).send({ error: 'Solicitação de evento inválida.' });
    }
    try {
      const { data, error } = await request.supabase!.rpc('emit_character_rule_event', {
        p_system: params.data.systemId, p_character: params.data.characterId,
        p_event: input.data.event_key, p_request: input.data.request_id,
      });
      if (error?.code === 'PT429') {
        return reply.header('Retry-After', '60').code(429).send({ error: 'Limite de eventos atingido. Tente novamente em instantes.' });
      }
      if (error) throw error;
      const result = eventResultSchema.parse(data);
      switch (result.status) {
        case 'ok': return reply.send(result.data);
        case 'forbidden': return reply.code(403).send({ error: 'Você não tem permissão para registrar este evento.' });
        case 'not_found': return reply.code(404).send({ error: 'Personagem ou evento indisponível.' });
        case 'invalid_input': return reply.code(400).send({ error: 'Solicitação de evento inválida.' });
        case 'conflict': return reply.code(409).send({ error: 'A solicitação conflita com um evento ou condição da ficha.' });
        case 'formula_error': return reply.code(422).send({ error: 'O evento deixaria um cálculo da ficha inválido.' });
      }
    } catch {
      return reply.code(500).send({ error: 'Não foi possível registrar o evento.' });
    }
  });
}
