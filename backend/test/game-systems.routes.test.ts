import { withActiveAccount } from './fixtures/supabase-fetch.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';

const userId = '27000000-0000-4000-8000-000000000001';
const systemId = '37000000-0000-4000-8000-000000000001';
const characterId = '57000000-0000-4000-8000-000000000001';
const targetTableId = '57000000-0000-4000-8000-000000000003';
const authorization = 'Bearer accepted-token';
const system = {
  id: systemId,
  slug: 'forest-system-a1b2c3d4',
  name: 'Forest System',
  description: null,
  is_active: true,
  is_public: true,
  cover_image_path: null,
  cover_focus_x: 50,
  cover_focus_y: 50,
  tags: [],
};
const archivedSystem = { ...system, name: 'Archived Forest System', is_active: false };
const definition = {
  version: 1 as const,
  steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
    { key: 'origin', label: 'Origem', type: 'short_text' as const, required: true, position: 0, width: 'full' as const, show_on_card: true },
  ] }],
};
const visualDefinition = {
  ...definition,
  steps: [{
    ...definition.steps[0]!,
    elements: [{ key: 'portrait', type: 'image' as const, image_url: 'https://cdn.example/portrait.jpg', description: 'Retrato do personagem', x: 60, y: 5, width: 30, height: 40, rotation: 0 }],
  }],
};
const interactiveDefinition = {
  version: 1 as const,
  steps: [
    { key: 'origin', label: 'Origem', position: 0, components: [
      { key: 'origin', label: 'Origem', type: 'short_text' as const, required: true, position: 0, width: 'full' as const, show_on_card: false },
    ] },
    { key: 'choices', label: 'Escolhas', position: 1, components: [
      {
        key: 'interests', label: 'Interesses', type: 'single_select' as const, required: true, position: 0,
        width: 'full' as const, show_on_card: true, presentation: 'canvas' as const, selection_mode: 'multiple' as const,
        options: [
          { label: 'Mapas', value: 'maps', image_url: 'https://cdn.example/maps.jpg', description: 'Explorar o mundo', x: 5, y: 5, width: 40, height: 45, rotation: -5 },
          { label: 'Guildas', value: 'guilds', x: 55, y: 5, width: 40, height: 45, rotation: 0 },
        ],
      },
    ] },
  ],
};
const character = {
  id: characterId,
  game_system_id: systemId,
  character_name: 'Liora',
  attributes: { origin: 'Floresta' },
  sheet_revision: 1,
  status: 'active',
};

