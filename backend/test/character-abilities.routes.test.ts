import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const account = 'e3100000-0000-4000-8000-000000000001';
const system = 'e3200000-0000-4000-8000-000000000001';
const character = 'e3400000-0000-4000-8000-000000000001';
const path = `/api/v1/game-systems/${system}/characters/${character}/abilities`;
const state = { can_manage: true, abilities: [{ key: 'runner', active: true, manual: true }], available_action_keys: ['dash'] };
let result: unknown;
let calls: unknown[];

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  calls = [];
  result = { status: 'ok', data: state };
  vi.stubGlobal('fetch', withActiveAccount(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/auth/v1/user') return Response.json({
      id: account, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {},
    });
    if (url.pathname.endsWith('/rpc/character_sheet_abilities')) {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');
      calls.push(JSON.parse(String(init?.body)));
      return Response.json(result);
    }
    throw Error('Unexpected ' + url.pathname);
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('authenticates reads and scopes grants and revocations to the chosen character', async () => {
  const app = buildApp({ nodeEnv: 'test' });
  const headers = { authorization: 'Bearer test' };
  try {
    expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: path, headers })).json()).toEqual(state);
    for (const granted of [true, false]) {
      const response = await app.inject({ method: 'PATCH', url: path + '/runner', headers, payload: { granted } });
      expect(response.statusCode).toBe(200);
    }
    const target = { p_system: system, p_character: character };
    expect(calls).toEqual([target, { ...target, p_key: 'runner', p_granted: true }, { ...target, p_key: 'runner', p_granted: false }]);
  } finally { await app.close(); }
});

it('rejects client-supplied grant origins and maps the database authorization response', async () => {
  const app = buildApp({ nodeEnv: 'test' });
  const headers = { authorization: 'Bearer test' };
  try {
    const invalid = await app.inject({
      method: 'PATCH', url: path + '/runner', headers, payload: { granted: true, source: 'reward' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(calls).toHaveLength(0);
    for (const [status, code] of [['forbidden', 403], ['not_found', 404]] as const) {
      result = { status, details: 'internal grant record' };
      const response = await app.inject({ method: 'PATCH', url: path + '/runner', headers, payload: { granted: true } });
      expect(response.statusCode).toBe(code);
      expect(response.body).not.toContain('internal grant record');
    }
  } finally { await app.close(); }
});
