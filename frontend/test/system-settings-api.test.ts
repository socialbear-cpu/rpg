import{it,expect,vi,afterEach}from'vitest';
import{getSystemAccessSettings,getSystemInvitations,createSystemInvitation,updateSystemInvitation,revokeSystemInvitation}from'../src/api/system-settings';
vi.mock('../src/supabase-auth',()=>({getValidAccessToken:async()=>'test'}));
afterEach(()=>vi.unstubAllGlobals());
it('consumes unwrapped HTTP settings and preserves invitation payloads and scoped writes',async()=>{
 const calls:Array<{url:string;body:unknown}>=[];const invitation={id:'i',status:'revoked',revoked_at:'2026-12-08T12:00:00+00:00',invitee_name:null};
 const access={access_mode:'approval',revision:2,pending_requests:3,password_configured:false};
 vi.stubGlobal('fetch',async(input:RequestInfo|URL,init?:RequestInit)=>{calls.push({url:String(input),body:init?.body?JSON.parse(String(init.body)):null});return Response.json(String(input).endsWith('/access')?access:init?.method?{invitation}:{invitations:[invitation],total:1,page:1,page_size:20});});
 expect(await getSystemAccessSettings('s')).toEqual(access);expect((await getSystemInvitations('s',{search:'Ana & Lua'})).invitations).toEqual([invitation]);
 expect(await createSystemInvitation('s','u',24)).toEqual({invitation});await updateSystemInvitation('s','i',2,48);await revokeSystemInvitation('s','i',3);
 expect(calls.map(c=>c.url)).toEqual(['/api/v1/owner/game-systems/s/settings/access','/api/v1/owner/game-systems/s/settings/invitations?search=Ana+%26+Lua','/api/v1/owner/game-systems/s/settings/invitations','/api/v1/owner/game-systems/s/settings/invitations/i','/api/v1/owner/game-systems/s/settings/invitations/i/revoke']);
 expect(calls.slice(2).map(c=>c.body)).toEqual([{user_id:'u',valid_for_hours:24},{expected_revision:2,valid_for_hours:48},{expected_revision:3}]);
});
it.each([400,403,404,409,500])('preserves HTTP %s and its safe error message for the UI',async status=>{
 vi.stubGlobal('fetch',async()=>Response.json({error:'Confira a configuração.'},{status}));
 await expect(getSystemAccessSettings('s')).rejects.toMatchObject({name:'ApiError',status,message:'Confira a configuração.'});
});
