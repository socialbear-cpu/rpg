import type { FastifyInstance, FastifyReply } from 'fastify';
import { httpSchemas } from '@rpg/contracts/http-schemas';
import { z } from 'zod';
import { authOptions, errorSchema, systemParamsSchema } from '../../http/route-options.js';

const visibility = z.enum(['private', 'public']);
const revision = z.number().int().min(0).max(2147483647);
const save = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('publish'), expected_revision: revision, visibility,
    title: z.string().trim().min(1).max(80), description: z.string().trim().max(500) }),
  z.strictObject({ action: z.literal('visibility'), expected_revision: revision, visibility }),
]);
const positiveParam = z.string().regex(/^[1-9][0-9]{0,9}$/).transform(Number).pipe(z.number().int().max(2147483647));
const version = z.strictObject({ templateId: z.uuid(), version: positiveParam });
const page = z.strictObject({ page: positiveParam.pipe(z.number().max(10000)).optional() });
const clone = z.strictObject({ request_id: z.uuid(), name: z.string().trim().min(1).max(80) });
const importBundle = z.record(z.string(), z.unknown());
const previewImport = z.strictObject({ bundle: importBundle });
const importInput = clone.extend({ bundle: importBundle });
const templateId = z.strictObject({ templateId: z.uuid() });
const comparison = z.strictObject({ from: positiveParam, to: positiveParam });
const update = z.strictObject({ action: z.enum(['preview', 'apply']), expected_version: revision.min(1), version: revision.min(1) });
const importBodyLimit = 2_100_000;

const errors = {
  invalid_input: [400, 'Confira os dados do template.'],
  forbidden: [403, 'Você não tem acesso a esta ação.'],
  not_found: [404, 'Template ou versão indisponível.'],
  conflict: [409, 'A operação conflita com uma alteração recente. Atualize e tente novamente.'],
  incompatible: [422, 'O pacote contém definições incompatíveis ou excede o tamanho permitido.'],
  unsupported_format: [422, 'A versão do formato de importação não é compatível.'],
  missing_reference: [422, 'O pacote tem dependências ou referências ausentes.'],
} as const;

function options(response: object) {
  return { ...authOptions, schema: { ...authOptions.schema, response: {
    200: response, 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema,
    409: errorSchema, 413: errorSchema, 422: errorSchema, 429: errorSchema, 500: errorSchema,
  } } };
}

function sendResult(reply: FastifyReply, data?: unknown, error?: unknown) {
  const status = z.object({ status: z.string() }).safeParse(data);
  if (!error && status.success) {
    if (status.data.status === 'ok') return reply.send(data);
    if (Object.hasOwn(errors, status.data.status)) {
      const [code, message] = errors[status.data.status as keyof typeof errors];
      return reply.code(code).send({ error: message });
    }
  }
  return reply.code(500).send({ error: 'Não foi possível acessar os templates.' });
}

export async function systemTemplatesRoutes(app: FastifyInstance) {
  const owner = '/api/v1/owner/game-systems/:systemId/template';
  const library = '/api/v1/system-templates';
  const origin = '/api/v1/owner/game-systems/:systemId/template-origin';
  const versionPath = library + '/:templateId/versions/:version';
  const invalid = { status: 'invalid_input' };

  app.get(owner, options(httpSchemas.ManagedSystemTemplate), async (request, reply) => {
    const params = systemParamsSchema.safeParse(request.params);
    if (!params.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('read_managed_system_template', { p_system: params.data.systemId });
    return sendResult(reply, data, error);
  });
  app.put(owner, options(httpSchemas.SavedSystemTemplate), async (request, reply) => {
    const params = systemParamsSchema.safeParse(request.params);
    const parsed = save.safeParse(request.body);
    if (!params.success || !parsed.success) return sendResult(reply, invalid);
    const input = parsed.data;
    const { data, error } = await request.supabase!.rpc('save_managed_system_template', {
      p_system: params.data.systemId, p_action: input.action, p_revision: input.expected_revision, p_visibility: input.visibility,
      p_title: input.action === 'publish' ? input.title : null, p_description: input.action === 'publish' ? input.description : null,
    });
    return sendResult(reply, data, error);
  });
  app.get(library, options(httpSchemas.SystemTemplatePage), async (request, reply) => {
    const parsed = page.safeParse(request.query);
    if (!parsed.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('list_system_templates', { p_page: parsed.data.page ?? 1 });
    return sendResult(reply, data, error);
  });
  app.post(library + '/imports/preview', { ...options(httpSchemas.SystemTemplateImportPreview), bodyLimit: importBodyLimit }, async (request, reply) => {
    const input = previewImport.safeParse(request.body);
    if (!input.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('preview_system_template_import', { p_bundle: input.data.bundle });
    return sendResult(reply, data, error);
  });
  app.post(library + '/imports', { ...options(httpSchemas.SystemTemplateClone), bodyLimit: importBodyLimit }, async (request, reply) => {
    const input = importInput.safeParse(request.body);
    if (!input.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('import_system_template', {
      p_bundle: input.data.bundle, p_request: input.data.request_id, p_name: input.data.name,
    });
    return sendResult(reply, data, error);
  });
  app.get(library + '/:templateId/comparison', options(httpSchemas.SystemTemplateComparisonResponse), async (request, reply) => {
    const params = templateId.safeParse(request.params);
    const range = comparison.safeParse(request.query);
    if (!params.success || !range.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('compare_system_template_versions', {
      p_template: params.data.templateId, p_from: range.data.from, p_to: range.data.to,
    });
    return sendResult(reply, data, error);
  });
  app.get(origin, options(httpSchemas.SystemTemplateOriginResponse), async (request, reply) => {
    const params = systemParamsSchema.safeParse(request.params);
    if (!params.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('read_system_template_origin', { p_system: params.data.systemId });
    return sendResult(reply, data, error);
  });
  app.post(origin + '/updates', options(httpSchemas.SystemTemplateUpdateResponse), async (request, reply) => {
    const params = systemParamsSchema.safeParse(request.params);
    const input = update.safeParse(request.body);
    if (!params.success || !input.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('update_system_from_template', {
      p_system: params.data.systemId, p_action: input.data.action, p_expected: input.data.expected_version, p_version: input.data.version,
    });
    return sendResult(reply, data, error);
  });
  app.get(versionPath, options(httpSchemas.SystemTemplateVersion), async (request, reply) => {
    const params = version.safeParse(request.params);
    if (!params.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('read_system_template_version', {
      p_template: params.data.templateId, p_version: params.data.version,
    });
    return sendResult(reply, data, error);
  });
  app.post(versionPath + '/clones', options(httpSchemas.SystemTemplateClone), async (request, reply) => {
    const params = version.safeParse(request.params);
    const input = clone.safeParse(request.body);
    if (!params.success || !input.success) return sendResult(reply, invalid);
    const { data, error } = await request.supabase!.rpc('clone_system_template', {
      p_template: params.data.templateId, p_version: params.data.version, p_request: input.data.request_id, p_name: input.data.name,
    });
    return sendResult(reply, data, error);
  });
}
