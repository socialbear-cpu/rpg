import { afterEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it('propagates a database quota as 429 instead of a generic repository error', async () => {
  vi.stubEnv('SUPABASE_URL','https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');
  vi.stubGlobal('fetch',async (input: RequestInfo | URL) => {
    const path=new URL(String(input)).pathname;
    if(path.endsWith('/auth/v1/user')) return Response.json({ id:'af100000-0000-4000-8000-000000000001' });
    if(path.endsWith('/get_my_security_status')) return Response.json({ is_active:true, aal:'aal2', mfa_required:true });
    return Response.json({ code:'PT429', message:'Too many operations' },{status:429,headers:{'Retry-After':'60'}});
  });
  const app=buildApp({nodeEnv:'test'});
  try {
    const response=await app.inject({method:'POST',url:'/api/v1/direct-messages/af100000-0000-4000-8000-000000000002',headers:{authorization:'Bearer test-token'},payload:{content:'Message'}});
    expect(response.statusCode).toBe(429);
    expect(response.headers['retry-after']).toBe('60');
  } finally {await app.close();}
});
