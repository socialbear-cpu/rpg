import { withActiveAccount } from './fixtures/supabase-fetch.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';

const userId = '20000000-0000-4000-8000-000000000001';
const systemId = '30000000-0000-4000-8000-000000000001';
const eventId = '70000000-0000-4000-8000-000000000001';
const startsAt = '2026-12-12T18:00:00.000Z';
const endsAt = '2026-12-12T20:00:00.000Z';
let role: 'owner' | 'user';
let isAdmin: boolean;
let accessStatus: string;
let requests: { url: URL; method: string; body: unknown }[];
let events: Record<string, unknown>[];

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  role = 'user';
  isAdmin = false;
  accessStatus = 'ok';
  requests = [];
  events = [{ id: eventId, game_system_id: systemId, title: 'Sessão zero', description: null, starts_at: startsAt, ends_at: endsAt, started_at: null, created_at: startsAt, updated_at: startsAt, revision: 1 }];
  vi.stubGlobal('fetch', withActiveAccount(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : null;
    requests.push({ url, method, body });
    if (url.pathname === '/auth/v1/user') return Response.json({ id: userId, aud: 'authenticated', role: 'authenticated', email: 'event@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
    if (url.pathname === '/rest/v1/rpc/join_game_system_with_password') return Response.json({ status: accessStatus });
    if (url.pathname === '/rest/v1/rpc/get_my_system_memberships') return Response.json({ is_platform_admin: isAdmin, memberships: [{ game_system_id: systemId, game_system_name: 'Sistema', role }] });
    if (url.pathname === '/rest/v1/rpc/manage_system_event') {
      const {p_action,p_system,p_event,p_payload}=body as {p_action:string;p_system:string;p_event:string|null;p_payload:Record<string,unknown>};
      if(p_action==='legacy_list')return Response.json({status:'ok',data:{events}});
      const event=events.find(e=>e.id===p_event&&e.game_system_id===p_system);
      if(p_event&&!event)return Response.json({status:'not_found'});
      if(p_event&&p_payload.expected_revision!==event!.revision)return Response.json({status:'conflict'});
      if(p_action==='start'&&event!.started_at)return Response.json({status:'conflict'});
      if(p_action==='start')Object.assign(event!,{started_at:startsAt,revision:Number(event!.revision)+1});
      if(p_action==='save_legacy'&&event){const{expected_revision,...fields}=p_payload;Object.assign(event,fields,{revision:Number(event.revision)+1});}
      const saved=event??{...events[0],...p_payload,game_system_id:p_system};
      return Response.json({status:'ok',data:{event:saved}});
    }
    if (url.pathname === '/rest/v1/game_system_events') {
      if (method === 'GET') return Response.json(url.searchParams.has('id') ? events.filter((event) => event.id === url.searchParams.get('id')?.slice(3)) : events);
      if (method === 'POST') return Response.json({ ...(body as object), id: eventId, created_at: startsAt, updated_at: startsAt });
      if (method === 'PATCH') {
        const event = events.find((item) => item.id === url.searchParams.get('id')?.slice(3) && item.game_system_id === url.searchParams.get('game_system_id')?.slice(3));
        if (!event || (url.searchParams.get('started_at') === 'is.null' && event.started_at !== null)) return Response.json([]);
        Object.assign(event, body);
        return Response.json(event);
      }
      if (method === 'DELETE') return Response.json({ id: eventId });
    }
    throw new Error(`Unexpected request: ${url}`);
  }));
});

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

async function request(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, payload?: unknown) {
  const app = buildApp({ nodeEnv: 'test' });
  try {
    return await app.inject({ method, url: path, headers: { authorization: 'Bearer event-token', ...(payload === undefined ? {} : { 'content-type': 'application/json' }) }, ...(payload === undefined ? {} : { payload: JSON.stringify(payload) }) });
  } finally { await app.close(); }
}

const memberPath = `/api/v1/game-systems/${systemId}/events`;
const ownerPath = `/api/v1/owner/game-systems/${systemId}/events`;
const input = { title: ' Sessão zero ', description: '', starts_at: startsAt, ends_at: endsAt };

