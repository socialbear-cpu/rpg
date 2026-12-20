import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { withActiveAccount } from './fixtures/supabase-fetch.js';
import type { SystemTemplateBundle } from '@rpg/contracts/http/system-templates';

const system = '82000000-0000-4000-8000-000000000001';
const template = '82000000-0000-4000-8000-000000000002';
const requestId = '82000000-0000-4000-8000-000000000003';
const itemRef = '82000000-0000-4000-8000-000000000004';
const categoryRef = '82000000-0000-4000-8000-000000000005';
const owner = '/api/v1/owner/game-systems/' + system + '/template';
const library = '/api/v1/system-templates';
const version = library + '/' + template + '/versions/1';
const summary = { id: template, title: 'Exploração', description: '', visibility: 'private', version: 1,
  revision: 1, published_at: '2026-12-19T12:00:00Z' };
const bundle: SystemTemplateBundle = {
  schema_version: 1, metadata: { title: 'Exploração', description: '' },
  sheet: { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }],
    equipment_slots: [{ key: 'hand', label: 'Mão', category_ids: [categoryRef] }],
    creation: { templates: [{ key: 'scout', label: 'Batedor', values: {}, grants: { items: [{ item_id: itemRef, quantity: 1 }] } }] } },
  progression: { mode: 'custom', thresholds: [100, 300], extrapolate: true },
  catalog: { taxonomy: [{ ref: categoryRef, kind: 'category', name: 'Ferramentas', is_active: true }], abilities: [],
    items: [{ ref: itemRef, name: 'Bússola', description: null, item_type: 'equipment', category_ref: categoryRef,
      rarity_ref: null, grants_ability: null, equipment: { slot_keys: ['hand'] }, item_rules: { properties: { weight: 1 } } }] },
  settings: { play_mode: ['text'], tags: [], currency_name: 'Marcas', modules: {
    inventory: true, economy: true, store: true, trading: true, experience: true, daily_rewards: true, events: true, community: true,
  } },
  dependencies: { catalog_references: 'package', external: [] },
};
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
  await app.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function send(method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) {
  return app.inject({ method, url, ...(payload === undefined ? {} : { payload }), headers: { authorization: 'Bearer test' } });
}

it('exposes the authorized versioned package and protects the RPC with the session token', async () => {
  expect((await app.inject({ method: 'GET', url: owner })).statusCode).toBe(401);
  result = { status: 'ok', template: summary, bundle };
  expect((await send('GET', owner)).json()).toEqual(result);
  result = { status: 'ok', bundle };
  expect((await send('GET', version)).json()).toEqual(result);
  expect(calls).toEqual([
    { rpc: 'read_managed_system_template', body: { p_system: system } },
    { rpc: 'read_system_template_version', body: { p_template: template, p_version: 1 } },
  ]);
  result = { status: 'not_found', private_details: 'hidden' };
  const unavailable = await send('GET', version);
  expect(unavailable.statusCode).toBe(404);
  expect(unavailable.body).not.toContain('hidden');
});

it('keeps publication scoped to the owner and distinguishes version publishing from visibility changes', async () => {
  expect((await send('PUT', owner, { action: 'publish', visibility: 'public', expected_revision: 0, title: 'Regras',
    description: '', bundle })).statusCode).toBe(400);
  result = { status: 'ok', template: summary };
  expect((await send('PUT', owner, { action: 'publish', visibility: 'private', expected_revision: 0, title: 'Regras',
    description: 'Exploração' })).json()).toEqual(result);
  expect((await send('PUT', owner, { action: 'visibility', visibility: 'public', expected_revision: 1 })).statusCode).toBe(200);
  expect(calls).toEqual([
    { rpc: 'save_managed_system_template', body: { p_system: system, p_action: 'publish', p_visibility: 'private',
      p_revision: 0, p_title: 'Regras', p_description: 'Exploração' } },
    { rpc: 'save_managed_system_template', body: { p_system: system, p_action: 'visibility', p_visibility: 'public',
      p_revision: 1, p_title: null, p_description: null } },
  ]);
});

it('validates pagination and clones only stored versions with an idempotency key', async () => {
  expect((await send('GET', library + '?page=0')).statusCode).toBe(400);
  result = { status: 'ok', templates: [summary], has_more: false };
  expect((await send('GET', library + '?page=2')).json()).toEqual(result);
  expect((await send('POST', version + '/clones', { request_id: requestId, name: 'Batedores', bundle })).statusCode).toBe(400);
  result = { status: 'ok', system_id: system };
  expect((await send('POST', version + '/clones', { request_id: requestId, name: 'Batedores' })).json()).toEqual(result);
  expect(calls).toEqual([
    { rpc: 'list_system_templates', body: { p_page: 2 } },
    { rpc: 'clone_system_template', body: { p_template: template, p_version: 1, p_request: requestId, p_name: 'Batedores' } },
  ]);
});

it('previews a file before importing and passes its idempotency key to the authorized RPC', async () => {
  const imports = library + '/imports';
  expect((await send('POST', imports + '/preview', { bundle: [] })).statusCode).toBe(400);
  result = { status: 'ok', preview: { title: 'Exploração', schema_version: 1, steps: 1, items: 1, play_mode: ['text'] } };
  expect((await send('POST', imports + '/preview', { bundle })).json()).toEqual(result);
  result = { status: 'ok', system_id: system };
  expect((await send('POST', imports, { bundle, request_id: requestId, name: 'Importado' })).json()).toEqual(result);
  expect(calls).toEqual([
    { rpc: 'preview_system_template_import', body: { p_bundle: bundle } },
    { rpc: 'import_system_template', body: { p_bundle: bundle, p_request: requestId, p_name: 'Importado' } },
  ]);
  result = { status: 'missing_reference', internal: 'private details' };
  const missing = await send('POST', imports + '/preview', { bundle });
  expect(missing.statusCode).toBe(422);
  expect(missing.body).not.toContain('private details');
});

it('permits the larger envelope only on import routes and protects the endpoint limit', async () => {
  const wire = { bundle: { description: 'x'.repeat(1_100_000) } };
  result = { status: 'unsupported_format' };
  expect((await send('POST', library + '/imports/preview', wire)).statusCode).toBe(422);
  expect((await send('PUT', owner, wire)).statusCode).toBe(413);
  expect((await send('POST', library + '/imports/preview', { bundle: { description: 'x'.repeat(2_100_000) } })).statusCode).toBe(413);
});

it('scopes comparison and requires the expected version before applying a derived update', async () => {
  const comparison = library + '/' + template + '/comparison';
  const origin = '/api/v1/owner/game-systems/' + system + '/template-origin';
  expect((await send('GET', comparison + '?from=1&to=0')).statusCode).toBe(400);
  result = { status: 'ok', comparison: { from_version: 1, to_version: 2, changes: ['sheet'] } };
  expect((await send('GET', comparison + '?from=1&to=2')).json()).toEqual(result);
  result = { status: 'ok', origin: { title: 'Exploração', current_version: 1, latest_version: 2 } };
  expect((await send('GET', origin)).json()).toEqual(result);
  result = { status: 'conflict' };
  expect((await send('POST', origin + '/updates', { action: 'apply', expected_version: 1, version: 2 })).statusCode).toBe(409);
  expect(calls).toEqual([
    { rpc: 'compare_system_template_versions', body: { p_template: template, p_from: 1, p_to: 2 } },
    { rpc: 'read_system_template_origin', body: { p_system: system } },
    { rpc: 'update_system_from_template', body: { p_system: system, p_action: 'apply', p_expected: 1, p_version: 2 } },
  ]);
});
