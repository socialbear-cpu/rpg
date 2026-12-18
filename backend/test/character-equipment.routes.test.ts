import { afterEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const account = 'e3100000-0000-4000-8000-000000000001';
const system = 'e3200000-0000-4000-8000-000000000001';
const character = 'e3400000-0000-4000-8000-000000000001';
const path = `/api/v1/game-systems/${system}/characters/${character}/equipment`;

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('reads scoped eligibility and forwards only authenticated equipment requests', async () => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  const state = { slots: [{ key: 'left', label: 'Mão esquerda' }, { key: 'right', label: 'Mão direita' }],
    candidates: [{ stack_id: 'e3500000-0000-4000-8000-000000000001', item_name: 'Espadão',
      slot_keys: ['left','right'], eligibility: 'prerequisite_unmet' }] };
  let result: unknown = { status: 'ok', data: state };
  const calls: unknown[] = [];
  vi.stubGlobal('fetch', withActiveAccount(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/auth/v1/user') return Response.json({
      id: account, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {},
    });
    if (url.pathname.endsWith('/rpc/get_character_equipment') || url.pathname.endsWith('/rpc/change_character_equipment')) {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');
      calls.push(JSON.parse(String(init?.body)));
      return Response.json(result);
    }
    throw Error('Unexpected ' + url.pathname);
  }));
  const app = buildApp({ nodeEnv: 'test' });
  const headers = { authorization: 'Bearer test' };
  try {
    expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
    expect((await app.inject({ method: 'PATCH', url: path, headers })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: path, headers })).json()).toEqual(state);
    expect(calls).toEqual([{ p_system: system, p_character: character }]);
    result = { status: 'not_found', details: 'foreign character' };
    const denied = await app.inject({ method: 'GET', url: path, headers });
    expect(denied.statusCode).toBe(404);
    expect(denied.body).not.toContain('foreign character');
    const input = { stack_id: state.candidates[0]!.stack_id, request_id: account, equipped: true };
    expect((await app.inject({ method: 'POST', url: path, headers, payload: { ...input, modifiers: [] } })).statusCode).toBe(400);
    result = { status: 'ok', data: { equipped: true } };
    expect((await app.inject({ method: 'POST', url: path, headers, payload: input })).json()).toEqual({ equipped: true });
    expect(calls.at(-1)).toEqual({ p_system: system, p_character: character, p_stack: input.stack_id, p_request: account, p_equipped: true });
    result = { status: 'slot_occupied' };
    expect((await app.inject({ method: 'POST', url: path, headers, payload: input })).statusCode).toBe(409);
  } finally { await app.close(); }
});