let requests: { url: URL; method: string; headers: Headers; body: unknown }[];
let databaseFails: boolean;
let missingSystem: boolean;
let updateResult: 'ok' | 'forbidden' | 'not_found' | 'invalid';
let accessStatus: 'ok' | 'unauthorized' | 'not_found' | 'password_required' | 'invalid_password' | 'rate_limited';
let membershipsResult: { is_platform_admin: boolean; memberships: { game_system_id: string; game_system_name: string; role: 'owner' | 'mod' | 'user' }[] };
let lifecycleResult: { status: string; is_active?: boolean };
let resourceResultStatus: string;
let effectResultStatus: string;
let attributeResultStatus: string;
let restResultStatus: string;
let ruleEventResultStatus: string;
let creationDefinition: unknown;
let creationResult: unknown;
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  requests = [];
  databaseFails = false;
  missingSystem = false;
  updateResult = 'ok';
  accessStatus = 'ok';
  membershipsResult = { is_platform_admin: false, memberships: [] };
  lifecycleResult = { status: 'archived', is_active: false };
  resourceResultStatus = 'ok';
  effectResultStatus = 'ok';
  attributeResultStatus = 'ok';
  restResultStatus = 'ok';
  ruleEventResultStatus = 'ok';
  creationDefinition = definition;
  creationResult = { character };
  vi.stubGlobal('fetch', withActiveAccount(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : null;
    requests.push({ url, method, headers, body });

    if (url.pathname === '/auth/v1/user') {
      return Response.json({
        id: userId, aud: 'authenticated', role: 'authenticated', email: 'player@example.test',
        app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
      });
    }
    if (databaseFails) return Response.json({ message: 'private database detail', code: 'XX000' }, { status: 500 });

    if (url.pathname === '/rest/v1/rpc/create_game_system_with_metadata' || url.pathname === '/rest/v1/rpc/create_system_with_access') {
      return Response.json({ status: 'created', system, definition: (body as { p_fields?: unknown } | null)?.p_fields ?? definition });
    }
    if (url.pathname === '/rest/v1/rpc/join_game_system_with_password') {
      return Response.json({ status: missingSystem ? 'not_found' : accessStatus });
    }
    if (url.pathname === '/rest/v1/rpc/character_resource_state' || url.pathname === '/rest/v1/rpc/character_resource_action') {
      if (resourceResultStatus !== 'ok') return Response.json({ status: resourceResultStatus });
      return Response.json({ status: 'ok', data: { resources: [{
        key: 'energy', label: 'Energia', initial: 5, minimum: 0, maximum: 10, edit_mode: 'player',
        current: 5, revision: 1, can_edit: true,
      }] } });
    }
    if (url.pathname === '/rest/v1/rpc/character_effect_state') {
      if (effectResultStatus !== 'ok') return Response.json({ status: effectResultStatus });
      return Response.json({ status: 'ok', data: { effects: [
        { key: 'fatigue', label: 'Fadiga', active: false, revision: 0, expires_at: null },
      ], can_edit: true, refresh_after_ms: null, expiry_blocked: false } });
    }
    if (url.pathname === '/rest/v1/rpc/refresh_my_character_effects') return Response.json(null);
    if (url.pathname === '/rest/v1/rpc/set_character_base_attribute') {
      if (attributeResultStatus !== 'ok') return Response.json({ status: attributeResultStatus });
      return Response.json({ status: 'ok', data: { sheet_revision: 2 } });
    }
    if (url.pathname === '/rest/v1/rpc/rest_character') {
      if (restResultStatus !== 'ok') return Response.json({ status: restResultStatus });
      return Response.json({ status: 'ok', data: { applied: true, resources_recovered: 2, actions_restored: 1 } });
    }
    if (url.pathname === '/rest/v1/rpc/emit_character_rule_event') {
      if (ruleEventResultStatus === 'PT429') return Response.json({ code: 'PT429', message: 'Limit' }, { status: 429 });
      if (ruleEventResultStatus !== 'ok') return Response.json({ status: ruleEventResultStatus });
      return Response.json({ status: 'ok', data: { event_key: 'start_scene', activated: true, expired: 0 } });
    }
    if (url.pathname === '/rest/v1/rpc/list_character_sheet_actions') {
      const { p_before } = body as { p_before: string | null };
      return Response.json({ status: 'ok', data: {
        executions: p_before ? [{ request_id: p_before, executed_at: '2026-12-15T09:00:00+00:00', action_key: 'dash', cost: 3 }] : [],
        next_cursor: null,
      } });
    }
    if (url.pathname === '/rest/v1/rpc/get_character_sheet_action_uses') {
      return Response.json({ status: 'ok', data: { actions: [
        { key: 'dash', remaining: 1 },
        { key: 'timed', remaining: 0, recharges_at: '2026-12-18T10:00:00+00:00', recharge_remaining_seconds: 45 },
      ] } });
    }
    if (url.pathname === '/rest/v1/rpc/execute_character_sheet_action') {
      const { p_key: key, p_target, p_table } = body as { p_key: string; p_target?: string; p_table?: string };
      if (key === 'targeted') {
        if (p_table !== targetTableId || !p_target || p_target === characterId) return Response.json({ status: 'target_unavailable' });
        return Response.json({ status: 'ok', data: {
          action_key: key, cost: 3, target: { character_id: p_target, character_name: 'Aliada' },
        } });
      }
      if (key === 'blocked') return Response.json({ status: 'insufficient' });
      if (key === 'exhausted') return Response.json({ status: 'uses_exhausted' });
      if (key === 'timed') return Response.json({ status: 'recharging' });
      if (key === 'ineligible') return Response.json({ status: 'prerequisite_unmet' });
      if (key === 'blank') return Response.json({ status: 'attribute_unavailable' });
      if (['roll', 'invalid_roll', 'invalid_critical', 'invalid_outcome', 'invalid_effect'].includes(key)) return Response.json({ status: 'ok', data: {
        action_key: key, cost: 0, roll: {
          faces: 6, quantity: 3, modifier: -3, attribute_key: 'strength', attribute_modifier: 5, rolls: [5, 2, 5],
          reroll: { direction: 'at_or_below', threshold: 2 }, replacements: key === 'invalid_roll' ? [null, null, 1] : [null, 1, null],
          keep: { mode: 'highest', count: 2 }, kept: key === 'invalid_roll' ? [5, 2] : [5, 5],
          critical: { success_at_or_above: 5, failure_at_or_below: 1 }, critical_result: key === 'invalid_critical' ? 'both' : 'success',
          total: key === 'invalid_roll' ? 9 : 12,
          difficulty: 12, outcome: key === 'invalid_outcome' || key === 'invalid_roll' ? 'failure' : 'success',
          outcome_effects: { success: 'focus', failure: 'fatigue' },
          applied_effect_key: key === 'invalid_effect' || key === 'invalid_roll' || key === 'invalid_outcome' ? 'fatigue' : 'focus',
        },
      } });
      return Response.json({ status: 'ok', data: { action_key: key, cost: 3 } });
    }
    if (url.pathname === '/rest/v1/rpc/get_my_system_memberships') {
      return Response.json(membershipsResult);
    }
    if (url.pathname === '/rest/v1/rpc/manage_game_system_lifecycle') {
      return Response.json(lifecycleResult);
    }
    if (url.pathname === '/rest/v1/rpc/update_game_system_profile') {
      if (updateResult === 'forbidden') return Response.json({ status: 'not_owner', system: null });
      if (updateResult === 'not_found') return Response.json({ status: 'not_found', system: null });
      if (updateResult === 'invalid') return Response.json({ status: 'invalid_details', system: null });
      const payload = body as { p_name: string; p_description: string | null; p_is_public: boolean; p_play_mode: ('text' | 'voice')[]; p_tags: string[]; p_cover_image_path: string | null; p_cover_focus_x: number; p_cover_focus_y: number };
      return Response.json({ status: 'updated', system: {
        ...system,
        name: payload.p_name,
        description: payload.p_description,
        is_public: payload.p_is_public,
        play_mode: payload.p_play_mode,
        tags: payload.p_tags,
        cover_image_path: payload.p_cover_image_path,
        cover_focus_x: payload.p_cover_focus_x,
        cover_focus_y: payload.p_cover_focus_y,
      } });
    }
    if (url.pathname === '/rest/v1/rpc/update_game_system_character_sheet') {
      if (updateResult === 'forbidden') return Response.json({ message: 'Only system owner', code: '42501' }, { status: 403 });
      if (updateResult === 'not_found') return Response.json({ message: 'Not found', code: 'P0002' }, { status: 404 });
      if (updateResult === 'invalid') return Response.json({ message: 'Invalid definition', code: '22023' }, { status: 400 });
      return Response.json({ game_system_id: systemId, definition: body && typeof body === 'object' ? (body as { p_definition: unknown }).p_definition : definition });
    }
    if (url.pathname === '/rest/v1/game_systems' && method === 'GET') {
      if (missingSystem) return Response.json([]);
      return Response.json(url.searchParams.get('is_active') === 'eq.false' ? [archivedSystem] : [system]);
    }
    if (url.pathname === '/rest/v1/game_system_tag_catalog') {
      return Response.json(url.searchParams.has('is_active') ? [] : [{ slug: 'fantasia', label: 'Fantasia' }]);
    }
    if (url.pathname === '/rest/v1/rpc/get_current_character_sheet') {
      return Response.json(missingSystem ? null : { game_system_id: systemId, definition: creationDefinition });
    }
    if (url.pathname === '/rest/v1/rpc/list_my_sheet_characters') return Response.json({ characters: [character] });
    if (url.pathname === '/rest/v1/rpc/create_sheet_character') return Response.json(creationResult);
    if (url.pathname === '/rest/v1/rpc/character_creation_requests') {
      return Response.json(method === 'POST' && (body as { p_request?: string }).p_request
        ? { status: 'forbidden' } : { status: 'ok', data: { can_review: false, requests: [] } });
    }
    if (url.pathname === '/rest/v1/rpc/get_character_sheet_record') {
      if (effectResultStatus === 'forbidden') return Response.json({ code: '42501' }, { status: 403 });
      return Response.json({ game_system_id: systemId, definition, character, can_manage: false });
    }
    if (url.pathname === '/rest/v1/rpc/set_character_sheet_field') {
      if (attributeResultStatus !== 'ok') return Response.json({ status: attributeResultStatus });
      return Response.json({ status: 'ok', data: { sheet_revision: 2 } });
    }
    if (url.pathname === '/rest/v1/characters' && method === 'GET') return Response.json([character]);
    if (url.pathname === '/rest/v1/characters' && method === 'POST') return Response.json(character);
    throw new Error(`Unexpected request: ${method} ${url}`);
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

function request(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: unknown, authorized = true) {
  return app.inject({
    method,
    url,
    headers: { ...(authorized ? { authorization } : {}), ...(payload === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(payload === undefined ? {} : { payload: JSON.stringify(payload) }),
  });
}

describe('character resource routes', () => {
  const path = `/api/v1/game-systems/${systemId}/characters/${characterId}/resources`;

  it('reads current resources with the authenticated database client', async () => {
    const response = await request('GET', path);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ resources: [{ key: 'energy', current: 5, revision: 1 }] });
    const rpc = requests.find(({ url }) => url.pathname.endsWith('/character_resource_state'));
    expect(rpc?.body).toEqual({ p_system: systemId, p_character: characterId });
    expect(rpc?.headers.get('authorization')).toBe(authorization);
  });

  it.each([['conflict', 409], ['forbidden', 403], ['invalid_input', 400], ['not_found', 404]])(
    'maps %s returned from the authoritative update', async (status, code) => {
      resourceResultStatus = status;
      const response = await request('PATCH', path + '/energy', { value: 7, expected_revision: 2 });
      expect(response.statusCode).toBe(code);
      expect(requests.find(({ url }) => url.pathname.endsWith('/character_resource_state'))?.body).toEqual({
        p_system: systemId, p_character: characterId, p_key: 'energy', p_value: 7, p_expected_revision: 2,
      });
    },
  );

  it('rejects forged ownership and unauthenticated reads before touching resource state', async () => {
    expect((await request('PATCH', path + '/energy', { value: 7, expected_revision: 2, user_id: userId })).statusCode).toBe(400);
    expect((await request('GET', path, undefined, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/character_resource_state'))).toBe(false);
  });

  it('sends the configured action and revision without a client-supplied amount', async () => {
    resourceResultStatus = 'insufficient';
    const response = await request('PATCH', path + '/energy', { operation: 'spend', expected_revision: 3 });
    expect(response.statusCode).toBe(422);
    const rpc = requests.find(({ url }) => url.pathname.endsWith('/character_resource_action'));
    expect(rpc?.body).toEqual({ p_system: systemId, p_character: characterId, p_key: 'energy', p_operation: 'spend', p_expected_revision: 3 });
  });

  it('reports a failed recalculation as a rejected resource change', async () => {
    resourceResultStatus = 'formula_error';
    const response = await request('PATCH', path + '/energy', { value: 0, expected_revision: 3 });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toEqual({ error: 'A alteração deixaria um cálculo da ficha inválido.' });
  });
});

describe('character base attribute route', () => {
  const path = `/api/v1/game-systems/${systemId}/characters/${characterId}/attributes/strength`;

  it('sends only the numeric base value, expected revision and scoped identity', async () => {
    const response = await request('PATCH', path, { value: 5.5, expected_revision: 1 });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ sheet_revision: 2 });
    expect(requests.find(({ url }) => url.pathname.endsWith('/set_character_base_attribute'))?.body).toEqual({
      p_system: systemId, p_character: characterId, p_key: 'strength', p_value: 5.5, p_expected_revision: 1,
    });
  });

  it('rejects unauthenticated and forged derived values before calling the database', async () => {
    expect((await request('PATCH', path, { value: 5, expected_revision: 1, effective: 10 })).statusCode).toBe(400);
    expect((await request('PATCH', path, { value: 5, expected_revision: 1 }, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/set_character_base_attribute'))).toBe(false);
  });

  it.each([['invalid_input', 400], ['not_found', 404], ['conflict', 409], ['formula_error', 422]] as const)(
    'maps a rejected attribute update %s to its HTTP status', async (status, code) => {
      attributeResultStatus = status;
      expect((await request('PATCH', path, { value: 5, expected_revision: 1 })).statusCode).toBe(code);
    },
  );
});

describe('character sheet action route', () => {
  const path = `/api/v1/game-systems/${systemId}/characters/${characterId}/actions`;
  const id = '57000000-0000-4000-8000-000000000002';

  it('loads scoped action history with an optional receipt cursor', async () => {
    expect((await request('GET', path + '?before=invalid')).statusCode).toBe(400);
    expect((await request('GET', path, undefined, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/list_character_sheet_actions'))).toBe(false);
    const response = await request('GET', path + '?before=' + id);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      executions: [{ request_id: id, executed_at: '2026-12-15T09:00:00+00:00', action_key: 'dash', cost: 3 }],
      next_cursor: null,
    });
    expect(requests.find(({ url }) => url.pathname.endsWith('/list_character_sheet_actions'))?.body).toEqual({
      p_system: systemId, p_character: characterId, p_before: id,
    });
  });

  it('reads the remaining uses and maps exhausted actions to a gameplay rejection', async () => {
    const response = await request('GET', path + '/uses');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ actions: [
      { key: 'dash', remaining: 1 },
      { key: 'timed', remaining: 0, recharges_at: '2026-12-18T10:00:00+00:00', recharge_remaining_seconds: 45 },
    ] });
    expect(requests.find(({ url }) => url.pathname.endsWith('/get_character_sheet_action_uses'))?.body).toEqual({
      p_system: systemId, p_character: characterId,
    });
    const exhausted = await request('POST', path + '/exhausted', { request_id: id });
    expect(exhausted.statusCode).toBe(422);
    expect(exhausted.json().error).toContain('Os usos desta ação se esgotaram');
    const recharging = await request('POST', path + '/timed', { request_id: id });
    expect(recharging.statusCode).toBe(422);
    expect(recharging.json().error).toContain('A ação está recarregando');
  });

  it('accepts the legacy action request with the cost resolved by the database', async () => {
    expect((await request('POST', path + '/dash', { request_id: id, cost: 0 })).statusCode).toBe(400);
    expect((await request('POST', path + '/dash', { request_id: id }, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/execute_character_sheet_action'))).toBe(false);
    const response = await request('POST', path + '/dash', { request_id: id });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ action_key: 'dash', cost: 3 });
    expect(requests.find(({ url }) => url.pathname.endsWith('/execute_character_sheet_action'))?.body).toEqual({
      p_system: systemId, p_character: characterId, p_key: 'dash', p_request: id,
    });
    expect((await request('POST', path + '/blocked', { request_id: id })).statusCode).toBe(422);
  });

  it('reports the server prerequisite decision without accepting client attributes', async () => {
    const rejected = await request('POST', path + '/ineligible', { request_id: id, attributes: { strength: 20 } });
    expect(rejected.statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname.endsWith('/execute_character_sheet_action'))).toBe(false);
    const denied = await request('POST', path + '/ineligible', { request_id: id });
    expect(denied.statusCode).toBe(422);
    expect(denied.json()).toEqual({ error: 'O personagem não atende aos pré-requisitos desta ação.' });
  });

  it('forwards a selected target and surfaces target refusals from the database', async () => {
    const target = { table_id: targetTableId, character_id: systemId };
    const invalid = await request('POST', path + '/targeted', { request_id: id, target: { ...target, character_name: 'Aliada' } });
    expect(invalid.statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname.endsWith('/execute_character_sheet_action'))).toBe(false);
    const response = await request('POST', path + '/targeted', { request_id: id, target });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      action_key: 'targeted', cost: 3, target: { character_id: systemId, character_name: 'Aliada' },
    });
    expect(requests.find(({ url }) => url.pathname.endsWith('/execute_character_sheet_action'))?.body).toEqual({
      p_system: systemId, p_character: characterId, p_key: 'targeted', p_request: id, p_table: targetTableId, p_target: systemId,
    });
    const denied = await request('POST', path + '/targeted', { request_id: id, target: { ...target, character_id: characterId } });
    expect(denied.statusCode).toBe(422);
    expect(denied.json().error).toContain('mesma mesa');
  });

  it('returns only consistent server rolls and rejects client-supplied results', async () => {
    const injected = await request('POST', path + '/roll', { request_id: id, roll: { rolls: [6, 6], total: 12 } });
    expect(injected.statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname.endsWith('/execute_character_sheet_action'))).toBe(false);
    const response = await request('POST', path + '/roll', { request_id: id });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      action_key: 'roll', cost: 0,
      roll: {
        faces: 6, quantity: 3, modifier: -3, attribute_key: 'strength', attribute_modifier: 5, rolls: [5, 2, 5],
        reroll: { direction: 'at_or_below', threshold: 2 }, replacements: [null, 1, null],
        keep: { mode: 'highest', count: 2 }, kept: [5, 5], total: 12,
        critical: { success_at_or_above: 5, failure_at_or_below: 1 }, critical_result: 'success',
        difficulty: 12, outcome: 'success',
        outcome_effects: { success: 'focus', failure: 'fatigue' }, applied_effect_key: 'focus',
      },
    });
    expect((await request('POST', path + '/invalid_roll', { request_id: id })).statusCode).toBe(500);
    expect((await request('POST', path + '/invalid_critical', { request_id: id })).statusCode).toBe(500);
    expect((await request('POST', path + '/invalid_outcome', { request_id: id })).statusCode).toBe(500);
    expect((await request('POST', path + '/invalid_effect', { request_id: id })).statusCode).toBe(500);
    const missing = await request('POST', path + '/blank', { request_id: id });
    expect(missing.statusCode).toBe(422);
    expect(missing.json().error).toContain('Preencha o atributo');
  });
});

