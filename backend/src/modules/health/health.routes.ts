import type { FastifyInstance } from 'fastify';
import { loadConfig } from '../../config.js';

export async function healthRoutes(app: FastifyInstance) {
  let probe: Promise<boolean> | undefined;
  async function ready() {
    try {
      const config = loadConfig(process.env);
      const base = config.supabaseUrl.replace(/\/$/, '');
      const responses = await Promise.all([
        fetch(`${base}/auth/v1/health`, { headers: { apikey: config.supabasePublishableKey }, signal: AbortSignal.timeout(3000) }),
        fetch(`${base}/rest/v1/rpc/get_service_readiness`, { headers: { apikey: config.supabasePublishableKey }, signal: AbortSignal.timeout(3000) }),
      ]);
      return responses.every((response) => response.ok) && await responses[1]!.json() === true;
    } catch { return false; }
  }
  app.get('/readyz', async (_request, reply) => {
    // Coalesce concurrent probes instead of multiplying upstream connections.
    probe ??= ready().finally(() => { probe = undefined; });
    const available = await probe;
    return reply.code(available ? 200 : 503).send({ status: available ? 'ready' : 'unavailable' });
  });
  app.get('/healthz', {
    schema: {
      summary: 'Check API process health',
      description: 'Public liveness check. Does not check Supabase connectivity or database readiness.',
      security: [],
      response: {
        200: {
          description: 'API process is running.',
          type: 'object',
          required: ['status'],
          properties: { status: { type: 'string', enum: ['ok'] } },
          additionalProperties: false,
        },
      },
    },
  }, async () => ({ status: 'ok' }));
}
