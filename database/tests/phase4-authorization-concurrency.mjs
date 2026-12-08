// Real PostgreSQL connections, strictly the local disposable test database.
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';import {setTimeout as delay} from 'node:timers/promises';
const source=process.env.RPG_TEST_PG_MODULE;if(!source)throw Error('Set RPG_TEST_PG_MODULE to the local test pg client.');
const module=await import(pathToFileURL(source).href),Client=module.default?.Client??module.Client;
const database=process.env.RPG_TEST_DATABASE??'rpg_phase4_tests';if(!/^rpg_phase4_tests(?:_[a-z0-9_]+)?$/.test(database))throw Error('Only disposable phase4 databases allowed');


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
 await admin.query(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','${owner}@test.invalid','{}'),('${player}','${player}@test.invalid','{}'),('${outsider}','${outsider}@test.invalid','{}');INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('${system}','phase4-race-${system}','Phase4 race','${owner}');INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('${player}','${system}','user');INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('${hero}','${player}','${system}','Hero');INSERT INTO public.game_system_xp_sources(id,game_system_id,source_type,name,award_amount,is_enabled) VALUES('${xpSource}','${system}','custom','Event XP',7,true);INSERT INTO public.items(id,game_system_id,slug,name) VALUES('${item}','${system}','reward','Reward');INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,registration_enabled,capacity) VALUES('${event}','${system}','Finish race','2050-01-01T19:00Z','2050-01-01T21:00Z',true,1),('${secondEvent}','${system}','Sanction race','2050-01-02T19:00Z','2050-01-02T21:00Z',true,1);INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id,attendance) VALUES('${event}','${system}','${player}','${hero}','present');INSERT INTO private.system_event_reward_plans(event_id,game_system_id,plan) VALUES('${event}','${system}','${JSON.stringify({item_id:item,quantity:1,currency_amount:3,xp_source_id:xpSource})}');INSERT INTO private.community_polls(id,game_system_id,title,options,state,revision) VALUES('${poll}','${system}','Poll race','["A","B"]','open',2);`);
 for(const c of[a,b]){await c.query('SET ROLE authenticated');await actor(c,owner);}
 assert.equal((await value(a,rpc('manage_system_event','start',event,{expected_revision:1}))).status,'ok');

 if(process.argv.includes('--transfer')){
  const transfer=randomUUID();await admin.query('INSERT INTO public.system_owner_transfer_requests(id,game_system_id,requested_by,target_user_id) VALUES($1,$2,$3,$4)',[transfer,system,owner,player]);await actor(a,player);await actor(b,owner);await a.query("SELECT set_config('request.jwt.claims',jsonb_build_object('role','authenticated','aal','aal2','email','local@test.invalid','amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',floor(extract(epoch FROM now())))))::text,false)");
  await contend(`public.accept_system_owner_transfer('${transfer}')`,rpc('manage_system_event','cancel',event,{expected_revision:2}),'accepted','forbidden');
 }else{
  await contend(`public.manage_game_system_lifecycle('${system}','archive')`,rpc('manage_system_event','finish',event,{expected_revision:2}),'archived','forbidden');
  assert.equal(Number((await admin.query('SELECT count(*) n FROM private.system_event_reward_grants WHERE event_id=$1',[event])).rows[0].n),0);
 }
 console.log('PASS permissions and system activity are rechecked after waiting for the parent lock');
}finally{await Promise.allSettled([a.query('ROLLBACK'),b.query('ROLLBACK')]);try{await admin.query(`DELETE FROM private.system_admission_requests WHERE game_system_id='${system}';DELETE FROM private.community_votes WHERE game_system_id='${system}';DELETE FROM private.community_polls WHERE game_system_id='${system}';DELETE FROM private.system_event_reward_grants WHERE game_system_id='${system}';DELETE FROM private.system_event_reward_plans WHERE game_system_id='${system}';DELETE FROM private.system_event_registration_requests WHERE event_id IN('${event}','${secondEvent}');DELETE FROM private.system_event_registrations WHERE game_system_id='${system}';DELETE FROM public.game_system_events WHERE game_system_id='${system}';DELETE FROM public.characters WHERE game_system_id='${system}';DELETE FROM public.game_systems WHERE id='${system}';DELETE FROM auth.users WHERE id IN('${owner}','${player}','${outsider}');`);}finally{await Promise.allSettled(clients.map(c=>c.end()));}}
