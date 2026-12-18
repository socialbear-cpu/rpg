import { afterEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const account = 'e3100000-0000-4000-8000-000000000001';
const system = 'e3200000-0000-4000-8000-000000000001';
const character = 'e3400000-0000-4000-8000-000000000001';
const stack = 'e3500000-0000-4000-8000-000000000001';
const path = `/api/v1/game-systems/${system}/characters/${character}/inventory/consume`;

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('forwards only the authenticated scope and receipt and maps transaction outcomes', async () => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  let result: unknown = { status: 'ok', data: { quantity: 0, recovered: 4 } };
  const calls: unknown[] = [];
  vi.stubGlobal('fetch', withActiveAccount(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/auth/v1/user') return Response.json({
      id: account, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {},
    });
    if (url.pathname.endsWith('/rpc/consume_character_item')) {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');
      calls.push(JSON.parse(String(init?.body)));
      return Response.json(result);
    }
    throw Error('Unexpected ' + url.pathname);
  }));
  const app = buildApp({ nodeEnv: 'test' });
  const payload = { stack_id: stack, request_id: account };
  const headers = { authorization: 'Bearer test' };
  const consume = () => app.inject({ method: 'POST', url: path, headers, payload });
  try {
    expect((await app.inject({ method: 'POST', url: path, payload })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: path, headers, payload: { ...payload, amount: 100 } })).statusCode).toBe(400);
    expect(calls).toHaveLength(0);
    expect((await consume()).json()).toEqual({ quantity: 0, recovered: 4 });
    expect((await consume()).json()).toEqual({ quantity: 0, recovered: 4 });
    expect(calls).toEqual(Array.from({ length: 2 }, () => ({
      p_system: system, p_character: character, p_stack: stack, p_request: account,
    })));
    for (const [status, code] of Object.entries({ forbidden: 403, not_found: 404, conflict: 409, unavailable: 422, ineligible: 422, formula_error: 422 })) {
      result = { status };
      expect((await consume()).statusCode).toBe(code);
    }
  } finally { await app.close(); }
});
