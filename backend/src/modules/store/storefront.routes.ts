import type { FastifyInstance, FastifyReply } from 'fastify';
import { httpSchemas } from '@rpg/contracts/http-schemas';
import { z } from 'zod';
import { authOptions, errorSchema, systemParamsSchema } from '../../http/route-options.js';

const playerParams = systemParamsSchema.extend({ characterId: z.uuid() });
const page = z.strictObject({ page: z.string().regex(/^[1-9][0-9]{0,4}$/).transform(Number).pipe(z.number().max(10000)).default(1) });
const money = z.string().regex(/^[0-9]{1,14}(\.[0-9]{1,6})?$/);
const revision = z.number().int().min(0).max(999999999);
const update = { id: z.uuid().nullable(), active: z.boolean(), expected_revision: revision };

const store = z.strictObject({
  ...update, name: z.string().trim().min(1).max(80), description: z.string().trim().max(1000),
  merchant:z.string().trim().max(80).nullable().optional(), location_id: z.uuid().nullable(), access: z.enum(['members', 'staff']),
});
const offer = z.strictObject({
  ...update, store_id: z.uuid(), currency_id: z.uuid(), item_id: z.uuid().nullable(),
  service_name: z.string().trim().min(1).max(80).nullable(),
  service_description: z.string().trim().min(1).max(1000).nullable(),
  price: money, stock: z.number().int().min(0).max(2147483647).nullable(),
  promotion_price: money.nullable(),
  promotion_start: z.iso.datetime({ offset: true }).nullable(),
  promotion_end: z.iso.datetime({ offset: true }).nullable(),
});
const purchase = z.strictObject({
  offer_id: z.uuid(), request_id: z.uuid(), quantity: z.number().int().min(1).max(1000000),
  expected_revision: revision.min(1), expected_unit_price: money, currency_id: z.uuid(),
});

const failures = {
  invalid_input: [400, 'Confira os dados da loja.'],
  forbidden: [403, 'Você não tem acesso a esta loja.'],
  not_found: [404, 'A loja, moeda ou personagem não está disponível neste sistema.'],
  unavailable: [409, 'A oferta não está mais disponível.'],
  conflict: [409, 'A configuração mudou. Recarregue para revisar os dados.'],
  idempotency_conflict: [409, 'O identificador já foi usado em outra compra.'],
  price_changed: [409, 'A oferta mudou. Confira os dados atuais antes de comprar.'],
  insufficient_funds: [409, 'Saldo insuficiente na moeda da oferta.'],
} as const;

function sendResult(reply: FastifyReply, data: unknown, error: unknown, success: 'ok' | 'purchased') {
  const parsed = z.object({ status: z.string() }).safeParse(data);
  if (!error && parsed.success) {
    if (parsed.data.status === success) return reply.send(data);
    if (Object.hasOwn(failures, parsed.data.status)) {
      const [code, message] = failures[parsed.data.status as keyof typeof failures];
      return reply.code(code).send({ error: message });
    }
  }
  return reply.code(500).send({ error: 'Não foi possível acessar as lojas.' });
}

function options(response: object) {
  return { ...authOptions, schema: { ...authOptions.schema, response: {
    200: response, 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 500: errorSchema,
  } } };
}

export async function storefrontRoutes(app: FastifyInstance) {
  const owner = '/api/v1/owner/game-systems/:systemId/storefronts';
  const player = '/api/v1/game-systems/:systemId/characters/:characterId/storefronts';
  const readOptions = options(httpSchemas.StorefrontPage);

  for (const [path, schema] of [[owner, systemParamsSchema], [player, playerParams]] as const) {
    app.get(path, readOptions, async (request, reply) => {
      const p = schema.safeParse(request.params);
      const q = page.safeParse(request.query);
      if (!p.success || !q.success) return sendResult(reply, { status: 'invalid_input' }, null, 'ok');
      const { data, error } = await request.supabase!.rpc('read_system_storefronts', {
        p_system: p.data.systemId,
        p_character: 'characterId' in p.data ? p.data.characterId : null,
        p_page: q.data.page,
      });
      return sendResult(reply, data, error, 'ok');
    });
  }

  for (const [path, action, schema] of [[owner, 'store', store], [owner + '/offers', 'offer', offer]] as const) {
    app.put(path, options(httpSchemas.StorefrontMutation), async (request, reply) => {
      const p = systemParamsSchema.safeParse(request.params);
      const body = schema.safeParse(request.body);
      if (!p.success || !body.success) return sendResult(reply, { status: 'invalid_input' }, null, 'ok');
      const { data, error } = await request.supabase!.rpc('configure_system_storefront', {
        p_system: p.data.systemId, p_action: action, p_input: body.data,
      });
      return sendResult(reply, data, error, 'ok');
    });
  }

  app.post(player + '/purchases', options(httpSchemas.StorefrontReceipt), async (request, reply) => {
    const p = playerParams.safeParse(request.params);
    const body = purchase.safeParse(request.body);
    if (!p.success || !body.success) return sendResult(reply, { status: 'invalid_input' }, null, 'purchased');
    const payload = body.data;
    const { data, error } = await request.supabase!.rpc('purchase_storefront_offer', {
      p_system: p.data.systemId, p_character: p.data.characterId, p_offer: payload.offer_id,
      p_request: payload.request_id, p_quantity: payload.quantity, p_revision: payload.expected_revision,
      p_price: payload.expected_unit_price, p_currency: payload.currency_id,
    });
    return sendResult(reply, data, error, 'purchased');
  });
}
