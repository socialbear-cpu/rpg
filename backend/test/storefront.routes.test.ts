import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const system = '82000000-0000-4000-8000-000000000001';
const character = '83000000-0000-4000-8000-000000000001';
const offer = '84000000-0000-4000-8000-000000000001';
const currency = '84000000-0000-4000-8000-000000000002';
const store = '84000000-0000-4000-8000-000000000003';
const base = '/api/v1/game-systems/' + system + '/characters/' + character + '/storefronts';
const owner = '/api/v1/owner/game-systems/' + system + '/storefronts';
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
    return await app.inject({
      method, url, ...(payload === undefined ? {} : { payload }),
      headers: authenticated ? { authorization: 'Bearer test' } : {},
    });
  } finally {
    await app.close();
  }
}

it('forwards only the authenticated system, character and page to the storefront read', async () => {
  result = { status: 'ok', stores: [], offers: [], orders: [], items: [], locations: [], currencies: [], has_more: false };
  expect((await request('GET', base, undefined, false)).statusCode).toBe(401);
  expect((await request('GET', base + '?page=0')).statusCode).toBe(400);
  const reply = await request('GET', base + '?page=2');
  expect(reply.statusCode).toBe(200);
  expect(reply.json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'read_system_storefronts', body: { p_system: system, p_character: character, p_page: 2 } }]);
});

it('validates prices before RPC and preserves exact configuration', async () => {
  const input = { id: null, store_id: store, item_id: null, service_name: 'Repair', service_description: 'Speak to the smith.',
    currency_id: currency, price: '0.000001', stock: 2, active: true, expected_revision: 0,
    promotion_price: null, promotion_start: null, promotion_end: null };
  expect((await request('PUT', owner + '/offers', { ...input, price: 0.000001 })).statusCode).toBe(400);
  expect((await request('PUT', owner + '/offers', { ...input, game_system_id: system })).statusCode).toBe(400);
  result = { status: 'ok', id: offer, revision: 1 };
  expect((await request('PUT', owner + '/offers', input)).json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'configure_system_storefront', body: { p_system: system, p_action: 'offer', p_input: input } }]);
});

it('returns exact receipts and preserves the quote and replay identifier', async () => {
  const input = { offer_id: offer, request_id: store, quantity: 2, expected_revision: 1, expected_unit_price: '1.234', currency_id: currency };
  result = { status: 'purchased', purchase_id: offer, name: 'Repair', item_id: null, quantity: 2, amount: '2.468', currency_name: 'Gems', balance: '0.000001' };
  const reply = await request('POST', base + '/purchases', input);
  expect(reply.statusCode).toBe(200);
  expect(reply.json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'purchase_storefront_offer', body: {
    p_system: system, p_character: character, p_offer: offer, p_request: store, p_quantity: 2,
    p_revision: 1, p_currency: currency, p_price: '1.234',
  } }]);
  result = { status: 'forbidden', internal: 'private data' };
  const denied = await request('POST', base + '/purchases', input);
  expect(denied.statusCode).toBe(403);
  expect(denied.body).not.toContain('private data');
});
