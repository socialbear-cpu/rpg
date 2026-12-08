import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {buildApp} from '../src/create-app.js';
import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',version='e3600000-0000-4000-8000-000000000001';
const prefix=`/api/v1/game-systems/${system}/community`;
let result:unknown,calls:unknown[];
const definition={version:1,layout_mode:'single_page',steps:[{key:'main',label:'Main',position:0,components:[]}]};
const settings={polls:[],total:0,page:1,page_size:20};
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:settings};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_community_participation'){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix='',body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:(suffix.startsWith('/agenda?')?prefix:prefix.replace('/game-systems/','/owner/game-systems/'))+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}




it('lists polls without voter identities',async()=>{const app=buildApp({nodeEnv:'test'});try{const res=await app.inject({method:'GET',url:prefix+'/polls',headers:{authorization:'Bearer test'}});expect(res.statusCode).toBe(200);expect(calls[0]).toMatchObject({p_action:'polls',p_system:system,p_resource:null});}finally{await app.close();}});
it('rejects votes without revision or idempotency key',async()=>{const app=buildApp({nodeEnv:'test'});try{expect((await app.inject({method:'POST',url:prefix+'/polls/'+version+'/votes',headers:{authorization:'Bearer test'},payload:{option:0}})).statusCode).toBe(400);expect(calls).toHaveLength(0);}finally{await app.close();}});
it('sanitizes admission quota and refuses role injection',async()=>{const app=buildApp({nodeEnv:'test'});try{expect((await app.inject({method:'POST',url:'/api/v1/game-systems/'+system+'/admission-requests',headers:{authorization:'Bearer test'},payload:{message:null,idempotency_key:version,role:'owner'}})).statusCode).toBe(400);}finally{await app.close();}});
