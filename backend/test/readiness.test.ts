import { afterEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('reports readiness only when both Auth and the database respond',async()=>{
 vi.stubEnv('SUPABASE_URL','https://example.supabase.co');
 vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');
 let databaseReady=true;
 vi.stubGlobal('fetch',async(input:RequestInfo|URL)=>String(input).includes('/auth/v1/health')?Response.json({}):databaseReady?Response.json(true):new Response('',{status:503}));
 const app=buildApp({nodeEnv:'test'});
 try{
  expect((await app.inject('/readyz')).statusCode).toBe(200);
  databaseReady=false;
  const response=await app.inject('/readyz');
  expect(response.statusCode).toBe(503);
  expect(response.json()).toEqual({status:'unavailable'});
  expect((await app.inject('/healthz')).statusCode).toBe(200);
 }finally{await app.close();}
});
