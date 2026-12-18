import {it,expect,vi,beforeEach,afterEach} from 'vitest';import {buildApp} from '../src/create-app.js';import {withActiveAccount} from './fixtures/supabase-fetch.js';
const system='e5200000-0000-4000-8000-000000000001',item='e5500000-0000-4000-8000-000000000001',prefix=`/api/v1/owner/game-systems/${system}/store`;
let result:unknown,calls:Record<string,unknown>[];
beforeEach(()=>{vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');result={status:'ok',data:{items:[],taxonomy:[],total:0,page:1,page_size:20}};calls=[];vi.stubGlobal('fetch',withActiveAccount(async(input,init)=>{const u=new URL(String(input));if(u.pathname==='/auth/v1/user')return Response.json({id:'e5100000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});if(u.pathname==='/rest/v1/rpc/manage_store_administration'){expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test');calls.push(JSON.parse(String(init?.body)));return Response.json(result);}throw Error('Unexpected '+u.pathname);}));});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
async function request(method:'GET'|'POST'|'PUT'|'DELETE',path:string,body?:unknown,auth=true){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url:prefix+path,headers:{...(auth?{authorization:'Bearer test'}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});}finally{await app.close();}}
it('requires auth and scopes paginated catalog filters',async()=>{expect((await request('GET','/catalog',undefined,false)).statusCode).toBe(401);const r=await request('GET','/catalog?query=po%C3%A7%C3%A3o&status=archived&page=2');expect(r.statusCode).toBe(200);expect(calls[0]).toMatchObject({p_action:'catalog',p_system:system,p_resource:null,p_payload:{query:'poção',status:'archived',page:2,page_size:20,sort:'name'}});});
it('validates item, taxonomy, offer, and stock writes before RPC',async()=>{for(const [method,path,body] of [['PUT',`/catalog/${item}`,{name:'Item',balance:100}],['POST','/taxonomy',{kind:'global_admin',name:'x',is_active:true}],['PUT',`/offers/${item}`,{price:-1}],['POST',`/offers/${item}/stock-adjustments`,{delta:1}]] as const)expect((await request(method,path,body)).statusCode).toBe(400);expect(calls).toHaveLength(0);});
it('passes resource and revision to duplicate/archive without granting wallet editing',async()=>{result={status:'ok',data:{status:'ok',item_id:item}};for(const action of ['duplicate','archive','restore','delete']){expect((await request('POST',`/catalog/${item}/${action}`,{})).statusCode).toBe(200);expect(calls.at(-1)).toMatchObject({p_action:action+'_item',p_system:system,p_resource:item});}});
it('saves typed multi-slot equipment and retains it in the catalog response', async () => {
 const equipment={slot_keys:['left','right'],prerequisites:[{kind:'attribute',field_key:'strength',minimum:5}]};
 const input={name:'Espadão',description:null,item_type:'equipment',image_url:null,image_path:null,category_id:null,rarity_id:null,
  expected_revision:2,equipment};
 expect((await request('PUT',`/catalog/${item}`,{...input,item_type:'consumable'})).statusCode).toBe(400);
 expect((await request('PUT',`/catalog/${item}`,{...input,equipment:{slot_keys:['left','left']}})).statusCode).toBe(400);
 expect(calls).toHaveLength(0);
 result={status:'ok',data:{status:'ok',item_id:item}};
 expect((await request('PUT',`/catalog/${item}`,input)).statusCode).toBe(200);
 expect(calls[0]).toMatchObject({p_system:system,p_resource:item,p_payload:input});
 const {expected_revision,...catalogItem}=input;
 result={status:'ok',data:{...catalogItem,id:item,status:'active',revision:expected_revision+1}};
 expect((await request('GET',`/catalog/${item}`)).json().equipment).toEqual(equipment);
});
it.each([['forbidden',403],['not_found',404],['conflict',409],['invalid_input',400]] as const)('maps %s without secret output',async(status,code)=>{result={status,error:'secret'};const r=await request('GET','/catalog');expect(r.statusCode).toBe(code);expect(r.body).not.toContain('secret');});

it('preserves zero, unlimited and legacy absent stock snapshots over HTTP',async()=>{
 const base={id:item,occurred_at:'2026-12-08T12:00:00+00:00',type:'stock_adjustment',character_id:null,character_name:null,currency_name_snapshot:null,amount:null,item_name:'Poção',quantity:1};
 const transactions=[{...base,previous_stock:0,next_stock:null},{...base,previous_stock:null,next_stock:0},base];
 result={status:'ok',data:{transactions,total:3,page:1,page_size:20}};
 const response=await request('GET','/transactions');expect(response.statusCode).toBe(200);expect(response.json().transactions).toEqual(transactions);
});
it('rejects malformed stock snapshots instead of dropping fields',async()=>{
 result={status:'ok',data:{transactions:[{id:item,occurred_at:'2026-12-08T12:00:00Z',type:'stock_adjustment',character_id:null,character_name:null,currency_name_snapshot:null,amount:null,item_name:null,quantity:1,previous_stock:-1,next_stock:0}],total:1,page:1,page_size:20}};
 expect((await request('GET','/transactions')).statusCode).toBe(500);
});

it('requests stock snapshots internally only for transaction reads',async()=>{
 result={status:'ok',data:{transactions:[],total:0,page:1,page_size:20}};
 expect((await request('GET','/transactions')).statusCode).toBe(200);
 expect(calls[0]).toMatchObject({p_action:'transactions',p_payload:{include_stock_balances:true}});
 result={status:'ok',data:{items:[],taxonomy:[],total:0,page:1,page_size:20}};
 expect((await request('GET','/catalog')).statusCode).toBe(200);
 expect(calls.at(-1)!.p_payload).not.toHaveProperty('include_stock_balances');
});
it('does not expose the internal snapshot switch as an HTTP query',async()=>{
 expect((await request('GET','/transactions?include_stock_balances=true')).statusCode).toBe(400);
 expect(calls).toHaveLength(0);
});