describe('character rest route', () => {
  const path = `/api/v1/game-systems/${systemId}/characters/${characterId}/rest`;
  const requestId = '57000000-0000-4000-8000-000000000002';

  it('passes the retry identifier and scoped identity to the database', async () => {
    const response = await request('POST', path, { request_id: requestId });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ applied: true, resources_recovered: 2, actions_restored: 1 });
    expect(requests.find(({ url }) => url.pathname.endsWith('/rest_character'))?.body).toEqual({
      p_system: systemId, p_character: characterId, p_request: requestId,
    });
  });

  it('rejects invalid identifiers and client-supplied effects before calling the database', async () => {
    expect((await request('POST', path, { request_id: 'invalid' })).statusCode).toBe(400);
    expect((await request('POST', path, { request_id: requestId, effects: ['fatigue'] })).statusCode).toBe(400);
    expect((await request('POST', path, { request_id: requestId }, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/rest_character'))).toBe(false);
  });

  it.each([['forbidden', 403], ['not_found', 404], ['unavailable', 409], ['formula_error', 422]] as const)(
    'maps rest failure %s to its HTTP status', async (status, code) => {
      restResultStatus = status;
      expect((await request('POST', path, { request_id: requestId })).statusCode).toBe(code);
    },
  );
});

describe('character rule events route', () => {
  const path = `/api/v1/game-systems/${systemId}/characters/${characterId}/rule-events`;
  const input = { event_key: 'start_scene', request_id: '57000000-0000-4000-8000-000000000002' };

  it('passes the scoped event and retry identifier to the database', async () => {
    const response = await request('POST', path, input);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ event_key: 'start_scene', activated: true, expired: 0 });
    expect(requests.find(({ url }) => url.pathname.endsWith('/emit_character_rule_event'))?.body).toEqual({
      p_system: systemId, p_character: characterId, p_event: input.event_key, p_request: input.request_id,
    });
  });

  it('rejects effect overrides before calling the database', async () => {
    expect((await request('POST', path, { ...input, amount: 999 })).statusCode).toBe(400);
    expect((await request('POST', path, { ...input, event_key: 'Start scene' })).statusCode).toBe(400);
    expect((await request('POST', path, input, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/emit_character_rule_event'))).toBe(false);
  });

  it.each([['forbidden', 403], ['not_found', 404], ['conflict', 409], ['formula_error', 422], ['PT429', 429]] as const)(
    'maps event failure %s to its HTTP status', async (status, code) => {
      ruleEventResultStatus = status;
      const response = await request('POST', path, input);
      expect(response.statusCode).toBe(code);
      if (code === 429) expect(response.headers['retry-after']).toBe('60');
    },
  );
});

describe('character effects routes', () => {
  const path = `/api/v1/game-systems/${systemId}/characters/${characterId}/effects`;

  it('loads the scoped conditions and sends only a desired state and revision', async () => {
    const data = await request('GET', path);
    expect(data.statusCode).toBe(200);
    expect(data.json()).toEqual({
      effects: [{ key: 'fatigue', label: 'Fadiga', active: false, revision: 0, expires_at: null }],
      can_edit: true, refresh_after_ms: null, expiry_blocked: false,
    });
    const update = await request('PATCH', path + '/fatigue', { active: false, expected_revision: 0 });
    expect(update.statusCode).toBe(200);
    expect(requests.filter(({ url }) => url.pathname.endsWith('/character_effect_state')).at(-1)?.body).toEqual({
      p_system: systemId, p_character: characterId, p_key: 'fatigue', p_active: false, p_expected_revision: 0,
    });
  });

  it('rejects forged modifiers and unauthenticated writes before reaching the state RPC', async () => {
    expect((await request('PATCH', path + '/fatigue', { active: true, expected_revision: 0, amount: 99 })).statusCode).toBe(400);
    expect((await request('PATCH', path + '/fatigue', { active: true, expected_revision: 0 }, false)).statusCode).toBe(401);
    expect(requests.some(({ url }) => url.pathname.endsWith('/character_effect_state'))).toBe(false);
  });

  it.each([['forbidden', 403], ['not_found', 404], ['conflict', 409], ['formula_error', 422]] as const)(
    'returns a scoped error for %s', async (status, code) => {
      effectResultStatus = status;
      expect((await request('PATCH', path + '/fatigue', { active: true, expected_revision: 0 })).statusCode).toBe(code);
    },
  );
});

describe('system management context', () => {
  const url = `/api/v1/game-systems/${systemId}/management`;
  it('requires authentication', async () => {
    expect((await request('GET', url, undefined, false)).statusCode).toBe(401);
  });
  it('denies members and owners of a different system', async () => {
    membershipsResult.memberships = [{ game_system_id: characterId, game_system_name: 'Other', role: 'owner' }];
    expect((await request('GET', url)).statusCode).toBe(403);
  });
  it('reads only the selected system without character or reward queries', async () => {
    membershipsResult.memberships = [{ game_system_id: systemId, game_system_name: system.name, role: 'owner' }];
    const response = await request('GET', url);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ system: { id: systemId }, capabilities: { manageSettings: true, organizeLocalities: true } });
    const reads = requests.filter(entry => entry.url.pathname === '/rest/v1/game_systems');
    expect(reads).toHaveLength(1);
    expect(reads[0]!.url.searchParams.get('id')).toBe(`eq.${systemId}`);
    expect(requests.some(entry => /characters|daily_login/.test(entry.url.pathname))).toBe(false);
  });
  it('limits moderators to room settings and does not elevate global admins in localities', async () => {
    membershipsResult.memberships = [{ game_system_id: systemId, game_system_name: system.name, role: 'mod' }];
    expect((await request('GET', url)).json().capabilities).toMatchObject({ manageSettings: false, configureRooms: true, organizeLocalities: false });
    membershipsResult = { is_platform_admin: true, memberships: [] };
    expect((await request('GET', url)).json().capabilities).toMatchObject({ manageSettings: true, configureRooms: false, organizeLocalities: false });
  });
});

