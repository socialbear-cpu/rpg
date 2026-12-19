import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const system = '82000000-0000-4000-8000-000000000001';
const character = '83000000-0000-4000-8000-000000000001';
const from = '84000000-0000-4000-8000-000000000001';
const to = '84000000-0000-4000-8000-000000000002';
const base = '/api/v1/game-systems/' + system;
const wallet = base + '/characters/' + character + '/wallet';
const calls: { rpc: string; body: Record<string, unknown> }[] = [];
let result: unknown;

beforeEach(() => {
  calls.length = 0;
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  vi.stubGlobal('fetch', withActiveAccount(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === '/auth/v1/user') return Response.json({
      id: '81000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated',
      app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
    });
    if (path.startsWith('/rest/v1/rpc/')) {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');
      calls.push({ rpc: path.split('/').at(-1)!, body: JSON.parse(String(init?.body)) });
      return Response.json(result);
    }
    throw Error('Unexpected request to ' + path);
  }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function request(method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, authenticated = true) {
  const app = buildApp({ nodeEnv: 'test' });
  try {
    return await app.inject({ method, url, ...(payload === undefined ? {} : { payload }), headers: authenticated ? { authorization: 'Bearer test' } : {} });
  } finally {
    await app.close();
  }
}

it('scopes wallet history and preserves decimal strings over HTTP', async () => {
  result = { status: 'ok', currencies: [{ id: from, code: 'ruby', name: 'Ruby', symbol: 'R',
    precision: 6, active: true, revision: 1, image_url: null, balance: '99999999999999.000001' }],
    rates: [], entries: [], has_more: false };
  expect((await request('GET', wallet, undefined, false)).statusCode).toBe(401);
  expect((await request('GET', wallet + '?page=0')).statusCode).toBe(400);
  const reply = await request('GET', wallet + '?currency_id=' + from + '&page=2');
  expect(reply.statusCode).toBe(200);
  expect(reply.json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'read_system_currencies', body: {
    p_system: system, p_character: character, p_currency: from, p_page: 2,
  } }]);
});

it('requires a string amount and forwards a stable identifier with the rate revision', async () => {
  const input = { request_id: character, from_currency_id: from, to_currency_id: to, amount: '1.25', rate_revision: 2 };
  expect((await request('POST', wallet + '/exchanges', { ...input, amount: 1.25 })).statusCode).toBe(400);
  expect((await request('POST', wallet + '/exchanges', { ...input, balance: '99' })).statusCode).toBe(400);
  result = { status: 'exchanged', exchange_id: character, debited: '1.25', credited: '2.5', from_balance: '1', to_balance: '2.5' };
  const reply = await request('POST', wallet + '/exchanges', input);
  expect(reply.statusCode).toBe(200);
  expect(reply.json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'exchange_character_currency', body: { p_system: system, p_character: character, p_input: input } }]);
});

it('delegates configuration checks to the actor-scoped RPC', async () => {
  const input = { from_currency_id: from, to_currency_id: to, rate: '0.00000001', active: false, expected_revision: 1 };
  result = { status: 'forbidden', details: 'internal' };
  const reply = await request('PUT', '/api/v1/owner/game-systems/' + system + '/currency-rates', input);
  expect(reply.statusCode).toBe(403);
  expect(reply.body).not.toContain('internal');
  expect(calls).toEqual([{ rpc: 'configure_system_currency', body: { p_system: system, p_action: 'rate', p_input: input } }]);
});
