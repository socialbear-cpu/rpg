import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const system = '82000000-0000-4000-8000-000000000001';
const character = '83000000-0000-4000-8000-000000000001';
const room = '84000000-0000-4000-8000-000000000001';
const base = '/api/v1/game-systems/' + system + '/characters/' + character + '/locality-navigation';
const owner = '/api/v1/owner/game-systems/' + system + '/locality-navigation';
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

it('requires authentication and scopes map reads to the system and character', async () => {
  result = { status: 'ok', rooms: [], current_room_id: null };
  expect((await request('GET', base, undefined, false)).statusCode).toBe(401);
  expect((await request('GET', base)).json()).toEqual(result);
  expect((await request('GET', owner)).json()).toEqual(result);
  expect(calls).toEqual([
    { rpc: 'read_locality_navigation', body: { p_system: system, p_character: character } },
    { rpc: 'read_locality_navigation', body: { p_system: system, p_character: null } },
  ]);
});

it('validates and forwards owner navigation changes and sanitizes cycle errors', async () => {
  const input = { parent_id: null, minimum_level: 2, secret: true, entry_mode: 'connected',
    map_x: 10, map_y: 25, connections: [], expected_revision: 0 };
  const url = owner + '/' + room;
  expect((await request('PUT', url, { ...input, map_y: null })).statusCode).toBe(400);
  expect((await request('PUT', url, { ...input, id: character })).statusCode).toBe(400);
  result = { status: 'ok', id: room, revision: 1 };
  expect((await request('PUT', url, input)).json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'save_locality_navigation', body: { p_system: system, p_room: room, p_input: input } }]);
  result = { status: 'cycle', details: 'internal only' };
  const cycle = await request('PUT', url, input);
  expect(cycle.statusCode).toBe(409);
  expect(cycle.body).not.toContain('internal only');
  expect(cycle.json().code).not.toBe('conflict');
  result = { status: 'conflict', details: 'internal only' };
  const conflict = await request('PUT', url, input);
  expect(conflict.statusCode).toBe(409);
  expect(conflict.json()).toEqual({ code: 'conflict', error: expect.any(String) });
  result = { status: 'archived', details: 'internal only' };
  const archived = await request('PUT', url, input);
  expect(archived.statusCode).toBe(409);
  expect(archived.json()).toEqual({ code: 'archived', error: expect.stringContaining('arquivado') });
});

it('moves only the scoped character and maps route restrictions to a conflict', async () => {
  const url = base + '/moves';
  expect((await request('POST', url, { room_id: room, current_room_id: character })).statusCode).toBe(400);
  result = { status: 'route_required' };
  expect((await request('POST', url, { room_id: room })).statusCode).toBe(409);
  expect(calls).toEqual([{ rpc: 'move_character_locality', body: { p_system: system, p_character: character, p_room: room } }]);
  result = { status: 'ok', room_id: room };
  expect((await request('POST', url, { room_id: room })).json()).toEqual(result);
});

it('validates and scopes campaign content by character, locality and optional session', async () => {
  const url = base + '/rooms/' + room + '/content';
  const session = '84000000-0000-4000-8000-000000000002';
  expect((await request('GET', url + '?session=invalid')).statusCode).toBe(400);
  result = { status: 'ok', npcs: [], shops: [], encounters: [], missions: [], sessions: [{ id: session, name: 'Conselho' }] };
  expect((await request('GET', url + '?session=' + session)).json()).toEqual(result);
  expect(calls).toEqual([{ rpc: 'read_locality_campaign', body: {
    p_system: system, p_character: character, p_room: room, p_session: session,
  } }]);
  result = { status: 'not_found', detail: 'hidden locality' };
  const hidden = await request('GET', url);
  expect(hidden.statusCode).toBe(404);
  expect(hidden.body).not.toContain('hidden locality');
});
