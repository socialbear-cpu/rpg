import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {buildApp} from '../src/create-app.js';
import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',version='e3600000-0000-4000-8000-000000000001';
const prefix=`/api/v1/game-systems/${system}/events`;
let result:unknown,calls:unknown[];
const definition={version:1,layout_mode:'single_page',steps:[{key:'main',label:'Main',position:0,components:[]}]};
const settings={registrations:[],total:0,page:1,page_size:20,registered_count:0,capacity:20};
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:settings};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(url.pathname==='/rest/v1/rpc/manage_event_participation'){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT',suffix='',body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:prefix+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}



it('reads participants scoped to event and account',async()=>{const app=buildApp({nodeEnv:'test'});try{const res=await app.inject({method:'GET',url:prefix+'/'+version+'/participants',headers:{authorization:'Bearer test'}});expect(res.statusCode).toBe(200);expect(calls[0]).toMatchObject({p_action:'participants',p_event:version,p_payload:{page:1,page_size:20}});}finally{await app.close();}});
it('rejects missing idempotency key before registration',async()=>{expect((await request('POST','/'+version+'/registrations',{character_id:version})).statusCode).toBe(400);expect(calls).toHaveLength(0);});
it('maps full capacity to a safe conflict',async()=>{result={status:'full',internal:'secret'};const app=buildApp({nodeEnv:'test'});try{const res=await app.inject({method:'POST',url:prefix+'/'+version+'/registrations',headers:{authorization:'Bearer test'},payload:{character_id:version,idempotency_key:version}});expect(res.statusCode).toBe(409);expect(res.body).not.toContain('secret');}finally{await app.close();}});

it('previews future occurrences with the revision seen by the editor',async()=>{result={status:'ok',data:{ready:true,occurrences:[]}};const app=buildApp({nodeEnv:'test'});try{const res=await app.inject({method:'POST',url:'/api/v1/owner/game-systems/'+system+'/events/'+version+'/series-future/preview',headers:{authorization:'Bearer test'},payload:{title:'Title',description:null,timezone:'America/New_York',local_starts_at:'2050-03-01T19:00',local_ends_at:'2050-03-01T21:00',location_id:null,registration_enabled:false,capacity:null,expected_revision:2,expected_series_revision:9,future_choices:{}}});expect(res.statusCode).toBe(200);expect(calls[0]).toMatchObject({p_action:'series_future_preview',p_payload:{expected_series_revision:9,future_choices:{}}});}finally{await app.close();}});
