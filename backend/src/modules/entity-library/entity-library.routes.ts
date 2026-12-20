import type { EntityDirectoryEntry, EntityLibrary, EntityTemplate, EntityTemplateInput, EntityTemplateProfile } from '@rpg/contracts/http/entity-library';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authOptions, errorSchema } from '../../http/route-options.js';

const path = '/api/v1/game-systems/:systemId/entity-library';
const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const revision = z.int().min(1).max(2147483647);
const amount = z.int().min(0).max(1000000);
const stack = z.strictObject({ item_id: z.uuid(), quantity: z.int().min(1).max(9999) });
export const entityTemplateProfileSchema: z.ZodType<EntityTemplateProfile> = z.strictObject({
  attributes: z.record(key, z.union([
    z.string().max(10000), z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER), z.array(z.string().max(80)).max(50),
  ])).optional(),
  resources: z.record(key, z.int().min(-1000000).max(1000000)).optional(),
  inventory: z.array(stack).max(30).optional(),
  abilities: z.array(key).max(40).optional(),
  effects: z.array(key).max(20).optional(),
  rewards: z.strictObject({ xp: amount.optional(), currency: amount.optional(), items: z.array(stack).max(30).optional() }).optional(),
});
const directoryFields = {
  kind: z.enum(['npc', 'creature']),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(2000),
  image_url: z.string().regex(/^https:\/\/\S+$/).max(2048).nullable(),
  locality_id: z.uuid().nullable(),
};
const templateFields = {
  ...directoryFields,
  visibility: z.enum(['master', 'members']),
  private_notes: z.string().max(4000),
  profile: entityTemplateProfileSchema,
  archived: z.boolean(),
};
const create: z.ZodType<EntityTemplateInput> = z.strictObject(templateFields);
const update = z.strictObject({ ...templateFields, expected_revision: revision });
const directoryEntry: z.ZodType<EntityDirectoryEntry> = z.strictObject({ ...directoryFields, id: z.uuid() });
const template: z.ZodType<EntityTemplate> = z.strictObject({
  ...templateFields, id: z.uuid(), revision, sheet_publication_id: z.uuid(),
});
const library: z.ZodType<EntityLibrary> = z.discriminatedUnion('can_manage', [
  z.strictObject({ can_manage: z.literal(true), entries: z.array(template).max(200), localities: z.array(z.strictObject({ id: z.uuid(), name: z.string() })) }),
  z.strictObject({ can_manage: z.literal(false), entries: z.array(directoryEntry).max(200) }),
]);
const failures = {
  forbidden: [403, 'Você não tem permissão para acessar ou alterar esta biblioteca.'],
  not_found: [404, 'Modelo indisponível neste sistema.'],
  invalid_input: [400, 'Dados do modelo inválidos.'],
  conflict: [409, 'O modelo mudou. Atualize a biblioteca e revise os dados antes de salvar.'],
  invalid_reference: [422, 'Confira as chaves da ficha, os valores e as referências do sistema.'],
  sheet_unavailable: [409, 'Publique uma ficha neste sistema antes de criar um modelo.'],
  library_full: [409, 'A biblioteca atingiu o limite de 200 modelos.'],
} as const;
const result = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: z.unknown() }),
  z.object({ status: z.enum(['forbidden', 'not_found', 'invalid_input', 'conflict', 'invalid_reference', 'sheet_unavailable', 'library_full']) }),
]);

export async function entityLibraryRoutes(app: FastifyInstance) {
  for (const [method, action] of [['GET', 'list'], ['POST', 'create'], ['PUT', 'update']] as const) {
    const paramsSchema = method === 'PUT'
      ? z.object({ systemId: z.uuid(), entityId: z.uuid() })
      : z.object({ systemId: z.uuid() });
    app.route({
      method, url: path + (method === 'PUT' ? '/:entityId' : ''), ...authOptions,
      schema: { ...authOptions.schema, response: {
        [method === 'POST' ? 201 : 200]: z.toJSONSchema(method === 'GET' ? library : template, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema,
        409: errorSchema, 422: errorSchema, 500: errorSchema,
      } },
      handler: async (request, reply) => {
        const params = paramsSchema.safeParse(request.params);
        const payload = method === 'GET' ? z.strictObject({}).safeParse(request.query)
          : (method === 'POST' ? create : update).safeParse(request.body);
        if (!params.success || !payload.success) return reply.code(400).send({ error: failures.invalid_input[1] });
        try {
          const { data, error } = await request.supabase!.rpc('manage_entity_library', {
            p_system: params.data.systemId, p_action: action,
            p_entity: 'entityId' in params.data ? params.data.entityId : null, p_payload: payload.data,
          });
          if (error) throw error;
          const response = result.parse(data);
          if (response.status !== 'ok') {
            const [code, message] = failures[response.status];
            return reply.code(code).send({ error: message });
          }
          const parsed = (method === 'GET' ? library : template).parse(response.data);
          return reply.code(method === 'POST' ? 201 : 200).send(parsed);
        } catch {
          return reply.code(500).send({ error: 'Não foi possível acessar a biblioteca.' });
        }
      },
    });
  }
}
