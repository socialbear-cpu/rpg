import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterBaseAttributeResultSchema, characterBaseAttributeUpdateSchema, characterSheetFieldUpdateSchema } from '@rpg/contracts/game-systems';
import { authOptions, errorSchema } from '../../http/route-options.js';

const paramsSchema = z.strictObject({
  systemId: z.uuid(), characterId: z.uuid(), key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
});
const errors = {
  forbidden: { code: 403, message: 'Você não tem permissão para alterar este atributo.' },
  not_found: { code: 404, message: 'Personagem indisponível.' },
  invalid_input: { code: 400, message: 'Atributo ou valor inválido.' },
  conflict: { code: 409, message: 'A ficha mudou. Confira os dados atualizados antes de salvar.' },
  formula_error: { code: 422, message: 'A alteração deixaria um cálculo da ficha inválido.' },
} as const;
const resultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterBaseAttributeResultSchema }),
  z.strictObject({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'formula_error']) }),
]);

export async function characterBaseAttributeRoutes(app: FastifyInstance) {
  for (const legacy of [true, false]) {
    const path = legacy ? 'attributes' : 'fields';
    const inputSchema = legacy ? characterBaseAttributeUpdateSchema : characterSheetFieldUpdateSchema;
    app.patch(`/api/v1/game-systems/:systemId/characters/:characterId/${path}/:key`, {
      ...authOptions,
      schema: {
        ...authOptions.schema,
        response: {
          200: z.toJSONSchema(characterBaseAttributeResultSchema, { target: 'draft-7' }),
          400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
        },
      },
      config: {
        swaggerTransform: ({ schema, url }) => ({
          url, schema: { ...schema, body: z.toJSONSchema(inputSchema, { target: 'draft-7' }) },
        }),
      },
    }, async (request, reply) => {
      const params = paramsSchema.safeParse(request.params);
      const input = inputSchema.safeParse(request.body);
      if (!params.success || !input.success) return reply.code(400).send({ error: errors.invalid_input.message });

      try {
        const { systemId, characterId, key } = params.data;
        const { value, expected_revision } = input.data;
        const { data, error } = await request.supabase!.rpc(legacy ? 'set_character_base_attribute' : 'set_character_sheet_field', {
          p_system: systemId, p_character: characterId, p_key: key, p_value: value,
          ...(legacy ? { p_expected_revision: expected_revision } : { p_revision: expected_revision }),
        });
        if (error) throw error;
        const result = resultSchema.parse(data);
        if (result.status === 'ok') return reply.send(result.data);
        const failure = errors[result.status];
        return reply.code(failure.code).send({ error: failure.message });
      } catch {
        return reply.code(500).send({ error: 'Não foi possível salvar o atributo.' });
      }
    });
  }
}
