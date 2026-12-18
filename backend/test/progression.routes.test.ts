import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {buildApp} from '../src/create-app.js';
import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e3200000-0000-4000-8000-000000000001',version='e3600000-0000-4000-8000-000000000001';
const prefix=`/api/v1/owner/game-systems/${system}/progression`;
let result:unknown,calls:unknown[];
const settings={active_version:{id:version,revision:1,rule:{mode:'linear',cost:100},created_at:'2026-12-07T12:00:00Z'},existing_characters:2};
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');calls=[];result={status:'ok',data:settings};vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const url=new URL(String(input));if(url.pathname==='/auth/v1/user')return Response.json({id:'e3100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(['/rest/v1/rpc/system_progression','/rest/v1/rpc/character_progression_events'].includes(url.pathname)){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+url.pathname);}));});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST',suffix='',body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:prefix+suffix,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}
it('requires authentication and reads only the scoped version',async()=>{expect((await request('GET','',undefined,false)).statusCode).toBe(401);expect(calls).toHaveLength(0);const r=await request('GET');expect(r.statusCode).toBe(200);expect(r.json()).toEqual(settings);expect(calls).toEqual([{p_action:'settings',p_system:system,p_payload:{}}]);});
it('previews without publishing and validates the whole payload',async()=>{result={status:'ok',data:{values:{level:3,xp_in_level:50,xp_to_next_level:50},levels:[{level:1,total_xp:0}],preserved_characters:2}};expect((await request('POST','/preview',{rule:{mode:'linear',cost:100},sample_xp:250})).statusCode).toBe(200);expect(calls).toEqual([{p_action:'preview',p_system:system,p_payload:{rule:{mode:'linear',cost:100},sample_xp:250}}]);for(const body of [{rule:{mode:'custom',thresholds:[0,2,2]},sample_xp:0},{rule:{mode:'linear',cost:0},sample_xp:0},{rule:{mode:'linear',cost:1},sample_xp:-1}])expect((await request('POST','/preview',body)).statusCode).toBe(400);expect(calls).toHaveLength(1);});
it('publishes only for new characters with an expected revision',async()=>{expect((await request('POST','/publish',{rule:{mode:'linear',cost:200},expected_revision:1,application:'new_characters'})).statusCode).toBe(200);expect((calls[0] as {p_action:string}).p_action).toBe('publish');expect((await request('POST','/publish',{rule:{mode:'linear',cost:200},expected_revision:1,application:'all_characters'})).statusCode).toBe(400);});
it.each([['forbidden',403],['not_found',404],['invalid_input',400],['conflict',409]] as const)('sanitizes %s without leaking database details',async(status,code)=>{result={status,error:'secret'};const r=await request('GET');expect(r.statusCode).toBe(code);expect(r.body).not.toContain('secret');});
it('fails closed on malformed successful data',async()=>{result={status:'ok',data:{active_version:'secret'}};expect((await request('GET')).statusCode).toBe(500);});
it('forwards a stable credit receipt and rejects client-supplied rewards',async()=>{
 const command={character_id:version,source_id:system,request_id:version};
 result={status:'ok',data:{amount:50}};
 expect((await request('POST','/credits',{...command,amount:99})).statusCode).toBe(400);
 expect(calls).toHaveLength(0);
 expect((await request('POST','/credits',command)).json()).toEqual({amount:50});
 expect((await request('POST','/credits',command)).json()).toEqual({amount:50});
 expect(calls).toEqual(Array.from({length:2},()=>({p_action:'credit',p_system:system,p_character:version,
  p_payload:{source_id:system,request_id:version}})));
 result={status:'formula_error'};
 expect((await request('POST',`/milestone-reviews/${version}/story`,{decision:'granted'})).statusCode).toBe(422);
});
