import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withActiveAccount } from './fixtures/supabase-fetch.js';
import { buildApp } from '../src/create-app.js';

const systemId='a1000000-0000-4000-8000-000000000001', characterId='a2000000-0000-4000-8000-000000000001', tableId='a3000000-0000-4000-8000-000000000001';
const userId='a4000000-0000-4000-8000-000000000001';
const executionId='a5000000-0000-4000-8000-000000000001';
let result: Record<string, unknown>, calls: Record<string, unknown>[];
beforeEach(()=>{
  vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');
  calls=[];result={status:'ok',can_manage:true,tables:[],messages:[]};
  vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{
    const url=new URL(String(input));
    if(url.pathname==='/auth/v1/user')return Response.json({id:userId,aud:'authenticated',role:'authenticated',email:'voice@test.invalid',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
    if(url.pathname==='/rest/v1/rpc/voice_lobby'){calls.push(JSON.parse(String(init?.body)));return Response.json(result);}
    if(url.pathname==='/rest/v1/rpc/share_character_action_roll'){calls.push(JSON.parse(String(init?.body)));return Response.json(result);}
    throw Error(`Unexpected ${url}`);
  }));
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PATCH'|'DELETE',suffix='',payload?:unknown,token=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:`/api/v1/game-systems/${systemId}/characters/${characterId}/voice-lobby${suffix}`,headers:{...(token?{authorization:'Bearer test'}:{}),'content-type':'application/json'},...(payload===undefined?{}:{payload:JSON.stringify(payload)})});}finally{await app.close();}}
describe('voice-system lobby',()=>{
  it('loads system-scoped tables and one general chat',async()=>{const r=await request('GET');expect(r.statusCode).toBe(200);expect(r.json()).toEqual({can_manage:true,tables:[],messages:[]});expect(calls[0]).toEqual({p_action:'lobby',p_system:systemId,p_character:characterId,p_table:null,p_payload:{}});});
  it('requires authentication before touching the database',async()=>{expect((await request('GET','',undefined,false)).statusCode).toBe(401);expect(calls).toEqual([]);});
  it.each(['forbidden','invalid_character'] as const)('rejects %s lobby access',async(status)=>{result={status};expect((await request('GET')).statusCode).toBe(status==='forbidden'?403:404);});
  it('rejects empty table names and invalid capacities before RPC',async()=>{for(const payload of [{name:' ',max_players:4},{name:'Mesa',max_players:0},{name:'Mesa',max_players:2.5}])expect((await request('POST','/tables',payload)).statusCode).toBe(400);expect(calls).toEqual([]);});
  it('enforces database creation authorization for owners/moderators',async()=>{result={status:'forbidden'};expect((await request('POST','/tables',{name:'Mesa',max_players:4})).statusCode).toBe(403);expect(calls[0]?.p_action).toBe('create');});
  it('sends trimmed system messages without joining a table',async()=>{result={status:'ok',message:{id:tableId,character_id:characterId,character_name:'Ayla',content:'Olá',created_at:'2026-12-03T10:00:00Z'}};expect((await request('POST','/messages',{content:' Olá '})).statusCode).toBe(201);expect(calls[0]?.p_payload).toEqual({content:'Olá'});expect(calls[0]?.p_action).toBe('send_lobby');});
  it('does not admit a player when a table is full',async()=>{result={status:'room_full'};expect((await request('POST',`/tables/${tableId}/membership`,{})).statusCode).toBe(409);});
  it('rejects invalid map URLs and out-of-bounds token movement',async()=>{for(const payload of [{scene_image_url:'javascript:alert(1)'},{tokens:[{character_id:characterId,x:101,y:0}]}])expect((await request('PATCH',`/tables/${tableId}`,payload)).statusCode).toBe(400);expect(calls).toEqual([]);});
  it('rejects impossible dice before any mutation',async()=>{for(const payload of [{faces:7,quantity:1,modifier:0},{faces:20,quantity:0,modifier:0}])expect((await request('POST',`/tables/${tableId}/rolls`,payload)).statusCode).toBe(400);expect(calls).toEqual([]);});
  it('rejects malformed lobby responses',async()=>{result={status:'ok',tables:'invalid'};expect((await request('GET')).statusCode).toBe(500);});

  it('shares a receipt in a scoped table and rejects supplied chat text or dice', async () => {
    const path = `/tables/${tableId}/action-rolls`;
    expect((await request('POST', path, { request_id: executionId, total: 20 })).statusCode).toBe(400);
    expect((await request('POST', path, { request_id: executionId, content: '20' })).statusCode).toBe(400);
    expect((await request('POST', path, { request_id: executionId }, false)).statusCode).toBe(401);
    expect(calls).toEqual([]);
    result = { status: 'ok', data: { message_id: executionId } };
    const response = await request('POST', path, { request_id: executionId });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ message_id: executionId });
    expect(calls).toEqual([{ p_system: systemId, p_character: characterId, p_table: tableId, p_request: executionId }]);
  });
});
