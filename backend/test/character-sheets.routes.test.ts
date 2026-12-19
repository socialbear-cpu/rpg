import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {buildApp} from '../src/create-app.js';
import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',version='e3600000-0000-4000-8000-000000000001';
const prefix=`/api/v1/owner/game-systems/${system}/character-sheet`;
let result:unknown,calls:unknown[];
const definition={version:1,layout_mode:'single_page',steps:[{key:'main',label:'Main',position:0,components:[]}]};
const settings={definition,revision:1,published_id:version};
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:settings};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_character_sheet'){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix='',body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:prefix+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}

it('requires auth and reads scoped editorial draft',async()=>{expect((await request('GET','/draft',undefined,false)).statusCode).toBe(401);expect(calls).toHaveLength(0);expect((await request('GET','/draft')).json()).toEqual(settings);expect(calls[0]).toEqual({p_action:'draft',p_system:system,p_resource:null,p_payload:{}});});
it('requires revision and rejects extra or malformed values before RPC',async()=>{for(const body of [{definition},{definition,expected_revision:0},{definition,expected_revision:1,migrate:true}])expect((await request('PUT','/draft',body)).statusCode).toBe(400);expect(calls).toHaveLength(0);expect((await request('PUT','/draft',{definition,expected_revision:1})).statusCode).toBe(200);expect(calls[0]).toMatchObject({p_action:'save_draft',p_payload:{definition,expected_revision:1}});});
it('accepts combat duration and rejects mixed units and invalid counts before saving', async () => {
  const effect = { key: 'guard', label: 'Guarda', combat_duration: { unit: 'turn', count: 2 } };
  await expect(request('PUT', '/draft', { definition: { ...definition, effects: [effect] }, expected_revision: 1 }))
    .resolves.toMatchObject({ statusCode: 200 });
  for (const invalid of [
    { ...effect, duration_minutes: 2 },
    { ...effect, expires_on_event: 'event' },
    { ...effect, combat_duration: { unit: 'round', count: 101 } },
    { ...effect, combat_duration: { unit: 'round', count: 1.5 } },
  ]) {
    await expect(request('PUT', '/draft', { definition: { ...definition, effects: [invalid] }, expected_revision: 1 }))
      .resolves.toMatchObject({ statusCode: 400 });
  }
  expect(calls).toHaveLength(1);
});
it('publishes and restores only with revision and a scoped version ID',async()=>{expect((await request('POST','/publish',{expected_revision:1})).statusCode).toBe(200);expect((await request('POST','/versions/'+version+'/restore',{expected_revision:2})).statusCode).toBe(200);expect(calls[1]).toMatchObject({p_action:'restore',p_resource:version});expect((await request('POST','/versions/invalid/restore',{expected_revision:1})).statusCode).toBe(400);});
it.each([['forbidden',403],['not_found',404],['invalid_input',400],['conflict',409],['incompatible',409]] as const)('sanitizes %s',async(status,code)=>{result={status,error:'secret'};const r=await request('GET','/draft');expect(r.statusCode).toBe(code);expect(r.body).not.toContain('secret');});
it('fails closed on malformed successful data',async()=>{result={status:'ok',data:{definition:'secret'}};expect((await request('GET','/draft')).statusCode).toBe(500);});

it('returns structured incompatibility impact without database secrets',async()=>{const impact={compatible:false,existing_characters:1,issues:[{key:'strength',reason:'used_field_removed',character_id:'e5300000-0000-4000-8000-000000000001'}]};result={status:'incompatible',impact,secret:'hidden'};const response=await request('POST','/versions/'+version+'/restore',{expected_revision:1});expect(response.statusCode).toBe(409);expect(response.json().impact).toEqual(impact);expect(response.body).not.toContain('hidden');});
