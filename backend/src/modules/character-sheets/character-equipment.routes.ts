import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { characterEquipmentSchema, equipmentChangeSchema, equipmentChangeResultSchema } from '@rpg/contracts/equipment';
import { authOptions, errorSchema } from '../../http/route-options.js';

const params = z.strictObject({ systemId: z.uuid(), characterId: z.uuid() });
const response = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: characterEquipmentSchema }),
  z.object({ status: z.enum(['forbidden', 'not_found']) }),
]);
const mutationErrors = {
  invalid_input: { code: 400, message: 'Alteração de equipamento inválida.' },
  forbidden: { code: 403, message: 'Você não pode alterar este equipamento.' },
  not_found: { code: 404, message: 'Personagem ou pilha indisponível.' },
  conflict: { code: 409, message: 'A solicitação já foi usada para outra alteração.' },
  slot_occupied: { code: 409, message: 'Um dos slots está ocupado.' },
  ineligible: { code: 422, message: 'O equipamento é incompatível com esta ficha.' },
  formula_error: { code: 422, message: 'A alteração deixaria um cálculo da ficha inválido.' },
} as const;
const mutationResponse = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ok'), data: equipmentChangeResultSchema }),
  z.strictObject({ status: z.enum(['invalid_input','forbidden','not_found','conflict','slot_occupied','ineligible','formula_error']) }),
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
  app.post('/api/v1/game-systems/:systemId/characters/:characterId/equipment', {
    ...authOptions,
    schema: { ...authOptions.schema, response: {
      200: z.toJSONSchema(equipmentChangeResultSchema, { target: 'draft-7' }),
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
    } },
    config: { swaggerTransform: ({ schema, url }) => ({
      url, schema: { ...schema, body: z.toJSONSchema(equipmentChangeSchema, { target: 'draft-7' }) },
    }) },
  }, async (request, reply) => {
    const scope = params.safeParse(request.params);
    const input = equipmentChangeSchema.safeParse(request.body);
    if (!scope.success || !input.success) return reply.code(400).send({ error: mutationErrors.invalid_input.message });
    try {
      const { data, error } = await request.supabase!.rpc('change_character_equipment', {
        p_system: scope.data.systemId, p_character: scope.data.characterId, p_stack: input.data.stack_id,
        p_request: input.data.request_id, p_equipped: input.data.equipped,
      });
      if (error) throw error;
      const result = mutationResponse.parse(data);
      if (result.status === 'ok') return reply.send(result.data);
      const failure = mutationErrors[result.status];
      return reply.code(failure.code).send({ error: failure.message });
    } catch {
      return reply.code(500).send({ error: 'Não foi possível alterar o equipamento.' });
    }
  });
}
