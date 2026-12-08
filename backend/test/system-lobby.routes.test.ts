import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withActiveAccount } from './fixtures/supabase-fetch.js';
import { buildApp } from '../src/create-app.js';

const systemId = 'a1000000-0000-4000-8000-000000000001';
const characterId = 'a2000000-0000-4000-8000-000000000001';
const roomId = 'a3000000-0000-4000-8000-000000000001';
let result: Record<string, unknown>;
let calls: Record<string, unknown>[];

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  result = { status: 'ok', can_manage: false, rooms: [], messages: [] }; calls = [];
  vi.stubGlobal('fetch', withActiveAccount(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'a4000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
    if (['/rest/v1/rpc/system_lobby', '/rest/v1/rpc/manage_system_localities'].includes(url.pathname)) { calls.push(JSON.parse(String(init?.body))); return Response.json(result); }
    throw Error(`Unexpected ${url}`);
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

async function request(method: 'GET' | 'POST' | 'PUT', suffix = '', payload?: unknown, authenticated = true) {
  const app = buildApp({ nodeEnv: 'test' });
  try {
    return await app.inject({ method, url: `/api/v1/game-systems/${systemId}/characters/${characterId}/lobby${suffix}`, headers: { ...(authenticated ? { authorization: 'Bearer test' } : {}), 'content-type': 'application/json' }, ...(payload === undefined ? {} : { payload: JSON.stringify(payload) }) });
  } finally { await app.close(); }
}

describe('unified system lobby', () => {
  it('supports owner administration without a character and keeps DB authorization', async () => {
    const app = buildApp({ nodeEnv: 'test' });
    try {
      const url = `/api/v1/owner/game-systems/${systemId}/localities`;
      const headers = { authorization: 'Bearer test' };
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
      expect((await app.inject({ method: 'GET', url, headers })).statusCode).toBe(200);
      expect(calls[0]).toEqual({ p_action: 'list', p_system: systemId, p_room: null, p_payload: {} });
      result = { status: 'forbidden' };
      expect((await app.inject({ method: 'POST', url, headers, payload: { name: 'Bosque', kind: 'locality' } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'PUT', url: url + '/' + roomId, headers, payload: { kind: 'arena', featured: false } })).statusCode).toBe(403);
    } finally { await app.close(); }
  });
  it('lists rooms and the general chat within the selected character/system', async () => {
    const response = await request('GET');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ can_manage: false, rooms: [], messages: [] });
    expect(calls[0]).toEqual({ p_action: 'lobby', p_system: systemId, p_character: characterId, p_room: null, p_payload: {} });
  });
  it('requires authentication before database access', async () => {
    expect((await request('GET', '', undefined, false)).statusCode).toBe(401);
    expect(calls).toEqual([]);
  });
  it.each([['forbidden', 403], ['invalid_character', 404], ['not_found', 404]] as const)('rejects %s access', async (status, code) => {
    result = { status }; expect((await request('GET')).statusCode).toBe(code);
  });
  it('rejects fabricated kinds and empty names before calling the database', async () => {
    for (const payload of [{ name: 'Sala', kind: 'mission' }, { name: ' ', kind: 'locality' }, { name: 'Mesa', kind: 'table', max_players: 0 }]) {
      expect((await request('POST', '/rooms', payload)).statusCode).toBe(400);
    }
    expect(calls).toEqual([]);
  });
  it('uses database authorization for owner-only creation and classification', async () => {
    result = { status: 'forbidden' };
    expect((await request('POST', '/rooms', { name: 'Arena', kind: 'arena' })).statusCode).toBe(403);
    expect((await request('PUT', `/rooms/${roomId}`, { kind: 'table', featured: false })).statusCode).toBe(403);
  });
  it('keeps new room access private unless explicitly opened by the owner', async () => {
    result = { status: 'forbidden' };
    await request('POST', '/rooms', { name: 'Mesa privada', kind: 'table' });
    expect(calls[0]?.p_payload).toMatchObject({ open_to_members: false });
  });
  it('sends a trimmed general message using the selected character', async () => {
    result = { status: 'ok', message: { id: roomId, character_id: characterId, character_name: 'Ayla', content: 'Olá', created_at: '2026-12-05T00:00:00Z' } };
    expect((await request('POST', '/messages', { content: ' Olá ' })).statusCode).toBe(201);
    expect(calls[0]?.p_payload).toEqual({ content: 'Olá' });
  });
  it('rejects malformed database responses instead of exposing unchecked data', async () => {
    result = { status: 'ok', rooms: 'invalid' };
    expect((await request('GET')).statusCode).toBe(500);
  });
});
