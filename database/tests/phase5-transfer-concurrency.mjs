// Real PostgreSQL connections, strictly the local disposable test database.
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';import {setTimeout as delay} from 'node:timers/promises';
const source=process.env.RPG_TEST_PG_MODULE;if(!source)throw Error('Set RPG_TEST_PG_MODULE to the local test pg client.');
const module=await import(pathToFileURL(source).href),Client=module.default?.Client??module.Client;
const database=process.env.RPG_TEST_DATABASE??'rpg_phase5_tests';if(!/^rpg_phase5_tests(?:_[a-z0-9_]+)?$/.test(database))throw Error('Only disposable phase5 databases allowed');


const clients=Array.from({length:3},()=>new Client({host:'127.0.0.1',port:55439,user:'postgres',database}));const[admin,a,b]=clients;const[owner,player,outsider,system,hero,event,secondEvent,poll,xpSource,item]=Array.from({length:10},randomUUID);let firstPid,secondPid;
async function contend(firstSql,secondSql,firstStatus,secondStatus){
 await a.query('BEGIN');await b.query('BEGIN');
 const first=(await a.query('SELECT '+firstSql+' value')).rows[0].value;assert.equal(first.status,firstStatus);
 let settled=false;const pending=b.query('SELECT '+secondSql+' value');pending.then(()=>{settled=true;},()=>{settled=true;});
 let blocked=false;const deadline=Date.now()+8000;
 while(!settled&&Date.now()<deadline){if((await admin.query('SELECT $1::int = ANY(pg_blocking_pids($2::int)) blocked',[firstPid,secondPid])).rows[0].blocked){blocked=true;break;}await delay(20);}
 assert(blocked,'Second request must actually wait on the first transaction');
 await a.query('COMMIT');const second=(await pending).rows[0].value;assert.equal(second.status,secondStatus);await b.query('COMMIT');
 console.log('PASS real contention '+firstStatus+'/'+secondStatus);return{first,second};
}
async function actor(c,user){await c.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);}
const rpc=(fn,action,resource,payload)=>`public.${fn}('${action}','${system}',${resource?"'"+resource+"'":'NULL'},'${JSON.stringify(payload)}'::jsonb)`;
async function value(c,sql){return(await c.query('SELECT '+sql+' value')).rows[0].value;}
try{
 for(const c of clients){await c.connect();await c.query("SET statement_timeout='15s';SET idle_in_transaction_session_timeout='30s'");}
 firstPid=(await a.query('SELECT pg_backend_pid() pid')).rows[0].pid;secondPid=(await b.query('SELECT pg_backend_pid() pid')).rows[0].pid;
 await admin.query(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','${owner}@test.invalid','{}'),('${player}','${player}@test.invalid','{}');INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('${system}','phase5-transfer-race-${system}','Transfer race','${owner}');INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('${player}','${system}','user');`);
 for(const c of[a,b])await c.query('SET ROLE authenticated');
 async function email(c,user){await actor(c,user);await c.query("SELECT set_config('request.jwt.claims',jsonb_build_object('sub',$1::text,'email','fixture@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch FROM now())::bigint)))::text,false)",[user]);}
 const request=`public.request_my_system_owner_transfer('${system}','${player}')`;
 await email(a,owner);await email(b,owner);const created=await contend(request,request,'created','already_pending');const id=created.first.transfer_id;
 await email(b,player);await contend(rpc('system_administration','set_member_status',player,{status:'removed'}),`public.accept_system_owner_transfer('${id}')`,'ok','invalid_member');
 await value(a,rpc('system_administration','set_member_status',player,{status:'active'}));
 await email(a,player);await email(b,player);await contend(`public.accept_system_owner_transfer('${id}')`,`public.accept_system_owner_transfer('${id}')`,'accepted','not_found');
 assert.deepEqual((await admin.query('SELECT user_id,role,status FROM public.game_system_memberships WHERE game_system_id=$1 AND role=$2',[system,'owner'])).rows,[{user_id:player,role:'owner',status:'active'}]);
 console.log('PASS ownership request/request, removal/accept and accept/accept serialize with one owner');
 }finally{await Promise.allSettled([a.query('ROLLBACK'),b.query('ROLLBACK')]);try{await admin.query(`DELETE FROM public.system_owner_transfer_requests WHERE game_system_id='${system}';DELETE FROM public.rpg_invitations WHERE game_system_id='${system}';DELETE FROM public.game_system_memberships WHERE game_system_id='${system}';DELETE FROM public.game_systems WHERE id='${system}';DELETE FROM auth.users WHERE id IN('${owner}','${player}');`);}finally{await Promise.allSettled(clients.map(c=>c.end()));}}
