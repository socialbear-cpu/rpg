import { withActiveAccount } from './fixtures/supabase-fetch.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/create-app.js';
const userId='e1000000-0000-4000-8000-000000000001',characterId='e2000000-0000-4000-8000-000000000001',chatId='e3000000-0000-4000-8000-000000000001',systemId='e4000000-0000-4000-8000-000000000001';
const createdAt='2026-11-15T12:00:00.000Z';
const chat={id:chatId,game_system_id:systemId,name:'Room',description:null,status:'active',created_at:createdAt,max_players:2,player_count:1,permissions:{view:true,enter:true,write:false},is_member:false,has_player_seat:false,can_manage:false};
const message={id:'e5000000-0000-4000-8000-000000000001',chat_id:chatId,character_id:characterId,content:'Hello',created_at:createdAt};
let result:Record<string,unknown>,role:'owner'|'mod'|'user'|null,admin:boolean,invalidCharacter:boolean,calls:{name:string;body:Record<string,unknown>}[];
beforeEach(()=>{
 vi.stubEnv('SUPABASE_URL','https://example.supabase.co');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','sb_publishable_test');
 role='owner';admin=false;invalidCharacter=false;calls=[];result={status:'ok',chat,messages:[message],message,roles:[],users:[],members:[]};
 vi.stubGlobal('fetch',withActiveAccount(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const url=new URL(String(input)),name=url.pathname.split('/').at(-1)!,body=init?.body?JSON.parse(String(init.body)):{};
  if(url.pathname==='/auth/v1/user')return Response.json({id:userId,aud:'authenticated',role:'authenticated',email:'test@test.invalid',app_metadata:{},user_metadata:{},created_at:createdAt});
  if(name==='get_my_system_memberships')return Response.json({is_platform_admin:admin,memberships:role?[{game_system_id:systemId,game_system_name:'System',role}]:[]});
  if(name==='characters')return Response.json(invalidCharacter?[]:[{id:characterId,user_id:userId,game_system_id:systemId,status:'active'}]);
  calls.push({name,body});
  if(name==='create_system_chat')return Response.json({status:'created',character_id:null,chat});
  if(name==='list_system_chats')return Response.json({status:'ok',chats:[chat]});
  if(name==='campaign_directory'||name==='campaign_auctions'||name==='owner_chat_tools'||name==='room_operation'||name==='manage_chat_commands')return Response.json(result);
  throw new Error(`Unexpected ${url}`);
 }));
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function request(method:'GET'|'POST'|'PUT'|'DELETE',url:string,payload?:unknown){const app=buildApp({nodeEnv:'test'});try{return await app.inject({method,url,headers:{authorization:'Bearer test','content-type':'application/json'},...(payload===undefined?{}:{payload:JSON.stringify(payload)})});}finally{await app.close();}}
const path=`/api/v1/me/characters/${characterId}/chats`;
describe('RPG rooms',()=>{
 it('creates without a character or automatic participation',async()=>{
  const r=await request('POST',`/api/v1/owner/game-systems/${systemId}/chats`,{name:' Room '});expect(r.statusCode).toBe(201);expect(r.json().chat).toEqual(chat);
  expect(calls.find(c=>c.name==='create_system_chat')?.body).toEqual({p_game_system_id:systemId,p_character_id:null,p_name:'Room',p_description:null});
 });
 it.each(['mod','user',null] as const)('rejects %s creation even as platform admin',async value=>{role=value;admin=true;expect((await request('POST',`/api/v1/owner/game-systems/${systemId}/chats`,{name:'Room'})).statusCode).toBe(403);expect(calls).toEqual([]);});
 it('rejects blank room names',async()=>{expect((await request('POST',`/api/v1/owner/game-systems/${systemId}/chats`,{name:' '})).statusCode).toBe(400);});
 it('lists visible unjoined rooms',async()=>{const r=await request('GET',path);expect(r.statusCode).toBe(200);expect(r.json().chats).toEqual([chat]);});
 it('rejects foreign/inactive character',async()=>{invalidCharacter=true;expect((await request('GET',path)).statusCode).toBe(404);});
 it('reads visible history without membership',async()=>{const r=await request('GET',`${path}/${chatId}/messages`);expect(r.statusCode).toBe(200);expect(r.json()).toEqual({messages:[message]});});
 it.each([['room_full',409],['forbidden',403],['not_found',404],['invalid_character',404]] as const)('maps admission %s',async(status,code)=>{result={status};expect((await request('POST',`${path}/${chatId}/membership`,{})).statusCode).toBe(code);});
 it('rejects denied writing',async()=>{result={status:'forbidden'};expect((await request('POST',`${path}/${chatId}/messages`,{content:'Hello'})).statusCode).toBe(403);});
 it('sends trimmed message through authorization RPC',async()=>{expect((await request('POST',`${path}/${chatId}/messages`,{content:' Hello '})).statusCode).toBe(201);expect(calls.at(-1)?.body).toEqual({p_action:'send',p_chat:chatId,p_character:characterId,p_payload:{content:'Hello'}});});
 it('rejects invalid capacity and duplicate role rules',async()=>{for(const payload of [{max_players:0,roles:[],users:[]},{max_players:1.5,roles:[],users:[]},{max_players:null,roles:[{role:'user',view:true,enter:true,write:true},{role:'user',view:false,enter:false,write:false}],users:[]}])expect((await request('PUT',`/api/v1/chats/${chatId}/settings`,payload)).statusCode).toBe(400);expect(calls).toEqual([]);});
 it('loads management without selecting character',async()=>{expect((await request('GET',`/api/v1/chats/${chatId}/settings`)).statusCode).toBe(200);expect(calls.at(-1)?.body.p_character).toBeNull();});
 it('rejects malformed RPC response',async()=>{result={status:'ok',messages:'bad'};expect((await request('GET',`${path}/${chatId}/messages`)).statusCode).toBe(500);});
});

it('validates slash commands and respects the database owner check', async () => {
 const url = '/api/v1/owner/chats/' + chatId + '/commands';
 const command = {action:'save',name:'/x1',effect:'duel',spectators:false,response:'Desafio {alvo}!'};
 expect((await request('POST',url,{...command,name:'x1'})).statusCode).toBe(400);
 expect((await request('POST',url,{...command,effect:'unknown'})).statusCode).toBe(400);
 expect(calls).toEqual([]);
 result={status:'forbidden'};
 expect((await request('POST',url,command)).statusCode).toBe(403);
 expect(calls[0]).toEqual({name:'manage_chat_commands',body:{p_chat:chatId,p_input:command}});
 result={status:'ok',commands:[]};
 expect((await request('POST',url,{action:'list'})).json()).toEqual({commands:[]});
});

it('reports an invalid duel target without posting', async () => {
 result={status:'invalid_opponent'};
 const response=await request('POST',path+'/'+chatId+'/messages',{content:'/x1'});
 expect(response.statusCode).toBe(422);
 expect(response.json().error).toContain('outro jogador');
});

it('limits owner tools to chat settings and arbitration',async()=>{
 const url=`/api/v1/owner/chats/${chatId}/tools`;
 const payload={action:'read'};
 result={status:'ok',matches:[],presentation:{theme:'night',rules:'',notice:''},messages:[message]};
 const response=await request('POST',url,payload);
 expect(response.statusCode).toBe(200);
 expect(response.json()).not.toHaveProperty('messages');
 expect(calls.at(-1)).toEqual({name:'owner_chat_tools',body:{p_chat:chatId,p_input:payload}});
 for(const action of ['send','paused','ended']) expect((await request('POST',url,{action})).statusCode).toBe(400);
 expect((await request('POST',`/api/v1/owner/game-systems/${systemId}/master`,payload)).statusCode).toBe(404);
 result={status:'forbidden'};
 expect((await request('POST',url,payload)).statusCode).toBe(403);
});

it('allows only https galleries and strips unrelated profile data',async()=>{
 const url=`/api/v1/me/characters/${characterId}/directory`;
 const card={published:true,bio:'Narrativa',guild:'Sol',gallery:['https://example.com/hero.png']};
 result={status:'ok',profiles:[{...card,own:true,name:'Luna',quests:1,victories:2}],history:[],extra:'hidden'};
 const response=await request('POST',url,{action:'save',...card});
 expect(response.statusCode).toBe(200);
 expect(response.json()).not.toHaveProperty('extra');
 expect((await request('POST',url,{action:'save',...card,gallery:['http://example.com']})).statusCode).toBe(400);
});
it('validates auction bids and only forwards the authenticated character context',async()=>{
 const url=`/api/v1/me/characters/${characterId}/auctions`;
 const bid={action:'bid',id:chatId,price:12};
 result={status:'ok',items:[],offers:[],currency:'Moedas',result:'ok'};
 expect((await request('POST',url,bid)).statusCode).toBe(200);
 expect(calls.at(-1)).toEqual({name:'campaign_auctions',body:{p_hero:characterId,p_input:bid}});
 expect((await request('POST',url,{...bid,price:-1})).statusCode).toBe(400);
 expect((await request('POST',url,{...bid,bidder:userId})).statusCode).toBe(400);
});
