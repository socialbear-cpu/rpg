import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withActiveAccount } from './fixtures/supabase-fetch.js';
import { buildApp } from '../src/create-app.js';
const systemId = 'a1000000-0000-4000-8000-000000000001';
const roomId = 'a3000000-0000-4000-8000-000000000001';
const userId = 'a4000000-0000-4000-8000-000000000001';
const prefix = `/api/v1/owner/game-systems/${systemId}/administration`;
let result: unknown; let calls: Record<string, unknown>[]; let signed: number; let rpcError: boolean;
let app: ReturnType<typeof buildApp>;
const input = { name: 'Bosque', description: null, kind: 'locality', featured: false, sort_order: 0, is_visible: true, image_path: null, max_players: null, roles: [], users: [] };
beforeEach(() => {
 vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co'); vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
 result = { status: 'ok', data: { members: [], total: 0, page: 1, page_size: 20 } }; calls = []; signed = 0; rpcError = false;
 vi.stubGlobal('fetch', withActiveAccount(async (source, init) => {
  const url = new URL(String(source));
  if (url.pathname === '/auth/v1/user') return Response.json({ id: userId, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
  if (url.pathname === '/rest/v1/rpc/system_administration') { calls.push(JSON.parse(String(init?.body))); expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test'); return rpcError ? Response.json({ message: 'secret DB error' }, { status: 500 }) : Response.json(result); }
  if (url.pathname.startsWith('/storage/v1/object/sign/system-locality-images/')) { expect(JSON.parse(String(init?.body))).toMatchObject({expiresIn:60}); signed++; return Response.json({ signedURL: '/object/sign/system-locality-images/image?token=test' }); }
  throw Error(`Unexpected ${url}`);
 }));
 app = buildApp({ nodeEnv: 'test' });
});
afterEach(async () => {
 try { await app.close(); }
 finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});
async function request(method: 'GET'|'POST'|'PUT', suffix: string, payload?: unknown, token = true, fullUrl?: string) {
 return app.inject({ method, url: fullUrl ?? prefix + suffix, headers: { ...(token ? { authorization: 'Bearer test' } : {}), ...(payload === undefined ? {} : { 'content-type': 'application/json' }) }, ...(payload === undefined ? {} : { payload: JSON.stringify(payload) }) });
}
describe('system administration', () => {
 it('scopes shared moderator permissions and rejects unauthorized grants', async () => {
  const body = { revision: 0, permissions: ['edit', 'archive'] };
  for (const permissions of [['delete'], ['edit', 'edit']]) {
   expect((await request('PUT', '/moderation', { ...body, permissions })).statusCode).toBe(400);
  }
  expect(calls).toEqual([]);
  result = { status: 'forbidden' };
  expect((await request('PUT', '/moderation', body)).statusCode).toBe(403);
  const saved = { ...body, revision: 1 };
  result = { status: 'ok', data: saved };
  expect((await request('PUT', '/moderation', body)).json()).toEqual(saved);
  expect(calls.at(-1)).toMatchObject({ p_action: 'save_moderation', p_payload: body });
 });
 it('requires token before RPC access', async () => { expect((await request('GET', '/members', undefined, false)).statusCode).toBe(401); expect(calls).toEqual([]); });
 it('returns direct validated page and sends filters with defaults', async () => {
  const response = await request('GET', '/members?query=%20Ayla%20&role=mod&member_status=suspended');
  expect(response.statusCode).toBe(200); expect(response.json()).toEqual((result as { data: unknown }).data);
  expect(calls[0]).toEqual({ p_action: 'members', p_system: systemId, p_resource: null, p_payload: { query: 'Ayla', role: 'mod', member_status: 'suspended', page: 1, page_size: 20 } });
 });
 it.each([['forbidden',403],['not_found',404],['invalid_input',400],['conflict',409]] as const)('sanitizes RPC %s', async (status, code) => { result = { status, error: 'secret' }; const response = await request('GET', '/members'); expect(response.statusCode).toBe(code); expect(response.body).not.toContain('secret'); });
 it('validates IDs, pagination, unknown properties and roles before RPC', async () => {
  for (const suffix of ['/members?page=0','/members?page_size=101','/members?role=admin','/members?extra=x', '/members?query='+'x'.repeat(81),'/locations/not-a-uuid']) expect((await request('GET', suffix)).statusCode).toBe(400);
  expect((await request('GET','/members',undefined,true,prefix.replace(systemId,'invalid')+'/members')).statusCode).toBe(400);
  expect((await request('PUT', `/members/${userId}/role`, { role: 'owner' })).statusCode).toBe(400);
  expect((await request('POST', '/locations', { ...input, roles: [{role:'admin',view:true,enter:true,write:true}] })).statusCode).toBe(400);
  expect((await request('POST', '/locations', { ...input, unexpected: true })).statusCode).toBe(400);
  expect(calls).toEqual([]);
 });
 it('passes system and resource independently for every mutation', async () => {
  result = { status: 'ok', data: { status: 'ok', location_id: roomId } };
  for (const [method,suffix,action,body,resource] of [
   ['POST','/locations','save_location',input,null],['PUT',`/locations/${roomId}`,'save_location',input,roomId],
   ['PUT','/locations/order','reorder_locations',{ids:[roomId]},null],
   ...['archive','restore','delete'].map(action=>['POST',`/locations/${roomId}/${action}`,`${action}_location`,{},roomId]),
   ['POST',`/locations/${roomId}/participants/remove`,'remove_participant',{user_id:userId},roomId],
   ['PUT',`/members/${userId}/status`,'set_member_status',{status:'suspended'},userId],
   ['PUT',`/members/${userId}/role`,'set_member_role',{role:'mod'},userId],
  ] as const) {
   const response = await request(method as 'POST'|'PUT',suffix as string,body); expect(response.statusCode).toBe(200);
   expect(calls.at(-1)).toEqual({p_action:action,p_system:systemId,p_resource:resource,p_payload:body});
  }
 });
 it('supports overview, activity, locations and detail without GET body', async () => {
  const location = {id:roomId,...input,status:'active',player_count:0}; const {roles,users,...wireLocation}=location;
  for (const [suffix,action,data,resource,payload] of [
   ['/overview','overview',{counts:{members:0,characters:0,localities:0},upcoming_events:[],activities:[],pending_configuration:[]},null,{}],
   [`/activity?user_id=${userId}`,'activity',{activities:[]},userId,{}],
   ['/locations?kind=voice&location_status=archived&availability=full&page=2&page_size=10','locations',{locations:[],total:0,page:2,page_size:10},null,{kind:'voice',location_status:'archived',availability:'full',page:2,page_size:10}],
   [`/locations/${roomId}`,'location',{location:wireLocation,settings:{max_players:null,roles,users},members:[],participants:[]},roomId,{}],
  ] as const) { result={status:'ok',data}; expect((await request('GET',suffix)).statusCode).toBe(200); expect(calls.at(-1)).toEqual({p_action:action,p_system:systemId,p_resource:resource,p_payload:payload}); }
 });
 it('fails closed on transport errors and malformed successful data', async () => {
  result={status:'ok',data:{members:'secret'}}; expect((await request('GET','/members')).statusCode).toBe(500);
  rpcError=true; const response=await request('GET','/members'); expect(response.statusCode).toBe(500); expect(response.body).not.toContain('secret');
 });
 it('does not sign images outside the authorized system or with invalid RPC output', async () => {
  const url=`/api/v1/game-systems/${systemId}/localities/${roomId}/image`;
  for(const data of [{image_path:`${userId}/${roomId}/${userId}.png`},{image_path:`${systemId}/${userId}/${userId}.png`},{image_path:'https://secret.invalid/image.png'}]) {
   result={status:'ok',data}; expect((await request('GET','',undefined,true,url)).statusCode).toBe(500);
  }
  expect(signed).toBe(0);
 });
 it('rejects malformed permission output and duplicate or cross-system input', async () => {
  const malformed={location:{id:roomId,...input,status:'active',player_count:0},settings:{max_players:null,roles:[{role:'admin',view:true,enter:true,write:true}],users:[]},participants:[]};
  result={status:'ok',data:malformed}; expect((await request('GET',`/locations/${roomId}`)).statusCode).toBe(500);
  const count=calls.length;
  for(const payload of [{...input,image_path:`${userId}/${roomId}/${userId}.png`},{...input,roles:[{role:'user',view:true,enter:true,write:true},{role:'user',view:true,enter:true,write:true}]}]) expect((await request('PUT',`/locations/${roomId}`,payload)).statusCode).toBe(400);
  expect((await request('PUT','/locations/order',{ids:[roomId,roomId]})).statusCode).toBe(400); expect(calls.length).toBe(count);
 });
 it('authorizes private images before signing with user client', async () => {
  const url=`/api/v1/game-systems/${systemId}/localities/${roomId}/image`;
  result={status:'forbidden'}; expect((await request('GET','',undefined,true,url)).statusCode).toBe(403); expect(signed).toBe(0);
  result={status:'ok',data:{image_path:`${systemId}/${roomId}/${userId}.png`}}; expect((await request('GET','',undefined,true,url)).json().url).toContain('token=test'); expect(signed).toBe(1);
  result={status:'ok',data:{image_path:null}}; expect((await request('GET','',undefined,true,url)).json()).toEqual({url:null}); expect(signed).toBe(1);
 });
});
