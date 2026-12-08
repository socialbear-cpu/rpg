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
 await admin.query(`INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','${owner}@test.invalid','{}'),('${player}','${player}@test.invalid','{}');INSERT INTO public.game_systems(id,slug,name,owner_user_id,daily_login_rewards_enabled) VALUES('${system}','phase5-module-race-${system}','Module race','${owner}',true);INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('${player}','${system}','user');INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('${hero}','${player}','${system}','Hero');INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('${outsider}','${owner}','${system}','Owner hero');INSERT INTO public.items(id,game_system_id,slug,name) VALUES('${item}','${system}','race-item','Race item');INSERT INTO public.products(id,game_system_id,item_id) VALUES('${secondEvent}','${system}','${item}');INSERT INTO public.store_products(id,game_system_id,product_id,price,currency_code,stock_quantity,stock_remaining) VALUES('${poll}','${system}','${secondEvent}',1,'Coin',5,5);INSERT INTO public.daily_login_rewards(game_system_id,weekday,item_id,quantity,currency_amount) SELECT '${system}',n,NULL,0,1 FROM generate_series(1,7)n;UPDATE public.game_system_xp_sources SET award_amount=7,is_enabled=true WHERE game_system_id='${system}' AND source_type='daily_login';INSERT INTO public.game_system_events(id,game_system_id,title,starts_at,ends_at,registration_enabled,capacity) VALUES('${event}','${system}','Finish gate','2050-01-01T19:00Z','2050-01-01T21:00Z',true,2);INSERT INTO private.system_event_registrations(event_id,game_system_id,user_id,character_id,attendance) VALUES('${event}','${system}','${player}','${hero}','present');INSERT INTO private.system_event_reward_plans(event_id,game_system_id,plan) VALUES('${event}','${system}','{"item_id":null,"quantity":0,"currency_amount":2,"xp_source_id":null}');`);
 for(const c of[a,b])await c.query('SET ROLE authenticated');await actor(a,owner);await actor(b,player);
 await b.query(`CREATE FUNCTION pg_temp.claim_attempt() RETURNS JSONB LANGUAGE plpgsql AS $$ BEGIN RETURN public.claim_daily_login_reward('${system}','${hero}');EXCEPTION WHEN raise_exception THEN IF SQLERRM='SYSTEM_MODULE_DISABLED' THEN RETURN jsonb_build_object('status','disabled');ELSE RAISE;END IF;END $$`);
 const flags=(await value(a,`public.manage_system_modules('read','${system}','{}')`)).data.modules;
 const moduleCall=(modules,revision)=>`public.manage_system_modules('save','${system}','${JSON.stringify({modules,expected_revision:revision})}')`;
 await contend(moduleCall({...flags,daily_rewards:false},1),'pg_temp.claim_attempt()','ok','disabled');
 assert.equal(Number((await admin.query('SELECT count(*) n FROM public.daily_login_claims WHERE game_system_id=$1',[system])).rows[0].n),0);
 assert.equal(Number((await admin.query('SELECT balance FROM public.character_wallets WHERE character_id=$1',[hero])).rows[0].balance),0);
 assert.equal((await value(a,moduleCall(flags,2))).status,'ok');
 await actor(a,player);await actor(b,owner);await contend(`public.claim_daily_login_reward('${system}','${hero}')`,moduleCall({...flags,daily_rewards:false},3),'claimed','ok');
 assert.equal(Number((await admin.query('SELECT balance FROM public.character_wallets WHERE character_id=$1',[hero])).rows[0].balance),1);
 assert.equal(Number((await admin.query('SELECT sum(amount) amount FROM public.character_xp_ledger WHERE character_id=$1',[hero])).rows[0].amount),7);
 await actor(a,owner);assert.equal((await value(a,rpc('manage_system_event','start',event,{expected_revision:1}))).status,'ok');
 await contend(moduleCall({...flags,daily_rewards:false,events:false},4),rpc('manage_system_event','finish',event,{expected_revision:2}),'conflict','ok');
 assert.equal(Number((await admin.query('SELECT count(*) n FROM private.system_event_reward_grants WHERE event_id=$1',[event])).rows[0].n),1);
 assert.equal(Number((await admin.query('SELECT balance FROM public.character_wallets WHERE character_id=$1',[hero])).rows[0].balance),3);
 assert.equal((await value(a,moduleCall({...flags,daily_rewards:false,events:false},4))).status,'ok');

 await actor(a,owner);await actor(b,player);
 await b.query(`CREATE FUNCTION pg_temp.purchase_attempt() RETURNS JSONB LANGUAGE plpgsql AS $$ BEGIN RETURN public.purchase_store_product('${hero}','${poll}',1);EXCEPTION WHEN raise_exception THEN IF SQLERRM='SYSTEM_MODULE_DISABLED' THEN RETURN jsonb_build_object('status','disabled');ELSE RAISE;END IF;END $$`);
 await contend(moduleCall({...flags,daily_rewards:false,events:false,store:false},5),'pg_temp.purchase_attempt()','ok','disabled');
 assert.equal(Number((await admin.query('SELECT count(*) n FROM public.purchases WHERE game_system_id=$1',[system])).rows[0].n),0);
 assert.equal((await value(a,moduleCall({...flags,daily_rewards:false,events:false},6))).status,'ok');
 await actor(a,player);await actor(b,owner);await contend(`public.purchase_store_product('${hero}','${poll}',1)`,moduleCall({...flags,daily_rewards:false,events:false,store:false},7),'purchased','ok');
 assert.equal(Number((await admin.query('SELECT balance FROM public.character_wallets WHERE character_id=$1',[hero])).rows[0].balance),2);
 assert.equal(Number((await admin.query('SELECT stock_remaining FROM public.store_products WHERE id=$1',[poll])).rows[0].stock_remaining),4);
 await actor(a,owner);assert.equal((await value(a,moduleCall({...flags,daily_rewards:false,events:false},8))).status,'ok');
 await actor(a,player);const stack=(await admin.query('SELECT id FROM public.character_inventory WHERE character_id=$1 AND item_id=$2',[hero,item])).rows[0].id;const trade=await value(a,`public.create_trade_offer('${hero}','${outsider}','${JSON.stringify([{stack_id:stack,quantity:1}])}','[]')`);assert.equal(trade.status,'created');
 await actor(a,owner);await actor(b,owner);await contend(moduleCall({...flags,daily_rewards:false,events:false,trading:false},9),`public.respond_to_trade_offer('${trade.offer_id}','accept')`,'conflict','accepted');
 assert.equal(Number((await admin.query('SELECT quantity FROM public.character_inventory WHERE character_id=$1 AND item_id=$2',[outsider,item])).rows[0].quantity),1);
 assert.equal((await value(a,moduleCall({...flags,daily_rewards:false,events:false,trading:false},9))).status,'ok');

 console.log('PASS module changes serialize with claims and finalization, preserve awarded balances and block partial effects');
  }finally{await Promise.allSettled([a.query('ROLLBACK'),b.query('ROLLBACK')]);try{await admin.query(`DELETE FROM public.trade_offer_lines WHERE game_system_id='${system}';DELETE FROM public.trade_offers WHERE game_system_id='${system}';DELETE FROM public.purchase_items WHERE game_system_id='${system}';DELETE FROM public.purchases WHERE game_system_id='${system}';DELETE FROM private.store_purchase_requests WHERE game_system_id='${system}';DELETE FROM private.system_event_reward_grants WHERE game_system_id='${system}';DELETE FROM private.system_event_reward_plans WHERE game_system_id='${system}';DELETE FROM private.system_event_registrations WHERE game_system_id='${system}';DELETE FROM public.game_system_events WHERE game_system_id='${system}';DELETE FROM public.daily_login_claims WHERE game_system_id='${system}';DELETE FROM public.characters WHERE game_system_id='${system}';DELETE FROM public.game_systems WHERE id='${system}';DELETE FROM auth.users WHERE id IN('${owner}','${player}');`);}finally{await Promise.allSettled(clients.map(c=>c.end()));}}