describe('system events API', () => {
  it('publishes event routes and request fields in the API schema', async () => {
    const app = buildApp({ nodeEnv: 'development' });
    try {
      const response = await app.inject({ method: 'GET', url: '/docs/json' });
      expect(response.statusCode).toBe(200);
      const body = response.json().paths['/api/v1/owner/game-systems/{systemId}/events'].post.requestBody.content['application/json'].schema;
      expect(body).toMatchObject({ required: ['title', 'starts_at', 'ends_at'], properties: { title: { minLength: 1, maxLength: 120 }, description: { maxLength: 2000 } } });
    } finally { await app.close(); }
  });

  it('lets a system member read events scoped and ordered by system start time', async () => {
    const response = await request('GET', memberPath);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ events });
    const query = requests.find(({ url }) => url.pathname === '/rest/v1/rpc/manage_system_event')!;
    expect(query.body).toEqual({p_action:'legacy_list',p_system:systemId,p_event:null,p_payload:{}});
    expect(requests.some(({url})=>url.pathname==='/rest/v1/game_system_events')).toBe(false);
  });

  it.each(['owner', 'admin'])('allows %s to create a system event', async (who) => {
    if (who === 'owner') role = 'owner';
    else isAdmin = true;
    const response = await request('POST', ownerPath, input);
    expect(response.statusCode).toBe(201);
    expect(response.json().event).toMatchObject({ game_system_id: systemId, title: 'Sessão zero', description: null, starts_at: startsAt, ends_at: endsAt });
    const write = requests.find(({url})=>url.pathname==='/rest/v1/rpc/manage_system_event')!;
    expect(write.body).toMatchObject({p_action:'save_legacy',p_system:systemId,p_event:null,p_payload:{title:'Sessão zero',description:null,starts_at:startsAt,ends_at:endsAt}});
    expect(requests.some(({method,url})=>method!=='GET'&&url.pathname==='/rest/v1/game_system_events')).toBe(false);
  });

  it('lets a platform Admin manage events in a private system without joining it', async () => {
    isAdmin = true;
    accessStatus = 'password_required';
    const response = await request('POST', ownerPath, input);
    expect(response.statusCode).toBe(201);
    expect(requests.some(({ url }) => url.pathname === '/rest/v1/rpc/join_game_system_with_password')).toBe(false);
  });

  it('blocks a non-owner from creating events before writing', async () => {
    const response = await request('POST', ownerPath, input);
    expect(response.statusCode).toBe(403);
    expect(requests.some(({ method, url }) => method !== 'GET' && url.pathname === '/rest/v1/game_system_events')).toBe(false);
  });

  it.each(['owner', 'admin'])('lets a system %s start an event once and returns the persisted timestamp', async (who) => {
    if (who === 'owner') role = 'owner';
    else isAdmin = true;
    const response = await request('POST', `${ownerPath}/${eventId}/start`, {expected_revision:1});
    expect(response.statusCode).toBe(200);
    expect(response.json().event.started_at).toEqual(expect.any(String));
    expect(requests.find(({url})=>url.pathname==='/rest/v1/rpc/manage_system_event')?.body).toMatchObject({p_action:'start',p_event:eventId,p_system:systemId,p_payload:{expected_revision:1}});
  });

  it('blocks a non-owner from starting an event before writing', async () => {
    role = 'user';
    const response = await request('POST', `${ownerPath}/${eventId}/start`, {expected_revision:1});
    expect(response.statusCode).toBe(403);
    expect(requests.some(({ method }) => method === 'PATCH')).toBe(false);
  });

  it('does not overwrite or restart an event that already started', async () => {
    role = 'owner';
    events[0]!.started_at = startsAt;
    const response = await request('POST', `${ownerPath}/${eventId}/start`, {expected_revision:1});
    expect(response.statusCode).toBe(409);

    expect(events[0]!.started_at).toBe(startsAt);
  });

  it('returns not found when asked to start an event outside the selected system', async () => {
    role = 'owner';
    events = [];
    const response = await request('POST', `${ownerPath}/${eventId}/start`, {expected_revision:1});
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'System event not found' });
    expect(requests.some(({url})=>url.pathname==='/rest/v1/rpc/manage_system_event')).toBe(true);
  });

  it('updates and deletes only events in the selected system', async () => {
    role = 'owner';
    const updated = await request('PUT', `${ownerPath}/${eventId}`, { ...input, title: 'Sessão inicial', expected_revision:1 });
    expect(updated.statusCode).toBe(200);
    expect(requests.find(({url})=>url.pathname==='/rest/v1/rpc/manage_system_event')?.body).toMatchObject({p_action:'save_legacy',p_system:systemId,p_event:eventId,p_payload:{title:'Sessão inicial',expected_revision:1}});

    const removed = await request('DELETE', `${ownerPath}/${eventId}`, {expected_revision:2});
    expect(removed.statusCode).toBe(204);
    expect(requests.filter(({url})=>url.pathname==='/rest/v1/rpc/manage_system_event').at(-1)?.body).toMatchObject({p_action:'delete',p_system:systemId,p_event:eventId,p_payload:{expected_revision:2}});
  });

  it('rejects missing revisions on existing events without database writes',async()=>{
    role='owner';
    expect((await request('PUT',ownerPath+'/'+eventId,input)).statusCode).toBe(409);
    expect((await request('POST',ownerPath+'/'+eventId+'/start')).statusCode).toBe(409);
    expect((await request('DELETE',ownerPath+'/'+eventId)).statusCode).toBe(409);
    expect(requests.some(({url})=>url.pathname==='/rest/v1/rpc/manage_system_event')).toBe(false);
  });
  it('rejects empty titles and end times that do not follow the start before database writes', async () => {
    role = 'owner';
    expect((await request('POST', ownerPath, { ...input, title: '  ' })).statusCode).toBe(400);
    expect((await request('POST', ownerPath, { ...input, ends_at: startsAt })).statusCode).toBe(400);
    expect(requests.some(({ method, url }) => method === 'POST' && url.pathname === '/rest/v1/game_system_events')).toBe(false);
  });
});
