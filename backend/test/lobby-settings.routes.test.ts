import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/create-app.js';

describe('removed lobby customization API', () => {
  it.each(['GET', 'PUT'] as const)('returns 404 for the former %s endpoint', async (method) => {
    const app = buildApp({ nodeEnv: 'test' });
    try {
      const prefix = method === 'PUT' ? '/owner' : '';
      const result = await app.inject({ method, url: `/api/v1${prefix}/game-systems/33000000-0000-4000-8000-000000000001/lobby-settings` });
      expect(result.statusCode).toBe(404);
    } finally { await app.close(); }
  });
});
