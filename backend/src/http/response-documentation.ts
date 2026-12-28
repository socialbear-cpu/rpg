import { administrativeOverviewSchema, administrativeMemberPageSchema, administrativeActivityPageSchema, administrativeLocationPageSchema, administrativeLocationDetailSchema, administrativeMutationSchema, administrativeImageUrlSchema } from '@rpg/contracts/system-administration';
import { httpSchemas } from '@rpg/contracts/http-schemas';
import { z } from 'zod';
import { tradeMutationResponseSchema } from '@rpg/contracts/trading';
import { storeOfferFieldResultSchema, storePurchaseResultSchema } from '@rpg/contracts/store';
import { voiceTableResponseSchema, rollResponseSchema } from '@rpg/contracts/voice-lobby';

type Json=Record<string,unknown>;
const wire=(name:keyof typeof httpSchemas):Json=>({$ref:`#/components/schemas/Http${name}`});
const array=(items:Json):Json=>({type:'array',items});
const object=(properties:Record<string,Json>):Json=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const text={type:'string'},boolean={type:'boolean'},status=object({status:text});
const json=(schema:z.ZodType):Json=>z.toJSONSchema(schema,{target:'openapi-3.0'});
const registry=new Map<string,{code:string;schema?:Json}>();
function add(method:string,path:string,schema:Json|undefined,code=200){registry.set(`${method} ${path}`,{code:String(code),...(schema?{schema}:{})})}
const root='/api/v1',system=`${root}/game-systems/{id}`,owner=`${root}/owner/game-systems/{id}`;
add('get',`${system}/management`,wire('SystemManagementContext'));
add('get',`${owner}/localities`,wire('SystemLobbyData'));
add('post',`${owner}/localities`,object({room:wire('LobbyRoom')}),201);
add('put',`${owner}/localities/{id}`,object({room:wire('LobbyRoom')}));
const administration=`${owner}/administration`;
for(const[suffix,schema]of [['overview',administrativeOverviewSchema],['members',administrativeMemberPageSchema],['activity',administrativeActivityPageSchema],['locations',administrativeLocationPageSchema],['locations/{id}',administrativeLocationDetailSchema]]as const)add('get',`${administration}/${suffix}`,json(schema));
for(const[method,suffix]of [['post','locations'],['put','locations/{id}'],['put','locations/order'],['post','locations/{id}/archive'],['post','locations/{id}/restore'],['post','locations/{id}/delete'],['post','locations/{id}/participants/remove'],['put','members/{id}/status'],['put','members/{id}/role']]as const)add(method,`${administration}/${suffix}`,json(administrativeMutationSchema));
add('get',`${system}/localities/{id}/image`,json(administrativeImageUrlSchema));
add('get','/readyz',status);
add('get',`${system}/store`,wire('CharacterStore'));
add('post',`${system}/store/purchases`,json(storePurchaseResultSchema.options[0]),201);
add('get',`${owner}/store`,wire('OwnerStore'));add('put',`${owner}/store`,wire('OwnerStore'));
add('post',`${owner}/items`,object({item:wire('StoreItem')}),201);
add('patch',`${owner}/store/currency`,object({currency_name:text,currency_image_url:{...text,nullable:true}}));
add('patch',`${owner}/store/items/{id}/offer`,object({offer:json(storeOfferFieldResultSchema.options[0])}));
add('get',`${root}/social/profiles/{id}`,object({profile:wire('PublicPlayerProfile'),systems:array(wire('PublicPlayerSystem'))}));
add('get',`${root}/social/profiles/{id}/comments`,object({comments:array(wire('ProfileComment'))}));
add('post',`${root}/social/profiles/{id}/comments`,object({status:text,id:text}),201);add('delete',`${root}/social/comments/{id}`,status);
add('post',`${system}/daily-login/popup`,object({show:boolean,systems:array(wire('DailyLoginSystemView'))}));
add('get',`${root}/me/daily-login/systems`,array(wire('DailyLoginSystemView')));
add('get',`${system}/daily-login/rewards`,wire('DailyLoginSystemView'));
add('get',`${owner}/daily-login/rewards`,wire('DailyLoginOwnerCalendar'));add('put',`${owner}/daily-login/rewards`,status);
add('get',`${system}/trading/characters`,object({characters:array(wire('TradeCharacter'))}));
add('get',`${system}/trading/characters/{id}/inventory`,object({character:wire('TradeInventoryCharacter'),stacks:array(wire('TradeInventoryStack'))}));
add('get',`${root}/me/characters/{id}/inventory`,wire('CharacterInventory'));
add('get',`${root}/me/trade-offers`,wire('TradeOffersResponse'));
for(const[suffix,code]of [['',201],['/{id}/respond',200],['/{id}/counter',201],['/{id}/cancel',200]]as const)add('post',`${root}/me/trade-offers${suffix}`,json(tradeMutationResponseSchema),code);
add('get',`${system}/events`,object({events:array(wire('SystemEvent'))}));
add('post',`${owner}/events`,object({event:wire('SystemEvent')}),201);add('put',`${owner}/events/{id}`,object({event:wire('SystemEvent')}));add('post',`${owner}/events/{id}/start`,object({event:wire('SystemEvent')}));add('delete',`${owner}/events/{id}`,undefined,204);
add('post',`${root}/me/characters/{id}/auctions`,wire('CampaignAuctions'));
add('post',`${root}/me/characters/{id}/directory`,wire('CampaignDirectory'));
add('post',`${root}/owner/chats/{id}/tools`,wire('OwnerChatTools'));
add('post',`${owner}/chats`,object({chat:wire('Chat')}),201);add('get',`${system}/chats`,object({chats:array(wire('Chat'))}));add('get',`${root}/me/characters/{id}/chats`,object({chats:array(wire('Chat'))}));
for(const method of['get','put'])add(method,`${root}/chats/{id}/settings`,wire('RoomSettings'));
add('post',`${root}/owner/chats/{id}/commands`,object({commands:array(object({name:text,response:text,effect:{type:'string',enum:['message','duel']},spectators:boolean,rules:{type:"object",additionalProperties:{oneOf:[text,{type:"integer"}]}}}))}));
const room=`${root}/me/characters/{id}/chats/{id}`;
add('get',`${room}/messages`,wire('ChatFeed'));add('post',`${room}/messages`,object({message:wire('ChatMessage')}),201);add('post',`${room}/membership`,object({chat:wire('Chat')}));add('delete',`${room}/membership`,status);
const voice=`${system}/characters/{id}/voice-lobby`;
const lobby=`${system}/characters/{id}/lobby`;
add('get',lobby,wire('SystemLobbyData'));add('post',`${lobby}/messages`,object({message:wire('SystemLobbyMessage')}),201);add('post',`${lobby}/rooms`,object({room:wire('LobbyRoom')}),201);add('put',`${lobby}/rooms/{id}`,object({room:wire('LobbyRoom')}));
add('get',voice,wire('VoiceLobbyData'));add('post',`${voice}/tables`,json(voiceTableResponseSchema),201);add('post',`${voice}/messages`,object({message:wire('SystemLobbyMessage')}),201);add('get',`${voice}/tables/{id}`,json(voiceTableResponseSchema));add('patch',`${voice}/tables/{id}`,json(voiceTableResponseSchema));add('post',`${voice}/tables/{id}/membership`,json(voiceTableResponseSchema));add('delete',`${voice}/tables/{id}/membership`,status);add('post',`${voice}/tables/{id}/rolls`,json(rollResponseSchema),201);

