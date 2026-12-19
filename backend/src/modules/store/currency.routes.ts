import type { FastifyInstance, FastifyReply } from 'fastify';
import { httpSchemas } from '@rpg/contracts/http-schemas';
import { z } from 'zod';
import { authOptions, errorSchema } from '../../http/route-options.js';

const system = z.strictObject({ systemId: z.uuid() });
const character = system.extend({ characterId: z.uuid() });
const history = z.strictObject({
  currency_id: z.uuid().optional(),
  page: z.string().regex(/^[1-9][0-9]{0,4}$/).transform(Number).pipe(z.number().max(10000)).default(1),
});
const expected_revision = z.number().int().min(0).max(999999999);
const pair = { from_currency_id: z.uuid(), to_currency_id: z.uuid() };
const currency = z.strictObject({
  code: z.string().regex(/^[a-z][a-z0-9_-]{0,23}$/),
  name: z.string().trim().min(1).max(80),
  symbol: z.string().trim().max(12),
  image_url: z.string().regex(/^https:\/\/\S+$/).max(2048).nullable(),
  precision: z.number().int().min(0).max(6),
  active: z.boolean(),
  expected_revision,
});
const rate = z.strictObject({
  ...pair, rate: z.string().regex(/^[0-9]{1,12}(\.[0-9]{1,8})?$/), active: z.boolean(), expected_revision,
});
const exchange = z.strictObject({
  ...pair, request_id: z.uuid(), amount: z.string().regex(/^[0-9]{1,14}(\.[0-9]{1,6})?$/),
  rate_revision: expected_revision.min(1),
});

const errors = {
  invalid_input: [400, 'Confira os dados informados.'],
  forbidden: [403, 'Você não tem acesso a esta ação de economia.'],
  not_found: [404, 'Personagem ou moeda indisponível neste sistema.'],
  unavailable: [409, 'Esta conversão está desativada.'],
  conflict: [409, 'A configuração mudou. Atualize os dados antes de tentar novamente.'],
  idempotency_conflict: [409, 'O identificador já foi usado para outra conversão.'],
  insufficient_funds: [409, 'Saldo insuficiente para a conversão.'],
  invalid_amount: [422, 'O valor fica fora da precisão ou do limite da carteira.'],
} as const;

function sendResult(reply: FastifyReply, data: unknown, error: unknown, success: 'ok' | 'exchanged') {
  const result = z.object({ status: z.string() }).safeParse(data);
  if (!error && result.success) {
    if (result.data.status === success) return reply.send(data);
    if (Object.hasOwn(errors, result.data.status)) {
      const [code, message] = errors[result.data.status as keyof typeof errors];
      return reply.code(code).send({ error: message });
    }
  }
  return reply.code(500).send({ error: 'Não foi possível acessar a economia do sistema.' });
}

function options(output: object) {
  return { ...authOptions, schema: { ...authOptions.schema, response: {
    200: output, 400: errorSchema, 401: errorSchema, 403: errorSchema,
    404: errorSchema, 409: errorSchema, 422: errorSchema, 500: errorSchema,
  } } };
}

export async function currencyRoutes(app: FastifyInstance) {
  const base = '/api/v1/game-systems/:systemId';
  const wallet = base + '/characters/:characterId/wallet';
  const readOptions = options(httpSchemas.SystemCurrencyWallet);
  app.get(base + '/currencies', readOptions, async (request, reply) => {
    const params = system.safeParse(request.params);
    if (!params.success) return sendResult(reply, { status: 'invalid_input' }, null, 'ok');
    const { data, error } = await request.supabase!.rpc('read_system_currencies', { p_system: params.data.systemId });
    return sendResult(reply, data, error, 'ok');
  });
  app.get(wallet, readOptions, async (request, reply) => {
    const params = character.safeParse(request.params);
    const query = history.safeParse(request.query);
    if (!params.success || !query.success) return sendResult(reply, { status: 'invalid_input' }, null, 'ok');
    const { data, error } = await request.supabase!.rpc('read_system_currencies', {
      p_system: params.data.systemId, p_character: params.data.characterId,
      p_currency: query.data.currency_id ?? null, p_page: query.data.page,
    });
    return sendResult(reply, data, error, 'ok');
  });
  app.post(wallet + '/exchanges', options(httpSchemas.CurrencyExchangeReceipt), async (request, reply) => {
    const params = character.safeParse(request.params);
    const body = exchange.safeParse(request.body);
    if (!params.success || !body.success) return sendResult(reply, { status: 'invalid_input' }, null, 'exchanged');
    const { data, error } = await request.supabase!.rpc('exchange_character_currency', {
      p_system: params.data.systemId, p_character: params.data.characterId, p_input: body.data,
    });
    return sendResult(reply, data, error, 'exchanged');
  });
  for (const [path, action, schema] of [['currencies', 'currency', currency], ['currency-rates', 'rate', rate]] as const) {
    app.put('/api/v1/owner/game-systems/:systemId/' + path, options(httpSchemas.CurrencyConfigurationResult), async (request, reply) => {
      const params = system.safeParse(request.params);
      const body = schema.safeParse(request.body);
      if (!params.success || !body.success) return sendResult(reply, { status: 'invalid_input' }, null, 'ok');
      const { data, error } = await request.supabase!.rpc('configure_system_currency', {
        p_system: params.data.systemId, p_action: action, p_input: body.data,
      });
      return sendResult(reply, data, error, 'ok');
    });
  }
}
