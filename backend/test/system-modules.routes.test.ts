import{beforeEach,afterEach,it,expect,vi}from'vitest';import{buildApp}from'../src/create-app.js';import{withActiveAccount}from'./fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',invite='e3600000-0000-4000-8000-000000000001',path='/api/v1/owner/game-systems/'+system+'/settings';let result:unknown,calls:unknown[];
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:{modules:{inventory:true,economy:true,store:true,trading:true,experience:true,daily_rewards:true,events:true,community:true},revision:1,blocked:false,reasons:[],counts:{pending_trades:0,active_events:0}}};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_system_modules'){calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix:string,payload?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:path+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(payload===undefined?{}:{'content-type':'application/json'})},...(payload===undefined?{}:{payload:JSON.stringify(payload)})});}finally{await app.close();}}

it('reads a scoped module matrix',async()=>{const res=await request('GET','/modules');expect(res.statusCode).toBe(200);expect(res.json()).toMatchObject({revision:1,modules:{events:true}});expect(calls[0]).toEqual({p_action:'read',p_system:system,p_payload:{}});});
it('rejects essential and unknown flags before SQL',async()=>{expect((await request('PUT','/modules',{modules:{localities:false},expected_revision:1})).statusCode).toBe(400);expect(calls).toHaveLength(0);});
it('preserves dependency conflict semantics',async()=>{result={status:'conflict',secret:'marker'};const res=await request('PUT','/modules',{modules:{inventory:false,economy:true,store:true,trading:true,experience:true,daily_rewards:true,events:true,community:true},expected_revision:1});expect(res.statusCode).toBe(409);expect(res.body).not.toContain('marker');});

it('accepts the expanded flags and exposes scoped reasons from a conflicting save', async () => {
  const modules = {
    inventory: true, economy: true, store: true, trading: true, experience: true, daily_rewards: true, events: true, community: true,
    resources: true, abilities: true, effects: true, combat: false, npcs: false, missions: false,
  };
  const preview = { blocked: true, reasons: ['Encerre os encontros abertos.'],
    counts: { pending_trades: 0, active_events: 0, active_encounters: 1, active_npcs: 2, active_missions: 1 } };
  result = { status: 'ok', data: { modules, revision: 1, ...preview } };
  expect((await request('POST', '/modules/preview', { modules, expected_revision: 1 })).json())
    .toEqual({ modules, revision: 1, ...preview });
  expect(calls[0]).toEqual({ p_action: 'preview', p_system: system, p_payload: { modules, expected_revision: 1 } });

  result = { status: 'conflict', data: preview, secret: 'marker' };
  const blocked = await request('PUT', '/modules', { modules, expected_revision: 1 });
  expect(blocked.statusCode).toBe(409);
  expect(blocked.json()).toMatchObject({ preview });
  expect(blocked.body).not.toContain('marker');
});
