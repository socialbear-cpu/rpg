import{beforeEach,afterEach,it,expect,vi}from'vitest';import{buildApp}from'../src/create-app.js';import{withActiveAccount}from'./fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',invite='e3600000-0000-4000-8000-000000000001',path='/api/v1/owner/game-systems/'+system+'/settings';let result:unknown,calls:unknown[];
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:{entries:[],total:0,page:1,page_size:20}};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_system_audit'){calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix:string,payload?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:path+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(payload===undefined?{}:{'content-type':'application/json'})},...(payload===undefined?{}:{payload:JSON.stringify(payload)})});}finally{await app.close();}}

it('reads paginated audit with validated scope',async()=>{const res=await request('GET','/audit?page=2&action=save_access');expect(res.statusCode).toBe(200);expect(res.json()).toMatchObject({entries:[],page:1});expect(calls[0]).toEqual({p_system:system,p_query:{page:2,page_size:20,action:'save_access'}});});
it('rejects unbounded and unknown queries before SQL',async()=>{expect((await request('GET','/audit?page_size=101')).statusCode).toBe(400);expect((await request('GET','/audit?token=secret')).statusCode).toBe(400);expect(calls).toHaveLength(0);});
it('protects sensitive audit and sanitizes errors',async()=>{result={status:'forbidden',secret:'marker'};const res=await request('GET','/audit');expect(res.statusCode).toBe(403);expect(res.body).not.toContain('marker');});

it('filters modern audit entries by target account, resource type and dotted action', async () => {
  const subject = 'e3100000-0000-4000-8000-000000000002';
  const entry = {
    id: '42', actor_user_id: null, actor_name: null, subject_user_id: subject, occurred_at: '2026-12-19T12:00:00Z',
    action: 'edit_character_field', resource_type: 'character', resource_id: system, format_version: 1,
    changes: { before: { revision: 1 }, after: { revision: 2, field_key: 'keeper_note' }, fields_changed: ['revision', 'field_key'] },
  };
  result = { status: 'ok', data: { entries: [entry], total: 1, page: 1, page_size: 20 } };
  const response = await request('GET', '/audit?resource_type=character&subject_user_id=' + subject);
  expect(response.statusCode).toBe(200);
  expect(response.json().entries).toEqual([entry]);
  expect(calls[0]).toEqual({ p_system: system, p_query: { page: 1, page_size: 20, resource_type: 'character', subject_user_id: subject } });
  expect((await request('GET', '/audit?resource_type=currency&action=currency.currency')).statusCode).toBe(200);
  expect((await request('GET', '/audit?action=currency..currency')).statusCode).toBe(400);
});
