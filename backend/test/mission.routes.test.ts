import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const system = '82000000-0000-4000-8000-000000000001';
const character = '83000000-0000-4000-8000-000000000001';
const mission = '84000000-0000-4000-8000-000000000001';
const run = '84000000-0000-4000-8000-000000000002';
const base = '/api/v1/game-systems/' + system + '/characters/' + character + '/missions';
const owner = '/api/v1/owner/game-systems/' + system + '/missions';
const calls: { rpc: string; body: Record<string, unknown> }[] = [];
let result: unknown;
let app: ReturnType<typeof buildApp>;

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
  app = buildApp({ nodeEnv: 'test' });
});

afterEach(async () => {
  try {
    await app.close();
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

function request(method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, authenticated = true) {
  return app.inject({
    method, url, ...(payload === undefined ? {} : { payload }),
    headers: authenticated ? { authorization: 'Bearer test' } : {},
  });
}

it('passes the scoped actor and character through the authorized mission read', async () => {
  result = { status: 'ok', missions: [], runs: [], options: {} };
  expect((await request('GET', base, undefined, false)).statusCode).toBe(401);
  expect((await request('GET', base)).json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'read_system_missions', body: { p_system: system, p_character: character } }]);
});

it('validates the objective, order and permissions input before saving', async () => {
  const input = {
    id: null, expected_revision: 0, title: 'The gate', description: '', kind: 'main', participation: 'individual',
    visibility: 'members', active: true, deadline: null, image_url: null, location_id: null, npc_id: null, minimum_level: null, dependencies: [],
    objectives: [{ title: 'Open it', source: 'rule_event', key: 'gate_opened', targeted: false, required: 1 }],
  };
  expect((await request('PUT', owner, { ...input, objectives: [] })).statusCode).toBe(400);
  expect((await request('PUT', owner, { ...input, owner_id: character })).statusCode).toBe(400);
  result = { status: 'ok', id: mission, revision: 1 };
  expect((await request('PUT', owner, input)).json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'save_system_mission', body: { p_system: system, p_input: input } }]);
  expect((await request('PUT', owner, { ...input, session_id: 'invalid' })).statusCode).toBe(400);
  const scoped = { ...input, require_locality: true, location_id: character, session_id: run };
  expect((await request('PUT', owner, scoped)).json()).toEqual(result);
  expect(calls[1]).toEqual({ rpc: 'save_system_mission', body: { p_system: system, p_input: scoped } });
});

it('rejects player-selected states and forwards the exact owner revision', async () => {
  expect((await request('POST', base + '/' + mission + '/accept', { action: 'complete' })).statusCode).toBe(400);
  result = { status: 'ok', run_id: run, state: 'accepted', revision: 1 };
  expect((await request('POST', base + '/' + mission + '/accept', {})).json()).toEqual(result);
  expect(calls[0]).toEqual({ rpc: 'transition_system_mission', body: {
    p_system: system, p_mission: mission, p_character: character, p_action: 'accept',
  }});
  result = { status: 'conflict', hidden: 'internal details' };
  const response = await request('POST', owner + '/' + mission + '/transitions', { action: 'complete', run_id: run, expected_revision: 2 });
  expect(response.statusCode).toBe(409);
  expect(response.body).not.toContain('internal details');
  expect(calls[1]).toEqual({ rpc: 'transition_system_mission', body: {
    p_system: system, p_mission: mission, p_run: run, p_revision: 2, p_action: 'complete',
  }});
});

it('validates and forwards frozen reward settings without allowing clients to submit a receipt', async () => {
  const input = { completion_mode: 'automatic', expected_revision: 2,
    plan: { item_id: null, quantity: 0, currency_amount: 12.25, xp_source_id: null, ability_key: 'ranger' } };
  const route = owner + '/' + mission + '/rewards';
  expect((await request('PUT', route, { ...input, plan: { ...input.plan, quantity: 2 } })).statusCode).toBe(400);
  expect((await request('PUT', route, { ...input, reward_snapshot: {} })).statusCode).toBe(400);
  result = { status: 'ok', id: mission, revision: 3 };
  expect((await request('PUT', route, input)).json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'configure_mission_rewards', body: { p_system: system, p_mission: mission, p_input: input } }]);
  result = { status: 'reward_blocked', details: 'internal only' };
  const blocked = await request('PUT', route, input);
  expect(blocked.statusCode).toBe(409);
  expect(blocked.body).not.toContain('internal only');
});
