import { expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';

it('throttles repeated API requests and admits a new time window', async () => {
  let now = 1_000_000;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
  const app = buildApp({ nodeEnv: 'test' });
  app.get('/quota-check', async () => ({ ok: true }));
  try {
    for (let i = 0; i < 300; i++) expect((await app.inject('/quota-check')).statusCode).toBe(200);
    const denied = await app.inject('/quota-check');
    expect(denied.statusCode).toBe(429);
    expect(Number(denied.headers['retry-after'])).toBeGreaterThan(0);
    expect((await app.inject('/healthz')).statusCode).toBe(200);
    now += 60_001;
    expect((await app.inject('/quota-check')).statusCode).toBe(200);
  } finally { await app.close(); clock.mockRestore(); }
});

it('does not treat requests without a trusted adapter peer as one shared client', async () => {
  const app = buildApp({ nodeEnv: 'test' });
  app.get('/unknown-peer', async () => ({ ok: true }));
  try {
    for (let i = 0; i < 301; i++) {
      expect((await app.inject({ url: '/unknown-peer', remoteAddress: '0.0.0.0' })).statusCode).toBe(200);
    }
  } finally { await app.close(); }
});
