import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as auth from '../src/supabase-auth';

const userId='af900000-0000-4000-8000-000000000001';
const action={kind:'reactivate',userId};
const key='rpg.pending-account-action';
const jwt=(aal:string)=>`eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({sub:userId,aal,exp:Math.floor(Date.now()/1000)+3600,amr:[{method:'otp',timestamp:Math.floor(Date.now()/1000)-30}]})).toString('base64url')}.test`;
let location:{hash:string;pathname:string;search:string};
beforeEach(()=>{
 const entries=new Map<string,string>();
 vi.stubGlobal('localStorage',{getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,value:string)=>entries.set(key,value),removeItem:(key:string)=>entries.delete(key)});
 location={hash:'',pathname:'/account-settings',search:''};
 vi.stubGlobal('window',{location,history:{replaceState:()=>{location.hash='';}}});
 vi.stubGlobal('fetch',async(input:RequestInfo|URL)=>String(input).endsWith('/challenge')?Response.json({id:'challenge'}):Response.json({access_token:jwt('aal2'),expires_in:3600}));
});
afterEach(async()=>{await auth.signOut().catch(()=>{});vi.unstubAllGlobals();});

it('does not treat an older recent-email session as confirmation of a newly pending action',async()=>{
 await auth.signIn({email:'test@example.invalid',password:'password'});
 localStorage.setItem(key,JSON.stringify(action));
 expect(auth.consumeAccountConfirmation()).toBeNull();
});
it('carries one callback-bound confirmation through MFA and consumes it only once',async()=>{
 localStorage.setItem(key,JSON.stringify(action));
 location.hash=`#type=magiclink&access_token=${jwt('aal1')}`;
 auth.consumeAuthCallback();
 await auth.verifyTotp('factor','123456');
 expect(auth.consumeAccountConfirmation()).toEqual(action);
 expect(auth.consumeAccountConfirmation()).toBeNull();
});
it('does not confirm an action changed after its email callback',()=>{
 localStorage.setItem(key,JSON.stringify(action));
 location.hash=`#type=magiclink&access_token=${jwt('aal1')}`;
 auth.consumeAuthCallback();
 localStorage.setItem(key,JSON.stringify({kind:'delete',userId}));
 expect(auth.consumeAccountConfirmation()).toBeNull();
});
it('installs a signup callback for enrollment, clears its URL, and does not confirm an action',()=>{
 localStorage.setItem(key,JSON.stringify(action));
 location.hash=`#type=signup&access_token=${jwt('aal1')}&refresh_token=must-be-removed`;
 auth.consumeAuthCallback();
 expect(location.hash).toBe('');
 expect(auth.hasSession()).toBe(true);
 expect(auth.sessionRequiresMfa()).toBe(true);
 expect(auth.consumeAccountConfirmation()).toBeNull();
 expect(localStorage.getItem(key)).toBeNull();
});
it('preserves password recovery context while verifying MFA',async()=>{
 location.hash=`#type=recovery&access_token=${jwt('aal1')}`;
 auth.consumeAuthCallback();
 await auth.verifyTotp('factor','123456');
 expect(auth.hasRecoverySession()).toBe(true);
});
it('binds a deletion callback to the deletion screen and consumes it once after MFA',async()=>{
 const deletion={systemId:'system',systemName:'Local system',userId};
 localStorage.setItem('rpg.pending-system-deletion',JSON.stringify(deletion));
 localStorage.setItem(key,JSON.stringify(action));
 location.pathname='/';
 location.hash=`#type=magiclink&access_token=${jwt('aal1')}`;
 auth.consumeAuthCallback();
 await auth.verifyTotp('factor','123456');
 expect(auth.consumeSystemDeletionConfirmation()).toEqual(deletion);
 expect(auth.consumeSystemDeletionConfirmation()).toBeNull();
 expect(auth.consumeAccountConfirmation()).toBeNull();
});