describe('game system and character API', () => {
  const systemSettings = {
    name: 'Updated System',
    description: 'Updated description',
    is_public: true,
    tags: ['fantasia'],
    cover_image_path: null,
    cover_focus_x: 50,
    cover_focus_y: 50,
  };

  it('lists active systems visible to the caller', async () => {
    const response = await request('GET', '/api/v1/game-systems');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ systems: [system] });
    expect(requests.find(({ url }) => url.pathname === '/rest/v1/game_systems')?.url.searchParams.get('is_active')).toBe('eq.true');
  });

  it('includes archived systems only for their owners', async () => {
    membershipsResult.memberships = [{ game_system_id: systemId, game_system_name: system.name, role: 'owner' }];
    const response = await request('GET', '/api/v1/game-systems?include_archived=true');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ systems: [system, archivedSystem] });
    expect(requests.find(({ url }) => url.pathname === '/rest/v1/game_systems' && url.searchParams.get('is_active') === 'eq.false')?.url.searchParams.get('id')).toBe(`in.(${systemId})`);
  });

  it('does not request archived systems for players without owner access', async () => {
    membershipsResult.memberships = [{ game_system_id: systemId, game_system_name: system.name, role: 'user' }];
    const response = await request('GET', '/api/v1/game-systems?include_archived=true');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ systems: [system] });
    expect(requests.some(({ url }) => url.pathname === '/rest/v1/game_systems' && url.searchParams.get('is_active') === 'eq.false')).toBe(false);
  });

  it('rejects unknown system list options', async () => {
    const response = await request('GET', '/api/v1/game-systems?include_archived=invalid');
    expect(response.statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname.startsWith('/rest/'))).toBe(false);
  });

  it('allows only owners to deactivate or reactivate a system', async () => {
    const url = `/api/v1/game-systems/${systemId}/lifecycle`;
    lifecycleResult = { status: 'archived', is_active: false };
    const archived = await request('PATCH', url, { action: 'archive' });
    expect(archived.statusCode).toBe(200);
    expect(archived.json()).toEqual({ status: 'archived', is_active: false });
    expect(requests.find(({ url: requestUrl }) => requestUrl.pathname.endsWith('/manage_game_system_lifecycle'))?.body)
      .toEqual({ p_system_id: systemId, p_action: 'archive' });

    lifecycleResult = { status: 'not_owner' };
    expect((await request('PATCH', url, { action: 'activate' })).statusCode).toBe(403);
    lifecycleResult = { status: 'not_found' };
    expect((await request('PATCH', url, { action: 'archive' })).statusCode).toBe(404);
    expect((await request('PATCH', url, { action: 'invalid' })).statusCode).toBe(400);
    expect((await request('PATCH', url, { action: 'archive' }, false)).statusCode).toBe(401);
  });

  it('permanently deletes a system through the lifecycle RPC', async () => {
    lifecycleResult = { status: 'deleted' };
    const response = await request('DELETE', `/api/v1/game-systems/${systemId}`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'deleted' });
    expect(requests.find(({ url }) => url.pathname.endsWith('/manage_game_system_lifecycle'))?.body)
      .toEqual({ p_system_id: systemId, p_action: 'delete' });

    lifecycleResult = { status: 'not_owner' };
    expect((await request('DELETE', `/api/v1/game-systems/${systemId}`)).statusCode).toBe(403);
    lifecycleResult = { status: 'not_found' };
    expect((await request('DELETE', `/api/v1/game-systems/${systemId}`)).statusCode).toBe(404);
    expect((await request('DELETE', `/api/v1/game-systems/${systemId}`, undefined, false)).statusCode).toBe(401);
  });

  it('lists the platform tag options', async () => {
    const response = await request('GET', '/api/v1/game-system-tags');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ tags: [] });
  });

  it('creates restricted systems atomically and validates access settings', async () => {
    const input = {name:'Farol',definition,tags:[]};
    expect((await request('POST','/api/v1/game-systems',{...input,access_mode:'password'})).statusCode).toBe(400);
    expect((await request('POST','/api/v1/game-systems',{...input,access_mode:'invite_only'})).statusCode).toBe(201);
    expect(requests.find(({url})=>url.pathname.endsWith('/create_system_with_access'))?.body).toMatchObject({p_access:{access_mode:'invite_only'}});
  });

  it('creates a system and its sheet through one metadata RPC', async () => {
    const response = await request('POST', '/api/v1/game-systems', { name: 'Forest System', description: null, definition, tags: [] });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ system, definition });
    const rpc = requests.find(({ url }) => url.pathname.endsWith('/create_game_system_with_metadata'))!;
    expect(rpc.body).toEqual({ p_name: 'Forest System', p_description: null, p_fields: definition, p_play_mode: ['text', 'voice'], p_tags: [] });
  });

  it('updates system metadata for its owner', async () => {
    const response = await request('PUT', `/api/v1/game-systems/${systemId}`, { ...systemSettings, play_mode: ['voice'] });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ system: { ...system, ...systemSettings, tags: [{ slug: 'fantasia', label: 'Fantasia' }] } });
    const update = requests.find(({ url }) => url.pathname.endsWith('/update_game_system_profile'))!;
    expect(update.body).toEqual({
      p_system_id: systemId,
      p_name: 'Updated System',
      p_description: 'Updated description',
      p_is_public: true,
      p_password: null,
      p_play_mode: ['text', 'voice'],
      p_tags: ['fantasia'],
      p_cover_image_path: null,
      p_cover_focus_x: 50,
      p_cover_focus_y: 50,
    });
  });

  it('rejects invalid, unauthorized, and missing system metadata updates', async () => {
    const url = `/api/v1/game-systems/${systemId}`;
    expect((await request('PUT', url, { name: ' ', description: null })).statusCode).toBe(400);
    updateResult = 'forbidden';
    expect((await request('PUT', url, systemSettings)).statusCode).toBe(403);
    updateResult = 'not_found';
    expect((await request('PUT', url, systemSettings)).statusCode).toBe(404);
    updateResult = 'invalid';
    expect((await request('PUT', url, systemSettings)).statusCode).toBe(400);
    expect((await request('PUT', url, systemSettings, false)).statusCode).toBe(401);
  });

  it('rejects invalid legacy values and caps the selected tags', async () => {
    expect((await request('POST', '/api/v1/game-systems', { name: 'Forest System', definition, play_mode: ['invalid'], tags: [] })).statusCode).toBe(400);
    expect((await request('POST', '/api/v1/game-systems', { name: 'Forest System', definition, play_mode: ['text'], tags: ['a', 'b', 'c', 'd', 'e', 'f'] })).statusCode).toBe(400);
    expect((await request('POST', '/api/v1/game-systems', { name: 'Forest System', definition, play_mode: ['text'], tags: ['fantasia', 'fantasia'] })).statusCode).toBe(400);
  });

  it('creates and returns sheets with positioned visual elements', async () => {
    const response = await request('POST', '/api/v1/game-systems', { name: 'Forest System', definition: visualDefinition, play_mode: ['text'], tags: [] });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ system, definition: visualDefinition });
  });

  it('creates and updates sheets with image-choice configuration', async () => {
    const created = await request('POST', '/api/v1/game-systems', { name: 'Forest System', definition: interactiveDefinition, play_mode: ['text'], tags: [] });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toEqual({ system, definition: interactiveDefinition });

    const updated = await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition: interactiveDefinition });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toEqual({ definition: interactiveDefinition });
  });

  it('creates and updates lists whose options depend on an earlier choice', async () => {
    const conditionalDefinition = {
      version: 1 as const,
      steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
        { key: 'origin', label: 'Origem', type: 'single_select' as const, required: true, position: 0, width: 'full' as const, show_on_card: false, presentation: 'select' as const, options: [{ label: 'Cidade', value: 'city' }] },
        { key: 'role', label: 'Função', type: 'single_select' as const, required: true, position: 1, width: 'full' as const, show_on_card: false, presentation: 'select' as const, options: [
          { label: 'Guarda', value: 'guard', condition: { logic: 'all' as const, rules: [{ component_key: 'origin', operator: 'equals' as const, value: 'city' }] } },
        ] },
      ] }],
    };
    const created = await request('POST', '/api/v1/game-systems', { name: 'Forest System', definition: conditionalDefinition, play_mode: ['text'], tags: [] });
    expect(created.statusCode).toBe(201);
    expect(created.json().definition).toEqual(conditionalDefinition);

    const editorDefinition = { ...conditionalDefinition, layout_mode: 'single_page' as const };
    const updated = await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition: editorDefinition });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toEqual({ definition: editorDefinition });
    const updateRpc = requests.find(({ url }) => url.pathname.endsWith('/update_game_system_character_sheet'))!;
    expect(updateRpc.body).toEqual({ p_system_id: systemId, p_definition: editorDefinition });
  });

  it('keeps the composition linked to a dropdown option on a sheet update', async () => {
    const base = { required: false, width: 'full', show_on_card: false };
    const linked = { version: 1, steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
      { ...base, key: 'origin', label: 'Origem', type: 'single_select', position: 0, presentation: 'select',
        options: [{ label: 'Cidade', value: 'city', composition_key: 'city_art' }] },
      { ...base, key: 'map', label: 'Mapa', type: 'visual_composition', position: 1, composition_key: 'city_art' },
    ] }] };
    const response = await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition: linked });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ definition: linked });
    expect(requests.find(({ url }) => url.pathname.endsWith('/update_game_system_character_sheet'))?.body)
      .toEqual({ p_system_id: systemId, p_definition: linked });
  });

  it('reads a system sheet', async () => {
    const response = await request('GET', `/api/v1/game-systems/${systemId}/character-sheet`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ game_system_id: systemId, definition });
  });

  it('requires system authorization before returning a protected sheet', async () => {
    accessStatus = 'password_required';
    const response = await request('GET', `/api/v1/game-systems/${systemId}/character-sheet`);
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: 'Este sistema exige uma senha de acesso.' });
    expect(requests.some(({ url }) => url.pathname === '/rest/v1/rpc/get_current_character_sheet')).toBe(false);
  });

  it('validates a password through the backend access endpoint', async () => {
    const response = await request('POST', `/api/v1/game-systems/${systemId}/access`, { system_password: 'a-secure-password' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'authorized' });
    const rpc = requests.find(({ url }) => url.pathname.endsWith('/join_game_system_with_password'))!;
    expect(rpc.body).toEqual({ p_system_id: systemId, p_password: 'a-secure-password' });
  });

  it('rejects incorrect passwords and malformed access payloads', async () => {
    accessStatus = 'invalid_password';
    const rejected = await request('POST', `/api/v1/game-systems/${systemId}/access`, { system_password: 'wrong-password' });
    expect(rejected.statusCode).toBe(403);
    expect(rejected.json()).toEqual({ error: 'A senha do sistema está incorreta.' });
    expect((await request('POST', `/api/v1/game-systems/${systemId}/access`, { unexpected: true })).statusCode).toBe(400);
  });

  it('updates a system sheet through the owner-checked RPC', async () => {
    const updated = structuredClone(definition);
    updated.steps[0]!.label = 'Origem';
    const response = await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition: updated });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ definition: updated });
    const rpc = requests.find(({ url }) => url.pathname.endsWith('/update_game_system_character_sheet'))!;
    expect(rpc.body).toEqual({ p_system_id: systemId, p_definition: updated });
  });

  it('updates and returns sheets with positioned visual elements', async () => {
    const response = await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition: visualDefinition });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ definition: visualDefinition });
  });

  it('rejects invalid, unauthorized, and missing sheet updates', async () => {
    const invalid = await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition: { version: 1, steps: [] } });
    expect(invalid.statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname.endsWith('/update_game_system_character_sheet'))).toBe(false);

    updateResult = 'forbidden';
    expect((await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition })).statusCode).toBe(403);
    updateResult = 'not_found';
    expect((await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition })).statusCode).toBe(404);
    expect((await request('PUT', `/api/v1/game-systems/${systemId}/character-sheet`, { definition }, false)).statusCode).toBe(401);
  });

  it("lists only the caller's active characters in the requested system", async () => {
    const response = await request('GET', `/api/v1/game-systems/${systemId}/characters`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ characters: [character] });
    const expiry = requests.findIndex(({ url }) => url.pathname.endsWith('/refresh_my_character_effects'));
    const listing = requests.findIndex(({ url }) => url.pathname === '/rest/v1/rpc/list_my_sheet_characters');
    expect(expiry).toBeGreaterThanOrEqual(0);
    expect(listing).toBeGreaterThan(expiry);
    expect(requests[expiry]?.body).toEqual({ p_system: systemId });
    expect(requests[listing]?.body).toEqual({ p_system: systemId });
    expect(requests.some(({ url }) => url.pathname === '/rest/v1/characters')).toBe(false);
  });

  it('rejects invalid characters before insert', async () => {
    const response = await request('POST', `/api/v1/game-systems/${systemId}/characters`, {
      character_name: 'Liora', attributes: {},
    });
    expect(response.statusCode).toBe(400);
    const forgedRevision = await request('POST', `/api/v1/game-systems/${systemId}/characters`, {
      character_name: 'Liora', attributes: { origin: 'Floresta' }, sheet_revision: 99,
    });
    expect(forgedRevision.statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname === '/rest/v1/rpc/create_sheet_character')).toBe(false);
  });

  it('creates a character with the authenticated user ID', async () => {
    const response = await request('POST', `/api/v1/game-systems/${systemId}/characters`, {
      character_name: '  Liora  ', attributes: { origin: '  Floresta  ' },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ character });
    const insert = requests.find(({ url }) => url.pathname === '/rest/v1/rpc/create_sheet_character')!;
    expect(insert.body).toEqual({
      p_system: systemId, p_name: 'Liora', p_attributes: { origin: 'Floresta' },
    });
  });

  it('checks creation budgets, selection and prerequisites before submitting a published template for approval', async () => {
    const field = { position: 0, width: 'full', required: false, show_on_card: false };
    creationDefinition = {
      version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
        { ...field, key: 'strength', label: 'Força', type: 'number', default_value: 1 },
        { ...field, position: 1, key: 'skills', label: 'Talentos', type: 'single_select', presentation: 'select',
          selection_mode: 'multiple', options: [{ label: 'Escalada', value: 'climb' }, { label: 'Saber', value: 'lore' }] },
        { ...field, position: 2, key: 'motto', label: 'Lema', type: 'short_text' },
      ] }],
      creation: {
        requires_approval: true,
        budgets: [{ key: 'body', label: 'Corpo', points: 3, fields: [{ field_key: 'strength', minimum: 1, maximum: 4, costs: [1, 2, 3] }] }],
        groups: [{ field_key: 'skills', minimum: 1, maximum: 1, options: [
          { value: 'climb', prerequisites: [{ kind: 'attribute', field_key: 'strength', minimum: 3 }] },
        ] }],
        templates: [{ key: 'scout', label: 'Batedor', values: { strength: 3, skills: ['climb'], motto: 'Sempre em frente' } }],
      },
    };
    const path = `/api/v1/game-systems/${systemId}/characters`;
    const payload = { character_name: 'Liora', creation_template: 'scout' };
    for (const attributes of [{ strength: 4 }, { strength: 2 }, { skills: ['unknown'] }, { skills: ['climb', 'lore'] }, { skills: null }]) {
      expect((await request('POST', path, { ...payload, attributes })).statusCode).toBe(400);
    }
    expect((await request('POST', path, { ...payload, creation_template: 'unknown', attributes: {} })).statusCode).toBe(400);
    expect(requests.some(({ url }) => url.pathname.endsWith('/create_sheet_character'))).toBe(false);
    creationResult = { status: 'pending', request_id: characterId };
    const pending = await request('POST', path, { ...payload, attributes: { motto: null } });
    expect(pending.statusCode).toBe(202);
    expect(pending.json()).toEqual(creationResult);
    expect(requests.find(({ url }) => url.pathname.endsWith('/create_sheet_character'))?.body).toEqual({
      p_system: systemId, p_name: 'Liora', p_attributes: { motto: null }, p_template: 'scout',
    });
    const listing = `/api/v1/game-systems/${systemId}/character-creation-requests`;
    expect((await request('GET', listing)).json()).toEqual({ can_review: false, requests: [] });
    expect((await request('POST', `${listing}/${characterId}`, { decision: 'approved' })).statusCode).toBe(403);
  });

  it('reads a projected sheet and respects a denied versioned field update', async () => {
    const path = `/api/v1/game-systems/${systemId}/characters/${characterId}`;
    const record = await request('GET', path + '/sheet');
    expect(record.statusCode).toBe(200);
    expect(record.json()).toEqual({ game_system_id: systemId, definition, character, can_manage: false });
    expect(requests.find(({ url }) => url.pathname.endsWith('/get_character_sheet_record'))?.body)
      .toEqual({ p_system: systemId, p_character: characterId });
    attributeResultStatus = 'forbidden';
    const edit = await request('PATCH', path + '/fields/origin', { value: 'Outra', expected_revision: 1 });
    expect(edit.statusCode).toBe(403);
    expect(requests.find(({ url }) => url.pathname.endsWith('/set_character_sheet_field'))?.body)
      .toEqual({ p_system: systemId, p_character: characterId, p_key: 'origin', p_value: 'Outra', p_revision: 1 });
    effectResultStatus = 'forbidden';
    expect((await request('GET', path + '/sheet')).statusCode).toBe(403);
  });

  it('requires authentication before reading or writing systems and characters', async () => {
    expect((await request('GET', '/api/v1/game-systems', undefined, false)).statusCode).toBe(401);
    expect((await request('POST', '/api/v1/game-systems', { name: 'System', definition }, false)).statusCode).toBe(401);
    expect(requests.filter(({ url }) => url.pathname.startsWith('/rest/'))).toHaveLength(0);
  });

  it('maps missing systems and database errors safely', async () => {
    missingSystem = true;
    expect((await request('GET', `/api/v1/game-systems/${systemId}/character-sheet`)).statusCode).toBe(404);
    missingSystem = false;
    databaseFails = true;
    const response = await request('GET', '/api/v1/game-systems');
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain('private database detail');
  });
});
