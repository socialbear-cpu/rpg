import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { systemModulePreviewSchema, systemModulesConflictSchema, systemModulesInputSchema, systemModulesSchema } from '@rpg/contracts/system-modules';
import { authOptions, errorSchema, systemParamsSchema } from '../../http/route-options.js';

const empty = z.strictObject({});
const resultSchema = z.strictObject({ status: z.literal('ok'), data: systemModulesSchema });
const actions = [
  { method: 'GET', suffix: '', action: 'read' },
  { method: 'POST', suffix: '/preview', action: 'preview' },
  { method: 'PUT', suffix: '', action: 'save' },
] as const;

export async function systemModulesRoutes(app: FastifyInstance) {
  for (const route of actions) {
    app.route({
      method: route.method,
      url: '/api/v1/owner/game-systems/:systemId/settings/modules' + route.suffix,
      ...authOptions,
      schema: { ...authOptions.schema, response: {
        200: z.toJSONSchema(systemModulesSchema, { target: 'draft-7' }),
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
        409: z.toJSONSchema(systemModulesConflictSchema, { target: 'draft-7' }),
      } },
      handler: async (request, reply) => {
        const params = systemParamsSchema.safeParse(request.params);
        const query = empty.safeParse(request.query);
        const body = (route.action === 'read' ? empty : systemModulesInputSchema).safeParse(request.body ?? {});
        if (!params.success || !query.success || !body.success)
          return reply.code(400).send({ error: 'Confira os módulos e a revisão.' });
        const { data, error } = await request.supabase!.rpc('manage_system_modules', {
          p_action: route.action, p_system: params.data.systemId, p_payload: body.data,
        });
        const result = resultSchema.safeParse(data);
        if (!error && result.success) return reply.send(result.data.data);
        if (!error && data?.status === 'conflict') {
          const preview = systemModulePreviewSchema.safeParse(data.data);
          return reply.code(409).send({
            error: 'Existem dependências, operações pendentes ou uma revisão mais recente. Confira a prévia antes de salvar.',
            ...(preview.success ? { preview: preview.data } : {}),
          });
        }
        const codes: Record<string, 400 | 403 | 404> = { invalid_input: 400, forbidden: 403, not_found: 404 };
        const code = typeof data?.status === 'string' && Object.hasOwn(codes, data.status) ? codes[data.status] : undefined;
        if (!error && code) return reply.code(code).send({ error: 'Não foi possível executar esta ação.' });
        return reply.code(500).send({ error: 'Não foi possível carregar ou salvar os módulos.' });
      },
    });
  }
}
