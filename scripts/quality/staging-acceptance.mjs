import{readFileSync,writeFileSync}from'node:fs';import{performance}from'node:perf_hooks';
import{buildApp}from'../../backend/dist/create-app.js';
const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(config.environment!=='staging'||new URL(config.url).hostname!==`${config.projectRef}.supabase.co`||config.accounts.length!==2||config.accounts.some(a=>!a.email.startsWith('qa-quality-')||!a.email.endsWith('@example.invalid')))throw new Error('Expected two disposable staging accounts');
process.env.SUPABASE_URL=config.url;process.env.SUPABASE_PUBLISHABLE_KEY=config.key;
const app=buildApp({nodeEnv:'test',logger:false});const sessions=[];const checks=[],timings=[];let completed=false;
function check(name,ok){checks.push({name,passed:Boolean(ok)});if(!ok)throw new Error(name)}
async function inject(index,method,url,payload){const start=performance.now();const response=await app.inject({method,url,headers:{authorization:`Bearer ${sessions[index].access_token}`},...(payload===undefined?{}:{payload})});timings.push({route:url.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g,':id'),method,status:response.statusCode,ms:Math.round((performance.now()-start)*100)/100});return response}
try{
 for(const account of config.accounts){const response=await fetch(`${config.url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:config.key,'content-type':'application/json'},body:JSON.stringify({email:account.email,password:account.password})});const session=await response.json();check('real password login',response.ok&&session.user?.id===account.id);sessions.push(session)}
 check('anonymous API rejected',(await app.inject({method:'GET',url:'/api/v1/me/profile'})).statusCode===401);
 check('invalid token rejected',(await app.inject({method:'GET',url:'/api/v1/me/profile',headers:{authorization:'Bearer invalid-quality-token'}})).statusCode===401);
 for(let i=0;i<2;i++){const profile=await inject(i,'GET','/api/v1/me/profile');check('own profile through real Auth and database',profile.statusCode===200&&profile.json().user_id===config.accounts[i].id)}
 const isolated=await fetch(`${config.url}/rest/v1/user_profiles?select=user_id&user_id=eq.${config.accounts[1].id}`,{headers:{apikey:config.key,authorization:`Bearer ${sessions[0].access_token}`}});check('RLS hides other private profile',isolated.ok&&(await isolated.json()).length===0);
 const created=await inject(0,'POST','/api/v1/social-groups',{name:'Disposable quality group',user_ids:[config.accounts[1].id]});check('create synthetic group',created.statusCode===201);const groupId=created.json().group.id;
 const denied=await inject(1,'PATCH',`/api/v1/social-groups/${groupId}`,{name:'Not allowed'});check('nonowner group administration rejected',denied.statusCode===403);
 const sent=await inject(1,'POST',`/api/v1/social-groups/${groupId}/messages`,{content:'Synthetic acceptance message'});check('group message with real membership',sent.statusCode===201);
 const read=await inject(0,'GET',`/api/v1/social-groups/${groupId}`);check('owner sees synthetic message',read.statusCode===200&&read.json().messages.some(m=>m.content==='Synthetic acceptance message'));
 check('malformed message rejected',(await inject(0,'POST',`/api/v1/direct-messages/${config.accounts[1].id}`,{content:'',sender_user_id:config.accounts[1].id})).statusCode===400);
 const dm=await inject(0,'POST',`/api/v1/direct-messages/${config.accounts[1].id}`,{content:'Synthetic direct message'});check('direct message contract',dm.statusCode===201);
 check('recipient can read direct message',(await inject(1,'GET',`/api/v1/direct-messages/${config.accounts[0].id}`)).json().messages.some(m=>m.content==='Synthetic direct message'));
 completed=true;
}finally{
 for(const session of sessions)await fetch(`${config.url}/auth/v1/logout?scope=local`,{method:'POST',headers:{apikey:config.key,authorization:`Bearer ${session.access_token}`}}).catch(()=>{});
 await app.close();writeFileSync(process.argv[3],JSON.stringify({environment:'existing staging',checks,timings,passed:completed&&checks.length>0&&checks.every(c=>c.passed),cleanup:'Disposable identities and all linked fixtures must be removed by the operator after this run'},null,2));
}
console.log(JSON.stringify({passed:checks.every(c=>c.passed),checks:checks.length}));
