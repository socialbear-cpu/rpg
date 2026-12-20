import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';

const system = 'ed200000-0000-4000-8000-000000000001';
const room = 'ed400000-0000-4000-8000-000000000001';
const encounterId = 'ed500000-0000-4000-8000-000000000001';
const character = 'ed300000-0000-4000-8000-000000000003';
const prefix = `/api/v1/game-systems/${system}/rooms/${room}/encounter`;
const timestamp = '2026-12-18T10:00:00.123456+00:00';
const active = {
  id: encounterId, title: 'Encontro', status: 'active', revision: 1,
  started_at: timestamp, ended_at: null, participants: [], history: [],
};
const emptyState = { can_manage: false, room_open: true, candidates: [], encounter: null };
const activeState = { ...emptyState, can_manage: true, encounter: active };
let result: unknown;
let calls: unknown[];
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  calls = [];
  result = { status: 'ok', data: activeState };
  vi.stubGlobal('fetch', withActiveAccount(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/auth/v1/user') {
      return Response.json({
        id: 'ed100000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated',
        app_metadata: {}, user_metadata: {}, created_at: timestamp,
      });
    }
    if (url.pathname !== '/rest/v1/rpc/manage_room_encounter') throw Error('Unexpected ' + url.pathname);
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');
    calls.push(JSON.parse(String(init?.body)));
    return Response.json(result);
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

function request(method: 'GET' | 'POST', body?: unknown, url = prefix, authorized = true) {
  return app.inject({
    method, url,
    headers: {
      ...(authorized ? { authorization: 'Bearer test' } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  });
}

it('authenticates and scopes reads to the requested system and room', async () => {
  expect((await request('GET', undefined, prefix, false)).statusCode).toBe(401);
  expect((await request('GET', undefined, prefix.replace(room, 'invalid'))).statusCode).toBe(400);
  expect(calls).toHaveLength(0);
  result = { status: 'ok', data: emptyState };
  expect((await request('GET')).json()).toEqual(emptyState);
  expect(calls).toEqual([{ p_system: system, p_room: room, p_action: 'read', p_payload: {} }]);
});

it('starts and forwards revision-bound commands with scoped targets', async () => {
  const started = await request('POST', { action: 'start', title: '  Encontro  ' });
  expect(started.statusCode).toBe(201);
  expect(started.json()).toEqual(activeState);
  const ref = { encounter_id: encounterId, expected_revision: 1 };
  for (const action of ['pause', 'resume', 'end']) {
    expect((await request('POST', { action, ...ref })).statusCode).toBe(200);
  }
  for (const action of ['add_participant', 'remove_participant']) {
    expect((await request('POST', { action, ...ref, character_id: character })).statusCode).toBe(200);
  }
  expect(calls).toEqual([
    { p_system: system, p_room: room, p_action: 'start', p_payload: { title: 'Encontro' } },
    ...['pause', 'resume', 'end'].map(action => ({ p_system: system, p_room: room, p_action: action, p_payload: ref })),
    ...['add_participant', 'remove_participant'].map(action => ({
      p_system: system, p_room: room, p_action: action, p_payload: { ...ref, character_id: character },
    })),
  ]);
});

it('rejects client-supplied authority and invalid commands before calling the database', async () => {
  for (const body of [
    { action: 'start', title: 'A', owner_user_id: character },
    { action: 'start', title: '  ' },
    { action: 'read' },
    { action: 'pause', encounter_id: encounterId, expected_revision: 1.2 },
    { action: 'end', encounter_id: encounterId, expected_revision: 2147483648 },
    { action: 'add_participant', encounter_id: encounterId, expected_revision: 1 },
    { action: 'advance_combat', encounter_id: encounterId, expected_revision: 1 },
    { action: 'set_initiative', encounter_id: encounterId, expected_revision: 1, character_id: character, score: 10000 },
  ]) expect((await request('POST', body)).statusCode).toBe(400);
  expect(calls).toHaveLength(0);
});

it('forwards the stable request for a combat advance and returns round and turn', async () => {
  const requestId = 'ed500000-0000-4000-8000-000000000002';
  const command = { action: 'advance_combat', encounter_id: encounterId, expected_revision: 3, request_id: requestId };
  const combat = { mode: 'turns', initiative: 'variable', round: 2, turn: 1, active_character_id: character };
  result = { status: 'ok', data: { ...activeState, encounter: { ...active, combat, revision: 4 } } };
  expect((await request('POST', command)).json().encounter.combat).toEqual(combat);
  expect((await request('POST', command)).statusCode).toBe(200);
  expect(calls).toEqual(Array.from({ length: 2 }, () => ({
    p_system: system, p_room: room, p_action: command.action,
    p_payload: { encounter_id: encounterId, expected_revision: 3, request_id: requestId },
  })));
});

it('binds a batch to the encounter revision and rejects oversized batches and foreign metadata', async () => {
  const spawn = { action: 'spawn_entities', encounter_id: encounterId, expected_revision: 1, template_id: character, count: 2 };
  for (const body of [{ ...spawn, count: 11 }, { ...spawn, visibility: 'members' }]) {
    expect((await request('POST', body)).statusCode).toBe(400);
  }
  expect(calls).toHaveLength(0);
  expect((await request('POST', spawn)).statusCode).toBe(200);
  expect(calls).toEqual([{
    p_system: system, p_room: room, p_action: 'spawn_entities',
    p_payload: { encounter_id: encounterId, expected_revision: 1, template_id: character, count: 2 },
  }]);
});

it('fails closed if a non-manager receives a private entity projection', async () => {
  const entity = {
    id: character, name: 'Guardiã', kind: 'creature', description: '', image_url: null,
    template_id: character, template_revision: 1, sheet_publication_id: character, private_notes: 'privileged',
    visibility: 'master', profile: {}, state: { resources: {}, attributes: {} }, initiative: null, archived: false,
  };
  result = { status: 'ok', data: { ...emptyState, encounter: { ...active, entities: [entity] } } };
  const response = await request('GET');
  expect(response.statusCode).toBe(500);
  expect(response.body).not.toContain('privileged');
});

it.each([
  ['forbidden', 403], ['not_found', 404], ['invalid_input', 400], ['conflict', 409], ['participant_unavailable', 422], ['entity_unavailable', 422],
] as const)('returns a sanitized %s', async (status, code) => {
  result = { status, data: { internal_details: 'secret' } };
  const response = await request('POST', { action: 'pause', encounter_id: encounterId, expected_revision: 1 });
  expect(response.statusCode).toBe(code);
  expect(response.body).not.toContain('secret');
});

it('fails closed on a malformed database response', async () => {
  result = { status: 'ok', data: { can_manage: true, encounter: { id: 'secret' } } };
  const response = await request('GET');
  expect(response.statusCode).toBe(500);
  expect(response.body).not.toContain('secret');
});
