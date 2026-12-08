// Real PostgreSQL connections, strictly the local disposable test database.
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';import {setTimeout as delay} from 'node:timers/promises';
const source=process.env.RPG_TEST_PG_MODULE;if(!source)throw Error('Set RPG_TEST_PG_MODULE to the local test pg client.');
const module=await import(pathToFileURL(source).href),Client=module.default?.Client??module.Client;
const database=process.env.RPG_TEST_DATABASE??'rpg_phase4_tests';if(!/^rpg_phase4_tests(?:_[a-z0-9_]+)?$/.test(database))throw Error('Only disposable phase4 databases allowed');

const clients=Array.from({length:3},()=>new Client({host:'127.0.0.1',port:55439,user:'postgres',database}));const[admin,a,b]=clients;const[owner,player,other,system,hero,otherHero,event]=Array.from({length:7},randomUUID);let firstPid,secondPid;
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
try{
 for(const c of clients){await c.connect();await c.query("SET statement_timeout='12s';SET idle_in_transaction_session_timeout='30s'");}
 firstPid=(await a.query('SELECT pg_backend_pid() pid')).rows[0].pid;secondPid=(await b.query('SELECT pg_backend_pid() pid')).rows[0].pid;
 await admin.query(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','${owner}@test.invalid','{}'),('${player}','${player}@test.invalid','{}'),('${other}','${other}@test.invalid','{}');INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('${system}','event-race-${system}','Event race','${owner}');INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('${player}','${system}','user'),('${other}','${system}','user');INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('${hero}','${player}','${system}','Hero'),('${otherHero}','${other}','${system}','Other');INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,registration_enabled,capacity) VALUES('${event}','${system}','Last seat','2050-01-01T19:00Z','2050-01-01T21:00Z',true,1);`);
 for(const[c,user]of[[a,player],[b,other]]){await c.query('SET ROLE authenticated');await c.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);}
 const register=(character,key)=>`public.manage_event_participation('register','${system}','${event}','${JSON.stringify({character_id:character,idempotency_key:key})}')`;
 const key=randomUUID();await contend(register(hero,key),register(otherHero,randomUUID()),'ok','full');
 assert.equal(Number((await admin.query('SELECT count(*) n FROM private.system_event_registrations WHERE event_id=$1',[event])).rows[0].n),1);
 await b.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[player]);await contend(register(hero,key),register(hero,key),'ok','ok');
 assert.equal(Number((await admin.query('SELECT count(*) n FROM private.system_event_registrations WHERE event_id=$1',[event])).rows[0].n),1);
 console.log('PASS last seat and concurrent idempotent retries preserve one registration');
}finally{await Promise.allSettled([a.query('ROLLBACK'),b.query('ROLLBACK')]);try{await admin.query(`DELETE FROM private.system_event_registration_requests WHERE event_id='${event}';DELETE FROM private.system_event_registrations WHERE event_id='${event}';DELETE FROM public.game_system_events WHERE id='${event}';DELETE FROM public.characters WHERE game_system_id='${system}';DELETE FROM public.game_systems WHERE id='${system}';DELETE FROM auth.users WHERE id IN('${owner}','${player}','${other}');`);}finally{await Promise.allSettled(clients.map(c=>c.end()));}}
