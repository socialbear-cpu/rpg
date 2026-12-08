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
 await admin.query(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','${owner}@test.invalid','{}'),('${player}','${player}@test.invalid','{}');INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES('${system}','phase5-race-${system}','Access race','${owner}');INSERT INTO public.friend_requests(requester_user_id,recipient_user_id,status) VALUES('${owner}','${player}','accepted');`);
 for(const c of[a,b])await c.query('SET ROLE authenticated');await actor(a,owner);await actor(b,player);
 await contend(rpc('manage_system_settings','access_save',null,{access_mode:'approval',expected_revision:1,confirm_cancel_pending:false}),`public.join_game_system_with_password('${system}',NULL)`,'ok','approval_required');
 await value(a,rpc('manage_system_settings','access_save',null,{access_mode:'public',expected_revision:2,confirm_cancel_pending:false}));
 await b.query(`CREATE FUNCTION pg_temp.attempt_entry() RETURNS JSONB LANGUAGE plpgsql AS $$ BEGIN INSERT INTO public.characters(user_id,game_system_id,character_name) VALUES('${player}','${system}','Bypass');RETURN jsonb_build_object('status','ok');EXCEPTION WHEN insufficient_privilege THEN RETURN jsonb_build_object('status','forbidden');END $$`);
 await contend(rpc('manage_system_settings','access_save',null,{access_mode:'invite_only',expected_revision:3,confirm_cancel_pending:false}),'pg_temp.attempt_entry()','ok','forbidden');
 let invited=await value(a,rpc('manage_system_settings','invite',null,{user_id:player}));assert.equal(invited.status,'ok');let row=invited.data.invitation;
 await contend(rpc('manage_system_settings','revoke_invite',row.id,{expected_revision:row.revision}),`public.respond_rpg_invitation('${row.id}','accept',NULL)`,'ok','conflict');
 invited=await value(a,rpc('manage_system_settings','invite',null,{user_id:player}));assert.equal(invited.status,'ok');row=invited.data.invitation;
 await actor(a,player);await actor(b,owner);await contend(`public.respond_rpg_invitation('${row.id}','accept',NULL)`,rpc('manage_system_settings','revoke_invite',row.id,{expected_revision:row.revision}),'accepted','conflict');
 assert.deepEqual((await admin.query('SELECT role,status FROM public.game_system_memberships WHERE game_system_id=$1 AND user_id=$2',[system,player])).rows,[{role:'user',status:'active'}]);

 console.log('PASS access mode, character admission and invitation revocation/acceptance serialize under the system lock');
 }finally{await Promise.allSettled([a.query('ROLLBACK'),b.query('ROLLBACK')]);try{await admin.query(`DELETE FROM public.rpg_invitations WHERE game_system_id='${system}';DELETE FROM public.game_system_memberships WHERE game_system_id='${system}';DELETE FROM public.game_systems WHERE id='${system}';DELETE FROM auth.users WHERE id IN('${owner}','${player}');`);}finally{await Promise.allSettled(clients.map(c=>c.end()));}}
