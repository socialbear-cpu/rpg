import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {buildApp} from '../src/create-app.js';
import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',version='e3600000-0000-4000-8000-000000000001';
const prefix=`/api/v1/game-systems/${system}/events`;
let result:unknown,calls:unknown[];
const definition={version:1,layout_mode:'single_page',steps:[{key:'main',label:'Main',position:0,components:[]}]};
const settings={event_revision:1,editable:true,plan:{item_id:null,quantity:0,currency_amount:0,xp_source_id:null},snapshot:null,grants:0};
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:settings};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_event_rewards'){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix='',body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:(suffix.startsWith('/agenda?')?prefix:prefix.replace('/game-systems/','/owner/game-systems/'))+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}



it('reads reward plan through a scoped RPC',async()=>{const response=await request('GET','/'+version+'/rewards');expect(response.statusCode).toBe(200);expect(calls[0]).toMatchObject({p_action:'get',p_event:version,p_system:system});});
it('rejects negative or fractional quantities before SQL',async()=>{const body={item_id:null,quantity:0,currency_amount:0,xp_source_id:null,expected_revision:1};for(const patch of[{currency_amount:-1},{quantity:1.5},{quantity:2},{currency_amount:0.001}])expect((await request('PUT','/'+version+'/rewards',{...body,...patch})).statusCode).toBe(400);expect(calls).toHaveLength(0);});
it('keeps the revision conflict sanitized',async()=>{result={status:'conflict',secret:'private'};const response=await request('PUT','/'+version+'/rewards',{item_id:null,quantity:0,currency_amount:0,xp_source_id:null,expected_revision:1});expect(response.statusCode).toBe(409);expect(response.body).not.toContain('private');});
