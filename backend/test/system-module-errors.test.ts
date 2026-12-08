import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {buildApp} from '../src/create-app.js';
import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',version='e3600000-0000-4000-8000-000000000001';
const prefix=`/api/v1/game-systems/${system}/events`;
let result:unknown,calls:unknown[];
const definition={version:1,layout_mode:'single_page',steps:[{key:'main',label:'Main',position:0,components:[]}]};
const settings={events:[],total:0,page:1,page_size:50};
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:settings};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_system_event'){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result,{status:400});}throw Error('Unexpected '+url.pathname);}));});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix='',body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:(suffix.startsWith('/agenda?')?prefix:prefix.replace('/game-systems/','/owner/game-systems/'))+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}


it('maps the database disabled-module error to a safe forbidden response',async()=>{result={code:'P0001',message:'SYSTEM_MODULE_DISABLED'};const response=await request('GET','/agenda?from=2026-12-01&to=2027-01-01&timezone=UTC');expect(response.statusCode).toBe(403);expect(response.json()).toEqual({error:'Esta funcionalidade está desativada neste sistema.'});});