// Runs after route-specific Swagger transforms. Never installs a Fastify serializer.
export function completeResponseDocumentation<T>(document:T):T {
 const doc=document as {paths?:Record<string,Record<string,{responses?:Record<string,unknown>}>>;components?:{schemas?:Record<string,unknown>}};
 doc.components??={};doc.components.schemas??={};for(const[name,schema]of Object.entries(httpSchemas))doc.components.schemas[`Http${name}`]=schema;
 for(const[path,item]of Object.entries(doc.paths??{}))for(const[method,operation]of Object.entries(item)){
  const contract=registry.get(`${method} ${path.replace(/\{[^}]+\}/g,'{id}')}`);if(!contract)continue;
  const responses=operation.responses??={};
  // Swagger inserts a generic 200 when a route has no response contract.
  const defaultSuccess=responses['200'] as {content?:Record<string,{schema?:Json}>}|undefined;
  const old=defaultSuccess?.content?.['application/json']?.schema;
  if(contract.code!=='200'&&(!old||(!old.properties&&!old.items&&!old.$ref&&!old.anyOf&&!old.oneOf)))delete responses['200'];
  responses[contract.code]={description:contract.code==='204'?'No content':'Success',...(contract.schema?{content:{'application/json':{schema:contract.schema}}}:{})};
 }
 return document;
}
