// Real PostgreSQL connections, strictly the local disposable test database.
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';import {setTimeout as delay} from 'node:timers/promises';
const source=process.env.RPG_TEST_PG_MODULE;if(!source)throw Error('Set RPG_TEST_PG_MODULE to the local test pg client.');
const module=await import(pathToFileURL(source).href),Client=module.default?.Client??module.Client;
const database=process.env.RPG_TEST_DATABASE??'rpg_phase3_tests';if(!/^rpg_phase3_tests(?:_[a-z0-9_]+)?$/.test(database))throw Error('Only disposable phase3 databases allowed');
const clients=Array.from({length:3},()=>new Client({host:'127.0.0.1',port:55439,user:'postgres',database}));
const [admin,a,b]=clients,[owner,player,other,system,hero,otherHero]=Array.from({length:6},randomUUID);
const products=Array.from({length:3},()=>({item:randomUUID(),product:randomUUID(),offer:randomUUID()}));
let firstPid,secondPid,trigger=false;
async function state(){return (await admin.query(`SELECT jsonb_build_object('balance',(SELECT balance FROM public.character_wallets WHERE character_id='${hero}'),'purchases',(SELECT count(*) FROM public.purchases WHERE game_system_id='${system}'),'stock',(SELECT stock_remaining FROM public.store_products WHERE id='${products[0].offer}')) value`)).rows[0].value;}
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
 await admin.query(`BEGIN;INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${owner}','${owner}@test.invalid','{}'),('${player}','${player}@test.invalid','{}'),('${other}','${other}@test.invalid','{}');
 INSERT INTO public.game_systems(id,slug,name,owner_user_id,daily_login_rewards_enabled) VALUES('${system}','stock-race-${system}','Local stock race','${owner}',true);
 INSERT INTO public.game_system_memberships(user_id,game_system_id,role) VALUES('${player}','${system}','user'),('${other}','${system}','user') ON CONFLICT DO NOTHING;
 INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES('${hero}','${player}','${system}','First buyer'),('${otherHero}','${other}','${system}','Second buyer');
 UPDATE public.character_wallets SET balance=20 WHERE game_system_id='${system}';
 ${products.map((p,i)=>`INSERT INTO public.items(id,game_system_id,slug,name) VALUES('${p.item}','${system}','test-${i}','Test ${i}');INSERT INTO public.products(id,game_system_id,item_id) VALUES('${p.product}','${system}','${p.item}');INSERT INTO public.store_products(id,game_system_id,product_id,price,stock_remaining) VALUES('${p.offer}','${system}','${p.product}',10,${i===0?'1':'NULL'});`).join('\n')}
 INSERT INTO public.daily_login_rewards(game_system_id,weekday,item_id,quantity,currency_amount) SELECT '${system}',n,NULL,0,5 FROM generate_series(1,7) n;COMMIT;`);
 await a.query('SET ROLE authenticated');await b.query('SET ROLE authenticated');await a.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[player]);await b.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[other]);
 const buy=(character,offer,key)=>`public.purchase_store_product('${character}','${offer}',1${key?`, '${key}'`:''})`;
 await contend(buy(hero,products[0].offer),buy(otherHero,products[0].offer),'purchased','offer_unavailable');
 const stock=(await admin.query(`SELECT jsonb_build_object('stock',(SELECT stock_remaining FROM public.store_products WHERE id='${products[0].offer}'),'quantity',(SELECT sum(quantity) FROM public.character_inventory WHERE item_id='${products[0].item}'),'balance',(SELECT sum(balance) FROM public.character_wallets WHERE game_system_id='${system}'),'purchases',(SELECT count(*) FROM public.purchases WHERE game_system_id='${system}')) value`)).rows[0].value;
 assert.deepEqual(stock,{stock:0,quantity:1,balance:30,purchases:1});
 await admin.query(`UPDATE public.character_wallets SET balance=10 WHERE character_id='${hero}'`);await b.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[player]);
 await contend(buy(hero,products[1].offer),buy(hero,products[2].offer),'purchased','insufficient_funds');assert.equal((await state()).balance,0);
 await admin.query(`UPDATE public.character_wallets SET balance=20 WHERE character_id='${hero}'`);
 const key=randomUUID(),replayed=await contend(buy(hero,products[1].offer,key),buy(hero,products[1].offer,key),'purchased','purchased');assert.equal(replayed.first.purchase_id,replayed.second.purchase_id);assert.equal((await state()).balance,10);assert.equal((await state()).purchases,3);
 const before=await state();
 await admin.query(`CREATE FUNCTION pg_temp.fail_local_purchase() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN IF NEW.game_system_id='${system}' THEN RAISE EXCEPTION 'Injected local purchase failure';END IF;RETURN NEW;END $$;CREATE TRIGGER test_fail_local_purchase BEFORE INSERT ON public.purchase_items FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_local_purchase()`);trigger=true;
 await a.query('BEGIN');await assert.rejects(a.query('SELECT '+buy(hero,products[2].offer,randomUUID())),/Injected local purchase failure/);await a.query('ROLLBACK');assert.deepEqual(await state(),before);
 await admin.query('DROP TRIGGER test_fail_local_purchase ON public.purchase_items');trigger=false;console.log('PASS failure after debit rolls back all effects');
 const claim=`public.claim_daily_login_reward('${system}','${hero}')`;await contend(claim,claim,'claimed','already_claimed');assert.equal((await state()).balance,15);
 assert.equal(Number((await admin.query('SELECT count(*) n FROM public.daily_login_claims WHERE game_system_id=$1',[system])).rows[0].n),1);
 // A publication holds the same parent lock used by claims, so a waiting claim sees the complete new calendar.
 await a.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[owner]);await b.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[other]);
 const calendar=JSON.stringify(Array.from({length:7},(_,i)=>({weekday:i+1,item_id:null,quantity:0,currency_amount:7})));
 await contend(`public.set_daily_login_reward_schedule('${system}','${calendar}'::jsonb,true)`,`public.claim_daily_login_reward('${system}','${otherHero}')`,'updated','claimed');
 assert.equal(Number((await admin.query('SELECT balance FROM public.character_wallets WHERE character_id=$1',[otherHero])).rows[0].balance),27);
 console.log('PASS claim waits for calendar publication and receives exactly the new reward');
 console.log('PASS stock, wallet, idempotency, rollback and monetary claim assertions');
}finally{
 await Promise.allSettled([a.query('ROLLBACK'),b.query('ROLLBACK')]);
 try{if(trigger)await admin.query('DROP TRIGGER test_fail_local_purchase ON public.purchase_items');
  await admin.query(`BEGIN;DELETE FROM private.store_purchase_requests WHERE game_system_id='${system}';DELETE FROM private.store_stock_adjustments WHERE game_system_id='${system}';DELETE FROM public.character_currency_ledger WHERE game_system_id='${system}';DELETE FROM public.character_xp_ledger WHERE game_system_id='${system}';DELETE FROM public.purchase_items WHERE game_system_id='${system}';DELETE FROM public.purchases WHERE game_system_id='${system}';DELETE FROM public.daily_login_claims WHERE game_system_id='${system}';DELETE FROM public.character_inventory WHERE character_id IN('${hero}','${otherHero}');DELETE FROM public.daily_login_rewards WHERE game_system_id='${system}';DELETE FROM public.store_products WHERE game_system_id='${system}';DELETE FROM public.products WHERE game_system_id='${system}';DELETE FROM public.characters WHERE game_system_id='${system}';DELETE FROM public.items WHERE game_system_id='${system}';DELETE FROM public.game_systems WHERE id='${system}';DELETE FROM auth.users WHERE id IN('${owner}','${player}','${other}');COMMIT;`);
  assert.equal(Number((await admin.query('SELECT count(*) n FROM public.game_systems WHERE id=$1',[system])).rows[0].n),0);console.log('PASS local fixtures removed');
 }finally{await Promise.allSettled(clients.map(c=>c.end()));}
}
