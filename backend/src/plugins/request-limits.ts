import type { FastifyInstance } from 'fastify';

export function registerRequestLimits(app: FastifyInstance) {
  const buckets = new Map<string, { count: number; resetsAt: number }>();
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.split('?')[0] === '/healthz') return;
    // The in-process Next adapter uses this sentinel when it has no trusted
    // client address. A shared synthetic address must not throttle every user.
    if (request.ip === '0.0.0.0') return;
    const now = Date.now();
    let bucket = buckets.get(request.ip);
    if (!bucket || bucket.resetsAt <= now) {
      if (buckets.size >= 10_000) {
        for (const [key, entry] of buckets) if (entry.resetsAt <= now) buckets.delete(key);
        if (buckets.size >= 10_000) return reply.code(503).send({ error: 'Request capacity reached' });
      }
      bucket = { count: 0, resetsAt: now + 60_000 };
      buckets.set(request.ip, bucket);
    }
    if (++bucket.count > 300) {
      return reply.header('Retry-After', Math.ceil((bucket.resetsAt - now) / 1000))
        .code(429).send({ error: 'Too many requests' });
    }
  });
}
