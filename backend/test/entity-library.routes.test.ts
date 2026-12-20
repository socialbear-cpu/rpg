import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const system = 'ec200000-0000-4000-8000-000000000001';
const entity = 'ec300000-0000-4000-8000-000000000001';
const publication = 'ec400000-0000-4000-8000-000000000001';
const endpoint = `/api/v1/game-systems/${system}/entity-library`;
const summary = { id: entity, kind: 'npc', name: 'Guia', description: 'Apresentação', image_url: null, locality_id: null };
const input = {
  kind: 'npc', name: 'Guia', description: 'Apresentação', image_url: null, locality_id: null,
  private_notes: 'Agenda privada', visibility: 'members', profile: { rewards: { xp: 20 } }, archived: false,
};
const ownerEntry = { ...input, id: entity, revision: 1, sheet_publication_id: publication };
let reply: unknown;
let calls: unknown[];
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  reply = { status: 'ok', data: { can_manage: false, entries: [summary] } };
  calls = [];
  vi.stubGlobal('fetch', withActiveAccount(async (request, init) => {
    const url = new URL(String(request));
    if (url.pathname === '/auth/v1/user') return Response.json({
      id: 'ec100000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated',
      app_metadata: {}, user_metadata: {}, created_at: '2026-12-18T10:00:00Z',
    });
    if (url.pathname !== '/rest/v1/rpc/manage_entity_library') throw Error('Unexpected ' + url.pathname);
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');
    calls.push(JSON.parse(String(init?.body)));
    return Response.json(reply);
  }));
  app = buildApp({ nodeEnv: 'test' });
});
afterEach(async () => {
  try {
    await app.close();
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

function send(method: 'GET' | 'POST' | 'PUT', url = endpoint, body?: unknown, authenticated = true) {
  return app.inject({
    method, url,
    headers: { ...(authenticated ? { authorization: 'Bearer test' } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  });
}

it('authenticates a system-scoped list and accepts only the public projection for a member', async () => {
  expect((await send('GET', endpoint, undefined, false)).statusCode).toBe(401);
  expect((await send('GET', endpoint + '?systemId=foreign')).statusCode).toBe(400);
  expect((await send('GET')).json()).toEqual({ can_manage: false, entries: [summary] });
  expect(calls).toEqual([{ p_system: system, p_action: 'list', p_entity: null, p_payload: {} }]);
  reply = { status: 'ok', data: { can_manage: false, entries: [ownerEntry] } };
  const response = await send('GET');
  expect(response.statusCode).toBe(500);
  expect(response.body).not.toContain(input.private_notes);
});

it('returns the administrator projection and forwards only the scoped create and update payloads', async () => {
  reply = { status: 'ok', data: { can_manage: true, entries: [ownerEntry], localities: [] } };
  expect((await send('GET')).json().entries[0]).toEqual(ownerEntry);
  reply = { status: 'ok', data: ownerEntry };
  expect((await send('POST', endpoint, input)).statusCode).toBe(201);
  expect((await send('PUT', endpoint + '/' + entity, { ...input, expected_revision: 1 })).statusCode).toBe(200);
  expect(calls.slice(1)).toEqual([
    { p_system: system, p_action: 'create', p_entity: null, p_payload: input },
    { p_system: system, p_action: 'update', p_entity: entity, p_payload: { ...input, expected_revision: 1 } },
  ]);
});

it('rejects supplied identity, untyped rules and invalid revisions before calling SQL', async () => {
  for (const body of [
    { ...input, game_system_id: system },
    { ...input, profile: { inventory: [{ item_id: entity, quantity: 0 }] } },
    { ...input, profile: { effects: ['Invalid-key'] } },
    { ...input, image_url: 'http://example.invalid/asset' },
  ]) expect((await send('POST', endpoint, body)).statusCode).toBe(400);
  expect((await send('PUT', endpoint + '/' + entity, input)).statusCode).toBe(400);
  expect(calls).toHaveLength(0);
});

it.each([['forbidden', 403], ['not_found', 404], ['conflict', 409], ['invalid_reference', 422]] as const)(
  'maps an SQL %s without disclosing internal details', async (status, code) => {
    reply = { status, error: 'privileged material' };
    const response = await send('PUT', endpoint + '/' + entity, { ...input, expected_revision: 1 });
    expect(response.statusCode).toBe(code);
    expect(response.body).not.toContain('privileged material');
  },
);
