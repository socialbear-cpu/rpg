import{resetPhase5,phase5Rpc}from'./phase5-provider.mjs';
import{resetPhase4,phase4Rpc,phase4Hero}from'./phase4-provider.mjs';
import { createServer } from 'node:http';
import { dashboardCoverPath, dashboardSystems, dashboardMemberships, dashboardThemes } from './dashboard-data.mjs';
import { classifyDiceCritical, evaluateSheetState, matchesDieReroll, selectKeptDice, sheetEquipmentTriggerMatches } from '@rpg/contracts/sheet-expressions';
import { calculateProgression } from '@rpg/contracts/progression-model';
import { sheetPrerequisitesAreMet } from '@rpg/contracts/sheet-prerequisites';
import { creationAnswerError } from '@rpg/contracts/sheet-creation';
import { creationRollsPostgres } from './creation-rolls-postgres.mjs';
import{build}from'esbuild';import{fileURLToPath}from'node:url';import{characterSheetDefinitionSchema}from'@rpg/contracts/game-systems';
let definition={version:1,layout_mode:'single_page',steps:[{key:'identity',label:'Identidade',position:0,components:[{key:'history',type:'long_text',label:'História',required:false,position:0,width:'full',show_on_card:false}]}]};
const bundle=await build({entryPoints:[fileURLToPath(new URL('./editor.tsx',import.meta.url))],bundle:true,platform:'browser',jsx:'automatic',write:false,outfile:'quality-editor.js',define:{'process.env':'{}','process.env.NODE_ENV':'"production"'},plugins:[{name:'quality-editor',setup(b){b.onResolve({filter:/^\.\.\/\.\.\/api\/client$/},args=>['tab-recovery.tsx','system-sheet-editor.tsx'].some(file=>args.importer.endsWith(file))?undefined:({path:'client',namespace:'qa'}));b.onResolve({filter:/^\.\.\/\.\.\/api\/store-administration$/},()=>({path:'store-administration',namespace:'qa'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'qa'}));b.onResolve({filter:/^\.\.\/\.\.\/api(?:\/sheets)?$/},()=>({path:'api',namespace:'qa'}));b.onLoad({filter:/.*/,namespace:'qa'},args=>({contents:args.path==='store-administration'?"export const getStoreCatalog=async()=>({items:[],taxonomy:[]});export const getCatalogItem=async()=>{throw Error()};":args.path==='navigation'?"const router={push:url=>location.assign(url),replace:url=>location.replace(url)};export const useRouter=()=>router;export const usePathname=()=>'/editor'":args.path==='client'?"export class ApiError extends Error{constructor(status,message,details){super(message);this.status=status;this.details=details}}":`export async function call(action,payload={},resource=null){const response=await fetch('/__qa/sheet',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({p_action:action,p_payload:payload,p_resource:resource})});const result=await response.json();if(result.status!=='ok')throw new Error('Conflito no rascunho');return result.data;}export const getSheetDraft=()=>call('draft');export const saveSheetDraft=(id,definition,expected_revision)=>call('save_draft',{definition,expected_revision});export const getSheetImpact=(id,definition)=>call('impact',{definition});export const getSheetRestoreImpact=(id,version)=>call('restore_impact',{},version);export const publishSheetDraft=(id,expected_revision)=>call('publish',{expected_revision});export const getSheetVersions=()=>call('versions');export const restoreSheetVersion=(id,version,expected_revision)=>call('restore',{expected_revision},version);`}))}}]});
const assets=new Map(bundle.outputFiles.map(f=>[f.path.endsWith('.css')?'/quality-editor.css':'/quality-editor.js',f.contents]));
// Disposable local provider. Real application Auth/session/API code calls this server.
const id='d1000000-0000-4000-8000-000000000001';
const user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{provider:'email',providers:['email']},user_metadata:{display_name:'QA Player'},created_at:'2026-12-05T00:00:00Z',factors:[]};
const profile={user_id:id,username:'qa_player',username_change_used:false,display_name:'QA Player',avatar_url:null,banner_url:null,bio:null,status:null,interests:[],phone:null};
function testSession(user, aal='aal1') {
const token=['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,aal,role:'authenticated'})).toString('base64url'),'synthetic-signature'].join('.');
return {access_token:token,refresh_token:'synthetic-refresh-'+user.id,expires_in:3600,token_type:'bearer',user};
}
const administrationSystem='d2000000-0000-4000-8000-000000000001';
const creationRollsRpc = await creationRollsPostgres(id, administrationSystem);
const administrationUser='d4000000-0000-4000-8000-000000000001';
const session=testSession(user);
const newcomer=testSession({...user,id:'d4000000-0000-4000-8000-000000000006',email:'nova@example.invalid',user_metadata:{display_name:'Nova'}});
const guest=testSession({...user,id:administrationUser,email:'ayla@example.invalid',user_metadata:{display_name:'Ayla'}});
const administrationRoom='d3000000-0000-4000-8000-000000000001';
const voiceTable='d3000000-0000-4000-8000-000000000003';
const voiceTarget={character_id:'d3000000-0000-4000-8000-000000000004',character_name:'Aliada da mesa'};
const voiceMessages=new Map();
const administrationTime='2026-12-07T12:00:00Z';
const defaultRoles=['owner','mod','user'].map(role=>({role,view:true,enter:true,write:true}));
let administration;
function resetAdministration(){
 administration={system:structuredClone(dashboardSystems.find(system=>system.id===administrationSystem)),sequence:10,members:[
  {user_id:id,username:'qa_player',display_name:'QA Player',role:'owner',status:'active',joined_at:administrationTime,characters:[]},
  {user_id:administrationUser,username:'ayla',display_name:'Ayla',role:'user',status:'active',joined_at:administrationTime,characters:[{id:'d5000000-0000-4000-8000-000000000001',name:'Luna',status:'active'}]},
 ],locations:[
  {id:administrationRoom,name:'Bosque sintético',kind:'locality',player_count:1,max_players:4},
  {id:'d3000000-0000-4000-8000-000000000002',name:'Arena sintética',kind:'arena',player_count:2,max_players:2},
  {id:'d3000000-0000-4000-8000-000000000003',name:'Mesa de voz sintética',kind:'voice',player_count:0,max_players:null},
 ].map((room,index)=>({description:'Espaço de teste local',status:'active',featured:false,sort_order:index,is_visible:true,image_path:null,...room})),settings:{},activities:[]};
 for(const room of administration.locations)administration.settings[room.id]={max_players:room.max_players,roles:structuredClone(defaultRoles),users:[]};
}
resetAdministration();
function administrationRpc(body){
 const {p_action:action,p_system:system,p_resource:resource,p_payload:payload={}}=body;
 if(system!==administrationSystem)return {status:'forbidden'};
 const ok=data=>({status:'ok',data}),fail=status=>({status});
 const page=(items,key)=>{const current=payload.page??1,size=payload.page_size??20;return ok({[key]:items.slice((current-1)*size,current*size),total:items.length,page:current,page_size:size});};
 const record=(name,target)=>administration.activities.unshift({id:++administration.sequence,actor_name:'QA Player',action:name,resource_id:target,occurred_at:administrationTime});
 const room=administration.locations.find(item=>item.id===resource),member=administration.members.find(item=>item.user_id===resource);
 if(action==='overview')return ok({counts:{members:administration.members.filter(member=>member.status==='active').length,characters:administration.members.reduce((sum,member)=>sum+member.characters.length,0),localities:administration.locations.filter(room=>room.status==='active').length},upcoming_events:[],activities:administration.activities.slice(0,10),pending_configuration:['events']});
 if(action==='members'){const search=(payload.query??'').trim().toLowerCase();return page(administration.members.filter(member=>(!payload.role||member.role===payload.role)&&(!payload.member_status||member.status===payload.member_status)&&(!search||[member.username,member.display_name,...member.characters.map(character=>character.name)].some(text=>text?.toLowerCase().includes(search)))),'members');}
 if(action==='activity')return ok({activities:administration.activities.filter(activity=>!resource||activity.resource_id===resource)});
 if(action==='locations'){const search=(payload.query??'').trim().toLowerCase();return page(administration.locations.filter(room=>(!search||room.name.toLowerCase().includes(search))&&(!payload.kind||room.kind===payload.kind)&&(!payload.location_status||room.status===payload.location_status)&&(!payload.availability||(payload.availability==='full'?(room.max_players!==null&&room.player_count>=room.max_players):(room.max_players===null||room.player_count<room.max_players)))).sort((a,b)=>a.sort_order-b.sort_order),'locations');}
 if(action==='location'){if(!room)return fail('not_found');return ok({location:room,settings:administration.settings[room.id],members:administration.members.filter(member=>member.status==='active').map(({user_id,display_name,role})=>({user_id,display_name,role})),participants:room.id===administrationRoom?[{user_id:administrationUser,display_name:'Ayla',characters:administration.members[1].characters}]:[]});}
 if(action==='image')return room?ok({image_path:room.image_path}):fail('not_found');
 if(action==='save_location'){
  if(resource&&!room)return fail('not_found');
  const {roles,users,...identity}=payload;
  const target=room??{id:`d3000000-0000-4000-8000-${String(++administration.sequence).padStart(12,'0')}`,status:'active',player_count:0};
  Object.assign(target,identity);administration.settings[target.id]={max_players:target.max_players,roles,users};if(!room)administration.locations.push(target);
  record(action,target.id);return ok({status:'ok',location_id:target.id});
 }
 if(action==='reorder_locations'){if(!Array.isArray(payload.ids)||payload.ids.length!==administration.locations.length||new Set(payload.ids).size!==payload.ids.length||payload.ids.some(roomId=>!administration.locations.some(room=>room.id===roomId)))return fail('invalid_input');payload.ids.forEach((roomId,index)=>{administration.locations.find(room=>room.id===roomId).sort_order=index;});record(action,null);return ok({status:'ok'});}
 if(['archive_location','restore_location','delete_location','remove_participant'].includes(action)){
  if(!room)return fail('not_found');
  if(action==='delete_location'&&room.player_count>0)return fail('conflict');
  if(action==='delete_location')administration.locations=administration.locations.filter(item=>item.id!==room.id);
  if(action==='archive_location'||action==='restore_location')room.status=action==='archive_location'?'archived':'active';
  if(action==='remove_participant')room.player_count=Math.max(0,room.player_count-1);
  record(action,room.id);return ok({status:'ok',location_id:room.id});
 }
 if(action==='set_member_status'||action==='set_member_role'){
  if(!member)return fail('not_found');if(member.role==='owner')return fail('forbidden');
  if(action==='set_member_status')member.status=payload.status;else member.role=payload.role;
  record(action+':'+(action==='set_member_status'?payload.status:payload.role),member.user_id);return ok({status:'ok'});
 }
 return fail('invalid_input');
}

let sheetState,publicationHistory,progressionState,catalog;
const equipmentCategory={id:'d8500000-0000-4000-8000-000000000001',kind:'category',name:'Armas de teste',is_active:true};
function resetPhase3(){sheetState={definition:structuredClone(definition),revision:1,published_id:'d6000000-0000-4000-8000-000000000001'};publicationHistory=[{id:sheetState.published_id,revision:1,created_at:administrationTime,active:true,definition:structuredClone(definition)}];progressionState={active_version:{id:'d7000000-0000-4000-8000-000000000001',revision:1,rule:{mode:'linear',cost:100},created_at:administrationTime},existing_characters:2};catalog=[{id:'d8000000-0000-4000-8000-000000000001',name:'Poção sintética',description:'Item de teste',item_type:'consumable',image_url:null,image_path:null,category_id:null,rarity_id:null,status:'active',revision:1}];}
resetPhase3();
function sheetRpc({p_action:action,p_payload:payload={},p_resource:resource}){const ok=data=>({status:'ok',data});if(['save_draft','publish','restore'].includes(action)&&payload.expected_revision!==sheetState.revision)return {status:'conflict'};
if(action==='restore_impact')payload.definition=publicationHistory.find(v=>v.id===resource)?.definition;
if(action==='impact'||action==='restore_impact')return ok({compatible:payload.definition.steps.some(s=>s.components.some(f=>f.key==='history')),existing_characters:1,issues:payload.definition.steps.some(s=>s.components.some(f=>f.key==='history'))?[]:[{key:'history',reason:'used_field_removed',character_id:'d5000000-0000-4000-8000-000000000001'}]});
if(action==='versions')return ok({versions:publicationHistory.map(({definition,...version})=>version)});
if(action==='save_draft'){const result=characterSheetDefinitionSchema.safeParse(payload.definition);if(!result.success)return {status:'invalid_input'};sheetState={...sheetState,definition:result.data,revision:sheetState.revision+1};}
if(action==='publish'||action==='restore'){const restored=action==='restore'?publicationHistory.find(v=>v.id===resource):null;if(action==='restore'&&!restored)return {status:'not_found'};if(restored)sheetState.definition=structuredClone(restored.definition);const n=publicationHistory.length+1,publication='d6000000-0000-4000-8000-'+String(n).padStart(12,'0');publicationHistory.forEach(v=>v.active=false);publicationHistory.push({id:publication,revision:n,created_at:administrationTime,active:true,definition:structuredClone(sheetState.definition)});sheetState={...sheetState,revision:sheetState.revision+1,published_id:publication};}
return ok(structuredClone(sheetState));}
function progressionRpc({p_action:action,p_payload:payload={}}){if(action==='preview'){const cost=payload.rule.cost??payload.rule.base??100,xp=payload.sample_xp;return {status:'ok',data:{values:{level:Math.floor(xp/cost)+1,xp_in_level:xp%cost,xp_to_next_level:cost-xp%cost},levels:[{level:1,total_xp:0},{level:2,total_xp:cost}],preserved_characters:2}};}if(action==='publish'){if(payload.expected_revision!==progressionState.active_version.revision)return {status:'conflict'};progressionState.active_version={...progressionState.active_version,rule:payload.rule,revision:payload.expected_revision+1};}return {status:'ok',data:progressionState};}
function storeRpc({p_action:action,p_resource:resource,p_payload:payload={}}){const ok=data=>({status:'ok',data});if(action==='catalog')return ok({items:catalog.filter(i=>(!payload.query||i.name.toLowerCase().includes(payload.query.toLowerCase()))&&(!payload.status||i.status===payload.status)),taxonomy:[equipmentCategory],total:catalog.length,page:payload.page??1,page_size:payload.page_size??20});if(action==='item')return ok(catalog.find(i=>i.id===resource));
if(action==='save_item'){
 const {expected_revision,equipment,item_rules,...fields}=payload;
 const previous=catalog.find(i=>i.id===resource);
 if(resource&&(!previous||previous.revision!==expected_revision))return {status:'conflict'};
 const id=resource??crypto.randomUUID();
 const item={...previous,...fields,id,status:previous?.status??'active',revision:previous?previous.revision+1:1};
 if(equipment)item.equipment=equipment;else if(equipment===null||item.item_type!=='equipment')delete item.equipment;
 if(item_rules)item.item_rules=item_rules;else if(item_rules===null)delete item.item_rules;
 if(previous)catalog[catalog.indexOf(previous)]=item;else catalog.push(item);
 return ok({status:'ok',item_id:id});
}
if(action==='offers')return ok({currency_name:'Runas',offers:[],total:0,page:1,page_size:20});if(action==='currency')return ok({currency_name:'Runas',currency_image_url:null});if(action==='transactions')return ok({transactions:[
{id:'da800000-0000-4000-8000-000000000001',occurred_at:'2026-12-07T12:00:00Z',type:'stock_adjustment',character_id:null,character_name:null,currency_name_snapshot:null,amount:null,item_name:'Estoque agora ilimitado',quantity:null,previous_stock:0,next_stock:null},
{id:'da800000-0000-4000-8000-000000000002',occurred_at:'2026-12-07T12:01:00Z',type:'stock_adjustment',character_id:null,character_name:null,currency_name_snapshot:null,amount:null,item_name:'Estoque finito zerado',quantity:null,previous_stock:null,next_stock:0}
],total:2,page:1,page_size:20});if(action==='duplicate_item'){const original=catalog.find(i=>i.id===resource),id='d8000000-0000-4000-8000-'+String(catalog.length+1).padStart(12,'0');catalog.push({...original,id,name:original.name+' (cópia)',revision:1});return ok({status:'ok',item_id:id});}if(action==='archive_item'||action==='restore_item'){catalog.find(i=>i.id===resource).status=action==='archive_item'?'archived':'active';return ok({status:'ok',item_id:resource});}return {status:'invalid_input'};}
const dailyRewardClaims = new Set();
const createdCharacters = new Map();
const creationRequests = new Map();

function createFixtureCharacter(game_system_id, character_name, attributes, published, ownerId=id) {
 const status='active';
 const character={id:crypto.randomUUID(),game_system_id,character_name,attributes,status,sheet_revision:1};
 const fields=published.steps.flatMap(({components})=>components);
 const state=evaluateSheetState(fields,attributes,undefined,undefined,published.resources,undefined,published.modifiers,
  {definitions:published.effects??[]});
 character.attributes=state.values;
 const resources=(published.resources??[]).map(({maximum_formula,...resource})=>({
  ...resource,...state.resources.get(resource.key),revision:1,can_edit:true,
 }));
 createdCharacters.set(character.id,{ownerId,character,definition:published,resources,totalXp:0,manualAbilities:new Set(),inventory:[],equipped:new Map(),equipmentRequests:new Map(),
  rule:progressionState.active_version.rule,effectStates:new Map(),restRequests:new Map(),actionRequests:new Map(),actionUses:new Map(),actionRecharge:new Map()});
 administration.members.find(({user_id})=>user_id===ownerId).characters.push({id:character.id,name:character_name,status});
 return character;
}

function fixtureGear(entry) {
 const worn=[...(entry.equipped?.values()??[])];
 const sets=(entry.definition.equipment_sets??[]).filter(set=>worn.filter(item=>item.set_key===set.key).length>=set.pieces);
 const bonuses=[...worn,...sets];
 return {sets,modifiers:bonuses.flatMap(item=>item.modifiers??[]),effects:bonuses.flatMap(item=>item.effect_keys??[]),
  abilities:bonuses.flatMap(item=>item.ability_keys??[])};
}

function recalculateFixtureSheet(entry, xp, balances, effectStates = entry.effectStates, answers = entry.character.attributes) {
 const fields=entry.definition.steps.flatMap(({components})=>components);
 const resources=(entry.definition.resources??[]).map((resource)=>({
  ...resource,initial:balances?.get(resource.key)??entry.resources.find(({key})=>key===resource.key).current,
 }));
 const {level}=calculateProgression(entry.rule,xp);
 const gear=fixtureGear(entry);
 const activeKeys=new Set([...gear.effects,...[...effectStates].filter(([,effect])=>effect.active).map(([key])=>key)]);
 const state=evaluateSheetState(fields,answers,undefined,undefined,resources,{level,total_xp:xp},
  [...entry.definition.modifiers??[],...gear.modifiers.map((modifier,index)=>({...modifier,key:'gear_'+index,label:'Equipamento'}))],
  {definitions:entry.definition.effects??[],activeKeys});
 if(JSON.stringify(entry.character.attributes)!==JSON.stringify(state.values))entry.character.sheet_revision++;
 entry.character.attributes=state.values;
 entry.totalXp=xp;
 for(const resource of entry.resources){
  const next=state.resources.get(resource.key);
  if(resource.current!==next.current||resource.maximum!==next.maximum){Object.assign(resource,next);resource.revision++}
 }
}

function fixtureMeetsPrerequisites(entry, prerequisites) {
 const {level}=calculateProgression(entry.rule,entry.totalXp);
 return sheetPrerequisitesAreMet(prerequisites,entry.character.attributes,level);
}

function fixtureActionEligibility(entry, action) {
 const linked=(entry.definition.abilities??[]).filter(({action_keys})=>action_keys.includes(action.key));
 const active=linked.filter(({key,grant_on_creation})=>grant_on_creation||entry.manualAbilities.has(key)||fixtureGear(entry).abilities.includes(key));
 if(linked.length&&!active.length)return 'forbidden';
 if(!fixtureMeetsPrerequisites(entry,action.prerequisites)
  ||(linked.length&&!active.some(({prerequisites})=>fixtureMeetsPrerequisites(entry,prerequisites))))return 'prerequisite_unmet';
 return 'ok';
}

function expireFixtureEffects(entry, effectStates = entry.effectStates, xp = entry.totalXp) {
 const due=[...effectStates].filter(([,effect])=>effect.active&&effect.expires_at&&Date.parse(effect.expires_at)<=Date.now());
 if(!due.length&&effectStates===entry.effectStates&&xp===entry.totalXp)return true;
 const next=new Map(effectStates);
 for(const [key,effect] of due)next.set(key,{active:false,revision:effect.revision+1,expires_at:null});
 try{recalculateFixtureSheet(entry,xp,undefined,next)}
 catch{return false}
 entry.effectStates=next;
 return true;
}

function activateFixtureConditions(entry, effects) {
 const next=new Map(entry.effectStates);
 const now=Date.now();
 for(const effect of effects){
  const existing=next.get(effect.key);
  if(existing?.active&&(!existing.expires_at||Date.parse(existing.expires_at)>now))continue;
  next.set(effect.key,{active:true,revision:(existing?.revision??0)+1,
   expires_at:effect.duration_minutes?new Date(now+effect.duration_minutes*4000).toISOString():null});
 }
 return next;
}

function crossedFixtureThreshold(rule, before, after) {
 if(typeof before!=='number')return false;
 return rule.direction==='at_or_below'
  ?before>rule.threshold&&after<=rule.threshold
  :before<rule.threshold&&after>=rule.threshold;
}

function updateFixtureResource(entry, resource, value) {
 const triggered=(entry.definition.effects??[]).filter(({activate_on:rule})=>
  rule?.event==='resource_threshold' && rule.resource_key===resource.key
   && crossedFixtureThreshold(rule,resource.current,value));
 const next=activateFixtureConditions(entry,triggered);
 try{recalculateFixtureSheet(entry,entry.totalXp,new Map([[resource.key,value]]),next)}
 catch{return false}
 entry.effectStates=next;
 return true;
}

function creditFixtureXp(entry, amount) {
 const nextXp=entry.totalXp+amount;
 const gainedLevel=calculateProgression(entry.rule,nextXp).level>calculateProgression(entry.rule,entry.totalXp).level;
 const next=gainedLevel
  ?activateFixtureConditions(entry,(entry.definition.effects??[]).filter(({activate_on})=>activate_on==='level_up'))
  :entry.effectStates;
 return expireFixtureEffects(entry,next,nextXp);
}

const server=createServer(async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','http://localhost:41900');res.setHeader('Access-Control-Allow-Headers','*');res.setHeader('Access-Control-Allow-Methods','GET,POST,PUT,PATCH,DELETE,OPTIONS');res.setHeader('Content-Type','application/json');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
 const url=new URL(req.url,'http://127.0.0.1:41901');let input='';for await(const chunk of req)input+=chunk;
 if(url.pathname==='/editor'){res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'");res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/quality-editor.css"><body><div id="root"></div><script src="/quality-editor.js"></script></body></html>');return}
 if(assets.has(url.pathname)){res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css':'text/javascript');res.end(assets.get(url.pathname));return}
 if(url.pathname==='/__qa/action-state'&&req.method==='GET'){
  const entry=createdCharacters.get(url.searchParams.get('character'));
  if(!entry){res.writeHead(404);res.end('{}');return}
  res.end(JSON.stringify({
   receipts:[...entry.actionRequests.keys()],
   balances:Object.fromEntries(entry.resources.map(resource=>[resource.key,resource.current])),
   effects:Object.fromEntries(entry.effectStates),
   uses:Object.fromEntries(entry.actionUses),
   deadlines:Object.fromEntries(entry.actionRecharge),
  }));return;
 }
 if(url.pathname==='/__qa/sheet'){res.end(JSON.stringify(sheetRpc(JSON.parse(input||'{}'))));return}
 if(url.pathname==='/__qa/sheet-legacy'){if(req.method==='POST'){const result=characterSheetDefinitionSchema.safeParse(JSON.parse(input));if(!result.success){res.writeHead(400);res.end('{}');return}definition=result.data}res.end(JSON.stringify({definition}));return}
 if(url.pathname==='/__qa/administration/reset'&&req.method==='POST'){resetAdministration();resetPhase3();resetPhase4();resetPhase5();dailyRewardClaims.clear();createdCharacters.clear();creationRequests.clear();voiceMessages.clear();res.end('{}');return}
 if(['/__qa/equipment-stack','/__qa/inventory-stack'].includes(url.pathname)&&req.method==='POST'){
  const {character_id,item_name}=JSON.parse(input);
  const entry=createdCharacters.get(character_id),item=catalog.find(({name})=>name===item_name);
  if(!entry||!item){res.writeHead(404);res.end('{}');return}
  entry.inventory.push({id:crypto.randomUUID(),item_id:item.id,quantity:1,metadata:{}});
  res.end('{}');return;
 }
 if(url.pathname==='/health'){res.end('{}');return}
 if(url.pathname==='/auth/v1/factors/reserva/verify' && req.method==='POST'){
  const {challenge_id,code}=JSON.parse(input);
  if(challenge_id!=='qa'||code!=='654321'){res.writeHead(400);res.end('{}');return}
  const {access_token}=testSession(user,'aal2');
  res.end(JSON.stringify({access_token,user}));return
 }
 if(url.pathname==='/auth/v1/signup'&&req.method==='POST'){
  const {email,data}=JSON.parse(input);
  if(email!==newcomer.user.email||data?.display_name!=='Nova'){res.writeHead(400);res.end('{}');return}
  res.end(JSON.stringify(newcomer));return
 }
 const actor=req.headers.authorization==='Bearer '+newcomer.access_token ? newcomer.user : req.headers.authorization==='Bearer '+guest.access_token ? guest.user : user;
 if(url.pathname==='/auth/v1/token'){const body=JSON.parse(input||'{}');if(url.searchParams.get('grant_type')==='password'&&(![user.email,guest.user.email].includes(body.email)||body.password!=='Synthetic-test-2026!')){res.writeHead(400);res.end(JSON.stringify({error:'invalid_grant',error_description:'Invalid credentials'}));return}res.end(JSON.stringify(body.refresh_token===newcomer.refresh_token ? newcomer : body.email===guest.user.email || body.refresh_token===guest.refresh_token ? guest : session));return}
 if(url.pathname==='/auth/v1/user'){if(!req.headers.authorization?.startsWith('Bearer ')){res.writeHead(401);res.end('{}');return}res.end(JSON.stringify(actor));return}
 if(url.pathname==='/auth/v1/logout'){res.writeHead(204);res.end();return}
 const rpc=url.pathname.split('/rpc/')[1];const replies={join_game_system_with_password:{status:'ok'},get_my_security_status:{is_active:true,mfa_required:false,aal:'aal1'},get_service_readiness:true,get_my_profile:actor===user?profile:{...profile,user_id:actor.id,username:'ayla',display_name:'Ayla'},get_my_system_memberships:dashboardMemberships,list_direct_conversations:{conversations:[]},list_my_friendships:{status:'ok',friends:[],incoming_requests:[],outgoing_requests:[]},list_my_social_invitations:{status:'ok',owner_approvals:[],recipient_invitations:[]},social_groups_action:{status:'ok',groups:[]},get_social_profile:{status:'ok',profile,systems:[]},list_profile_comments:{comments:[]},get_my_notifications:{notifications:[],unread_count:0}};
 if(actor===newcomer.user){
  replies.get_my_profile={...profile,user_id:actor.id,username:'nova',display_name:'Nova'};
  replies.get_my_system_memberships={is_platform_admin:false,memberships:
   administration.members.some(member=>member.user_id===actor.id)
    ? [{game_system_id:administrationSystem,game_system_name:administration.system.name,role:'user'}] : []};
 }
 if (creationRollsRpc && rpc) {
  try {
   const args = JSON.parse(input || '{}');
   const data = await creationRollsRpc(rpc, args);
   if (data !== undefined) {
    if (rpc === 'create_sheet_character' && data.character) {
     const sheet = await creationRollsRpc('get_character_sheet_version', { p_system: args.p_system, p_character: data.character.id });
     const fixture = createFixtureCharacter(args.p_system, data.character.character_name, data.character.attributes, sheet.definition);
     const ancillary = createdCharacters.get(fixture.id);
     createdCharacters.delete(fixture.id);
     createdCharacters.set(data.character.id, { ...ancillary, character: data.character });
    }
    res.end(JSON.stringify(data)); return;
   }
  } catch (error) {
   res.writeHead(400); res.end(JSON.stringify({ code: error.code, message: error.message })); return;
  }
 }
 if (rpc === 'get_my_account_settings') {
  const { username, display_name, phone } = replies.get_my_profile;
  res.end(JSON.stringify({
   user_id: actor.id, email: actor.email, is_active: true, profile: { username, display_name, phone },
   owned_systems: actor === user ? [{ id: administrationSystem, name: 'Sistema de teste',
    pending_transfer_id: null, pending_target_user_id: null, pending_target_display_name: null, candidates: [] }] : [],
   incoming_transfers: [],
  }));
  return;
 }
 if (rpc === 'get_trade_offers') {
  const { p_limit, p_offset } = JSON.parse(input);
  res.end(JSON.stringify({ status: 'ok', offers: [], limit: p_limit, offset: p_offset }));
  return;
 }
 if (rpc === 'system_lobby') {
  const { p_action, p_system, p_character } = JSON.parse(input);
  const owned = createdCharacters.get(p_character)?.ownerId === actor.id || (actor === user && p_character === phase4Hero.id);
  if (p_action === 'lobby' && p_system === administrationSystem && owned) {
   res.end(JSON.stringify({ status: 'ok', can_manage: actor === user, rooms: [], messages: [] }));
   return;
  }
 }
 if(rpc&&Object.hasOwn(replies,rpc)){res.end(JSON.stringify(replies[rpc]));return}
 if(rpc==='get_daily_login_reward_state'){
  res.end(JSON.stringify({
   status:dailyRewardClaims.size===createdCharacters.size+1?'already_claimed':'available',weekday:1,local_date:'2026-12-14',
   timezone:'UTC',reward:{weekday:1,item_id:null,item_name:null,quantity:0,currency_amount:5},
   claimed_character_ids:[...dailyRewardClaims],
  }));return;
 }
 if(rpc==='take_daily_login_popup'){res.end('false');return}
 if(rpc==='claim_daily_login_reward'){
  const {p_game_system_id,p_character_id}=JSON.parse(input);
  const created=createdCharacters.get(p_character_id);
  if(p_game_system_id!==administrationSystem||(!created&&p_character_id!==phase4Hero.id)){res.end('{"status":"invalid_character"}');return}
  if(dailyRewardClaims.has(p_character_id)){res.end('{"status":"already_claimed"}');return}
  const xp=created?150:0;
  if(created&&!creditFixtureXp(created,xp)){res.writeHead(400);res.end('{}');return}
  dailyRewardClaims.add(p_character_id);
  res.end(JSON.stringify({status:'claimed',claim_id:'d9000000-0000-4000-8000-000000000001',
   game_system_id:administrationSystem,character_id:p_character_id,item_id:null,item_name:null,quantity:0,
   weekday:1,local_claim_date:'2026-12-14',timezone:'UTC',xp_awarded:xp,currency_awarded:5,currency_name:'Cristais'}));return;
 }
 if(url.pathname==='/storage/v1/object/public/game-system-covers/'+dashboardCoverPath){res.setHeader('Content-Type','image/svg+xml');res.end('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300"><rect width="800" height="300" fill="#292039"/><circle cx="400" cy="150" r="100" fill="#78688f"/></svg>');return}
 if(['manage_system_event','manage_event_participation','manage_event_rewards','manage_system_publications','manage_community_participation','manage_system_admission'].includes(rpc)){res.end(JSON.stringify(phase4Rpc(rpc,JSON.parse(input||'{}'))));return}
 if(['manage_system_settings','manage_system_modules','manage_system_audit','read_system_owner_transfer'].includes(rpc)){res.end(JSON.stringify(phase5Rpc(rpc,JSON.parse(input||'{}'))));return}
 if(rpc==='get_game_system_xp_settings'){res.end(JSON.stringify({game_system_id:administrationSystem,xp_per_level:100,sources:[{id:'da000000-0000-4000-8000-000000000009',name:'Missão sintética',source_type:'mission',award_amount:10,is_enabled:true}]}));return}
 if(rpc==='get_character_sheet_version'||rpc==='get_character_sheet_record'){
  const {p_character}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  const version=entry?.definition??publicationHistory[0].definition;
  const record=rpc==='get_character_sheet_record'?{character:entry?.character??phase4Hero,can_manage:true}:{};
  res.end(JSON.stringify({game_system_id:administrationSystem,definition:version,...record}));return;
 }
 if(rpc==='get_character_xp_summary'){
  const {p_character_id}=JSON.parse(input);
  const created=createdCharacters.get(p_character_id);
  const total_xp=created?.totalXp??0;
  const values=calculateProgression(created?.rule??{mode:'linear',cost:100},total_xp);
  res.end(JSON.stringify({character_id:p_character_id,game_system_id:administrationSystem,total_xp,...values,history:[]}));return;
 }
 if(rpc==='character_effect_state'){
  const {p_system,p_character,p_key,p_active,p_expected_revision}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  let expiryBlocked=!expireFixtureEffects(created);
  const definitions=created.definition.effects??[];
  if(p_key){
   const definition=definitions.find(({key})=>key===p_key);
   if(!definition){res.end('{"status":"not_found"}');return}
   const current=created.effectStates.get(p_key)??{active:false,revision:0};
   if(current.revision!==p_expected_revision){res.end('{"status":"conflict"}');return}
   if(current.active!==p_active){
    // Compress minutes to four seconds in the disposable browser fixture.
    const expires_at=p_active&&definition.duration_minutes?new Date(Date.now()+definition.duration_minutes*4000).toISOString():null;
    const next=new Map(created.effectStates).set(p_key,{active:p_active,revision:current.revision+1,expires_at});
    if(!expireFixtureEffects(created,next)){res.end('{"status":"formula_error"}');return}
    expiryBlocked=false;
   }
  }
  const effects=definitions.map((definition)=>({...definition,...(created.effectStates.get(definition.key)??{active:false,revision:0,expires_at:null})}));
  const nextExpiry=Math.min(...effects.flatMap(({expires_at})=>expires_at?[Date.parse(expires_at)]:[]));
  res.end(JSON.stringify({status:'ok',data:{effects,can_edit:true,expiry_blocked:expiryBlocked,
   rule_events:created.definition.rule_events??[],
   refresh_after_ms:!expiryBlocked&&Number.isFinite(nextExpiry)?Math.max(50,nextExpiry-Date.now()):null,
  }}));return;
 }
 if(rpc==='emit_character_rule_event'){
  const {p_system,p_character,p_event,p_request}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const requests=created.ruleEventRequests??=new Map();
  const saved=requests.get(p_request);
  if(saved){
   res.end(JSON.stringify(saved.event_key===p_event?{status:'ok',data:saved}:{status:'conflict'}));return;
  }
  if(!created.definition.rule_events?.some(({key})=>key===p_event)){res.end('{"status":"not_found"}');return}
  const next=new Map(created.effectStates);
  const definitions=created.definition.effects??[];
  let expired=0;
  for(const effect of definitions){
   const state=next.get(effect.key);
   if(effect.expires_on_event!==p_event||!state?.active)continue;
   next.set(effect.key,{active:false,revision:state.revision+1,expires_at:null});
   expired++;
  }
  const activating=definitions.filter(({activate_on:rule})=>rule?.event==='custom_event'&&rule.event_key===p_event);
  const updated=activateFixtureConditions({...created,effectStates:next},activating);
  const activated=activating.some(({key})=>updated.get(key)!==next.get(key));
  try{recalculateFixtureSheet(created,created.totalXp,undefined,updated)}
  catch{res.end('{"status":"formula_error"}');return}
  created.effectStates=updated;
  const data={event_key:p_event,activated,expired};
  requests.set(p_request,data);
  res.end(JSON.stringify({status:'ok',data}));return;
 }
 if(rpc==='refresh_my_character_effects'){
  const {p_system}=JSON.parse(input);
  if(p_system===administrationSystem)for(const entry of createdCharacters.values())expireFixtureEffects(entry);
  res.end('null');return;
 }
 if(rpc==='set_character_base_attribute'){
  const {p_system,p_character,p_key,p_value,p_expected_revision}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const watched=(created.definition.effects??[]).filter(({activate_on:rule})=>
   rule?.event==='attribute_threshold'&&rule.attribute_key===p_key);
  if(!watched.length){res.end('{"status":"invalid_input"}');return}
  if(created.character.sheet_revision!==p_expected_revision){res.end('{"status":"conflict"}');return}
  const previous=created.character.attributes[p_key];
  if(p_value!==previous){
   const next=activateFixtureConditions(created,watched.filter(({activate_on:rule})=>
    crossedFixtureThreshold(rule,previous,p_value)));
   try{recalculateFixtureSheet(created,created.totalXp,undefined,next,{...created.character.attributes,[p_key]:p_value})}
   catch{res.end('{"status":"formula_error"}');return}
   created.effectStates=next;
  }
  res.end(JSON.stringify({status:'ok',data:{sheet_revision:created.character.sheet_revision}}));return;
 }
 if(rpc==='set_character_sheet_field'){
  const {p_system,p_character,p_key,p_value,p_revision}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  if(!entry||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const field=entry.definition.steps.flatMap(({components})=>components).find(({key})=>key===p_key);
  if(!field||field.formula||(field.access&&!['player','master'].includes(field.access.write))){res.end('{"status":"forbidden"}');return}
  if(entry.character.sheet_revision!==p_revision){res.end('{"status":"conflict"}');return}
  const answers={...entry.character.attributes,[p_key]:p_value};
  try{recalculateFixtureSheet(entry,entry.totalXp,undefined,undefined,answers)}
  catch{res.end('{"status":"formula_error"}');return}
  res.end(JSON.stringify({status:'ok',data:{sheet_revision:entry.character.sheet_revision}}));return;
 }
 if(rpc==='rest_character'){
  const {p_system,p_character,p_request}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  if(!created.restRequests.has(p_request)){
   const recoveryResources=created.resources.filter(({rest_recovery})=>rest_recovery);
   const effects=created.definition.effects??[];
   if(!recoveryResources.length&&!effects.some(({activate_on})=>activate_on==='rest')
    &&!created.definition.actions?.some(({uses_per_rest,recharge_minutes})=>uses_per_rest!==undefined&&recharge_minutes===undefined)){
    res.end('{"status":"unavailable"}');return;
   }
   if(recoveryResources.length&&!expireFixtureEffects(created)){res.end('{"status":"formula_error"}');return}
   const balances=new Map();
   for(const {key,current,maximum,rest_recovery:rule} of recoveryResources){
    const value=rule.mode==='full'?maximum:Math.min(maximum,current+rule.amount);
    if(value>current)balances.set(key,value);
   }
   const triggered=effects.filter(({activate_on:rule})=>rule==='rest'
    || (rule?.event==='resource_threshold'&&balances.has(rule.resource_key)
     && crossedFixtureThreshold(rule,created.resources.find(({key})=>key===rule.resource_key).current,balances.get(rule.resource_key))));
   const next=activateFixtureConditions(created,triggered);
   const applied=effects.some(({key})=>next.get(key)!==created.effectStates.get(key));
   if(applied||balances.size){
    try{recalculateFixtureSheet(created,created.totalXp,balances,next)}
    catch{res.end('{"status":"formula_error"}');return}
    created.effectStates=next;
   }
   const actionsRestored=(created.definition.actions??[])
    .filter(({key,recharge_minutes})=>recharge_minutes===undefined&&created.actionUses.delete(key)).length;
   created.restRequests.set(p_request,{applied,resources_recovered:balances.size,actions_restored:actionsRestored});
  }
  res.end(JSON.stringify({status:'ok',data:created.restRequests.get(p_request)}));return;
 }
 if(rpc==='voice_lobby'){
  const {p_action,p_system,p_character,p_table}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  if(!entry||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  if(p_action==='lobby'){res.end('{"status":"ok","can_manage":true,"tables":[],"messages":[]}');return}
  if(p_table!==voiceTable||p_action!=='table'){res.end('{"status":"not_found"}');return}
  res.end(JSON.stringify({status:'ok',table:{
   chat:{id:voiceTable,game_system_id:administrationSystem,name:'Mesa de voz sintética',description:null,status:'active',
    created_at:administrationTime,max_players:4,player_count:2,permissions:{view:true,enter:true,write:true},
    is_member:true,has_player_seat:true,can_manage:true},
   host_name:'QA Player',phase:'playing',scene:'ruins',scene_image_url:null,
   participants:[{character_id:p_character,character_name:entry.character.character_name,x:50,y:50},{...voiceTarget,x:60,y:50}],
  }}));return;
 }
 if(rpc==='room_operation'){
  const {p_action,p_chat,p_character}=JSON.parse(input);
  if(p_action!=='messages'||p_chat!==voiceTable||!createdCharacters.has(p_character)){res.end('{"status":"not_found"}');return}
  res.end(JSON.stringify({status:'ok',messages:[...voiceMessages.values()]}));return;
 }
 if(rpc==='share_character_action_roll'){
  const {p_system,p_character,p_table,p_request}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  const execution=entry?.actionRequests.get(p_request)?.data;
  if(p_system!==administrationSystem||p_table!==voiceTable||!execution?.roll){res.end('{"status":"not_found"}');return}
  const key=`${p_character}/${p_request}`;
  if(!voiceMessages.has(key)){
   const name=entry.definition.actions.find(({key})=>key===execution.action_key).label;
   const outcome=execution.roll.outcome
    ? ` · ${execution.roll.outcome==='success'?'Sucesso':'Falha'} (dificuldade ${execution.roll.difficulty})`:'';
   voiceMessages.set(key,{id:crypto.randomUUID(),chat_id:voiceTable,character_id:p_character,
    content:`🎲 ${name} · ${execution.roll.quantity}d${execution.roll.faces} · Total ${execution.roll.total}${outcome}`,
    created_at:new Date().toISOString()});
  }
  res.end(JSON.stringify({status:'ok',data:{message_id:voiceMessages.get(key).id}}));return;
 }
 if(rpc==='list_character_sheet_actions'){
  const {p_system,p_character,p_before}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const executions=[...created.actionRequests].map(([request_id,{data,executed_at}])=>({request_id,executed_at,...data}))
   .sort((a,b)=>b.executed_at.localeCompare(a.executed_at)||b.request_id.localeCompare(a.request_id));
  const index=p_before?executions.findIndex(({request_id})=>request_id===p_before):-1;
  if(p_before&&index<0){res.end('{"status":"invalid_input"}');return}
  const page=executions.slice(index+1,index+21);
  res.end(JSON.stringify({status:'ok',data:{
   executions:page,next_cursor:executions.length>index+21?page.at(-1).request_id:null,
  }}));return;
 }
 if(rpc==='get_character_sheet_action_uses'){
  const {p_system,p_character}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const now=Date.now();
  const actions=(created.definition.actions??[]).filter(({uses_per_rest})=>uses_per_rest!==undefined)
   .map(({key,uses_per_rest})=>{
    const deadline=created.actionRecharge.get(key);
    const spent=deadline<=now?0:created.actionUses.get(key)??0;
    return {key,remaining:uses_per_rest-spent,...(deadline>now&&{
     recharges_at:new Date(deadline).toISOString(),recharge_remaining_seconds:Math.ceil((deadline-now)/1000),
    })};
   });
  res.end(JSON.stringify({status:'ok',data:{actions}}));return;
 }
 if(rpc==='character_sheet_abilities'){
  const {p_system,p_character,p_key,p_granted}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  if(!entry||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const catalog=entry.definition.abilities??[];
  if(p_key!==undefined){
   if(!catalog.some(({key})=>key===p_key)){res.end('{"status":"not_found"}');return}
   if(p_granted)entry.manualAbilities.add(p_key);else entry.manualAbilities.delete(p_key);
  }
  const abilities=catalog.map(({key,grant_on_creation,prerequisites})=>({
   key,active:entry.manualAbilities.has(key)||!!grant_on_creation,manual:entry.manualAbilities.has(key),
   eligible:fixtureMeetsPrerequisites(entry,prerequisites),
  }));
  const available_action_keys=(entry.definition.actions??[]).filter((action)=>fixtureActionEligibility(entry,action)==='ok').map(({key})=>key);
  res.end(JSON.stringify({status:'ok',data:{can_manage:true,abilities,available_action_keys}}));return;
 }
 if(rpc==='execute_character_sheet_action'){
  const {p_system,p_character,p_key,p_request,p_table,p_target}=JSON.parse(input);
  let created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const previous=created.actionRequests.get(p_request);
  if(previous){
   const sameAction=previous.data.action_key===p_key&&previous.table===p_table&&previous.data.target?.character_id===p_target;
   res.end(JSON.stringify(sameAction?{status:'ok',data:previous.data}:{status:'conflict'}));return;
  }
  created=structuredClone(created);
  const action=created.definition.actions?.find(({key})=>key===p_key);
  if(!action){res.end('{"status":"not_found"}');return}
  const eligibility=fixtureActionEligibility(created,action);
  if(eligibility!=='ok'){res.end(JSON.stringify({status:eligibility}));return}
  if(action.requires_target&&(p_table!==voiceTable||p_target!==voiceTarget.character_id)){
   res.end('{"status":"target_unavailable"}');return;
  }
  const deadline=created.actionRecharge.get(p_key);
  const spent=deadline<=Date.now()?0:created.actionUses.get(p_key)??0;
  if(action.uses_per_rest!==undefined&&spent>=action.uses_per_rest){
   res.end(JSON.stringify({status:deadline?'recharging':'uses_exhausted'}));return;
  }
  const resource=created.resources.find(({key})=>key===action.resource_key);
  const cost=resource?.spend_amount??0;
  const attribute=action.roll?.attribute_key;
  let attributeModifier=0;
  if((resource||attribute)&&!expireFixtureEffects(created)){res.end('{"status":"formula_error"}');return}
  if(attribute){
   const value=created.character.attributes[attribute];
   if(typeof value!=='number'){res.end('{"status":"attribute_unavailable"}');return}
   const modifiers=[...(created.definition.modifiers??[]),...(created.definition.effects??[])
    .filter(({key,modifier})=>modifier&&created.effectStates.get(key)?.active).map(({modifier})=>modifier)];
   attributeModifier=Math.trunc(modifiers.reduce((sum,modifier)=>modifier.target_key===attribute?sum+modifier.amount:sum,value));
  }
  if(resource){
   const value=resource.current-cost;
   if(value<resource.minimum){res.end('{"status":"insufficient"}');return}
   if(!updateFixtureResource(created,resource,value)){res.end('{"status":"formula_error"}');return}
  }
  const data={action_key:p_key,cost,...(action.requires_target&&{target:voiceTarget})};
  if(action.roll){
   const rolls=Array.from({length:action.roll.quantity},(_,index)=>action.roll.faces-index%action.roll.faces);
   const replacements=action.roll.reroll?rolls.map((value,index)=>
    matchesDieReroll(value,action.roll.reroll)?1+index%action.roll.faces:null):undefined;
   const finalRolls=rolls.map((value,index)=>replacements?.[index]??value);
   const kept=action.roll.keep?selectKeptDice(finalRolls,action.roll.keep):undefined;
   const counted=kept??finalRolls;
   data.roll={...action.roll,rolls,kept,replacements,total:counted.reduce((sum,value)=>sum+value,action.roll.modifier)+attributeModifier};
   if(action.roll.critical)data.roll.critical_result=classifyDiceCritical(counted,action.roll.critical);
   if(action.roll.difficulty!==undefined)data.roll.outcome=data.roll.total>=action.roll.difficulty?'success':'failure';
   if(attribute)data.roll.attribute_modifier=attributeModifier;
   const condition=created.definition.effects?.find(({key})=>key===action.roll.outcome_effects?.[data.roll.outcome]);
   if(condition){
    const next=activateFixtureConditions(created,[condition]);
    if(next.get(condition.key)!==created.effectStates.get(condition.key)){
     try{recalculateFixtureSheet(created,created.totalXp,undefined,next)}
     catch{res.end('{"status":"formula_error"}');return}
     created.effectStates=next;
     data.roll.applied_effect_key=condition.key;
    }
   }
  }
  const triggered=(created.definition.effects??[]).filter(({activate_on:rule})=>
   rule?.event==='action_used'&&rule.action_key===p_key);
  if(triggered.length){
   const next=activateFixtureConditions(created,triggered);
   try{recalculateFixtureSheet(created,created.totalXp,undefined,next)}
   catch{res.end('{"status":"formula_error"}');return}
   created.effectStates=next;
  }
  created.actionRequests.set(p_request,{data,table:p_table,executed_at:new Date().toISOString()});
  if(action.uses_per_rest!==undefined){
   created.actionUses.set(p_key,spent+1);
   // Compress minutes to six seconds in the disposable browser fixture.
   if(action.recharge_minutes&&spent+1===action.uses_per_rest)created.actionRecharge.set(p_key,Date.now()+action.recharge_minutes*6000);
   else created.actionRecharge.delete(p_key);
  }
  createdCharacters.set(p_character,created);
  res.end(JSON.stringify({status:'ok',data}));return;
 }
 if(rpc==='character_resource_state'||rpc==='character_resource_action'){
  const {p_system,p_character,p_key,p_value,p_operation,p_expected_revision}=JSON.parse(input);
  const created=createdCharacters.get(p_character);
  if(!created||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  if(!expireFixtureEffects(created)&&p_key){res.end('{"status":"formula_error"}');return}
  if(p_key){
   const resource=created.resources.find(({key})=>key===p_key);
   if(!resource){res.end('{"status":"not_found"}');return}
   if(p_expected_revision!==resource.revision){res.end('{"status":"conflict"}');return}
   let value=p_value;
   if(p_operation==='spend'){
    if(!resource.spend_amount){res.end('{"status":"invalid_input"}');return}
    value=resource.current-resource.spend_amount;
    if(value<resource.minimum){res.end('{"status":"insufficient"}');return}
   }
   if(p_operation==='recover'){
    if(!resource.recovery){res.end('{"status":"invalid_input"}');return}
    value=resource.recovery.mode==='full'?resource.maximum:Math.min(resource.maximum,resource.current+resource.recovery.amount);
   }
   if(value<resource.minimum||value>resource.maximum){res.end('{"status":"invalid_input"}');return}
   if(value!==resource.current&&!updateFixtureResource(created,resource,value)){
    res.end('{"status":"formula_error"}');return;
   }
  }
  res.end(JSON.stringify({status:'ok',data:{resources:created.resources}}));return;
 }
 if(rpc==='get_current_character_sheet'){
  const {p_system}=JSON.parse(input);
  const definition=publicationHistory.find(({active})=>active).definition;
  const steps=definition.steps.map(step=>({...step,components:step.components.filter(({access})=>access?.read!=='master')}));
  res.end(JSON.stringify(p_system===administrationSystem?{game_system_id:administrationSystem,definition:{...definition,steps}}:null));return;
 }
 if(rpc==='create_sheet_character'){
  const {p_system:game_system_id,p_name:character_name,p_attributes,p_template}=JSON.parse(input);
  if(game_system_id!==administrationSystem){res.writeHead(400);res.end('{}');return}
  const {definition:published,id:publication}=publicationHistory.find(({active})=>active);
  const template=published.creation?.templates?.find(({key})=>key===p_template);
  const attributes={...template?.values,...p_attributes};
  if(creationAnswerError(published.creation,attributes)){res.writeHead(400);res.end('{"code":"22023"}');return}
  if(published.creation?.requires_approval){
   const request_id=crypto.randomUUID();
   creationRequests.set(request_id,{id:request_id,character_name,attributes,status:'pending',publication});
   res.end(JSON.stringify({status:'pending',request_id}));return;
  }
  if(actor===newcomer.user&&game_system_id===administrationSystem&&!administration.members.some(member=>member.user_id===actor.id)){
   administration.members.push({user_id:actor.id,username:'nova',display_name:'Nova',role:'user',status:'active',joined_at:administrationTime,characters:[]});
  }
  res.end(JSON.stringify({character:createFixtureCharacter(game_system_id,character_name,attributes,published,actor.id)}));return;
 }
 if(rpc==='character_creation_requests'){
  const {p_system,p_request,p_decision}=JSON.parse(input);
  if(p_system!==administrationSystem){res.end('{"status":"forbidden"}');return}
  if(!p_request){
   const requests=[...creationRequests.values()].map(({publication,...proposal})=>proposal);
   res.end(JSON.stringify({status:'ok',data:{can_review:true,requests}}));return;
  }
  const proposal=creationRequests.get(p_request);
  if(!proposal){res.end('{"status":"not_found"}');return}
  if(proposal.status!==p_decision&&proposal.status!=='pending'){res.end('{"status":"conflict"}');return}
  if(p_decision==='approved'&&proposal.status==='pending'){
   const publication=publicationHistory.find(({active})=>active);
   if(proposal.publication!==publication.id){res.end('{"status":"conflict"}');return}
   createFixtureCharacter(p_system,proposal.character_name,proposal.attributes,publication.definition);
  }
  proposal.status=p_decision;
  res.end('{"status":"ok"}');return;
 }
 if(rpc==='respond_rpg_invitation'){
  const {p_invitation_id,p_decision,p_character_id}=JSON.parse(input);
  const accepted=p_invitation_id==='d6000000-0000-4000-8000-000000000009' && p_decision==='accept' && createdCharacters.get(p_character_id)?.ownerId===actor.id;
  res.end(JSON.stringify({status:accepted?'accepted':'not_found'}));return;
 }
 const ownCharacters=()=>[
  ...(actor===user?[phase4Hero]:[]),
  ...Array.from(createdCharacters.values()).filter(entry=>entry.ownerId===actor.id).map(entry=>entry.character)
 ];
 if(rpc==='list_my_sheet_characters'){
  const {p_system}=JSON.parse(input);
  res.end(JSON.stringify({characters:p_system===administrationSystem?ownCharacters():[]}));return;
 }
 if(url.pathname==='/rest/v1/characters'&&url.searchParams.get('game_system_id')==='eq.'+administrationSystem){
  res.end(JSON.stringify(ownCharacters()));return;
 }
 if(url.pathname==='/rest/v1/characters'&&url.searchParams.get('id')?.startsWith('eq.')
     &&url.searchParams.get('user_id')==='eq.'+actor.id&&url.searchParams.get('status')==='eq.active'){
  const entry=createdCharacters.get(url.searchParams.get('id').slice(3));
  const character={...entry?.character,user_id:actor.id};
  const selected=url.searchParams.get('select')?.split(',')??['*'];
  const projected=selected.includes('*')?character:Object.fromEntries(selected.map(key=>[key,character[key]]));
  res.end(JSON.stringify(entry?.ownerId===actor.id&&entry.character.status==='active'?[projected]:[]));return;
 }
 if(rpc==='manage_character_sheet'){res.end(JSON.stringify(sheetRpc(JSON.parse(input||'{}'))));return}
 if(rpc==='system_progression'){res.end(JSON.stringify(progressionRpc(JSON.parse(input||'{}'))));return}
 if(rpc==='character_progression_events'){
  const {p_character,p_action,p_payload}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  if(!entry){res.end('{"status":"not_found"}');return}
  const milestones=entry.definition.milestones??[];
  const level=calculateProgression(entry.rule,entry.totalXp).level;
  const choices=entry.milestoneChoices??=new Map();
  const available=(item)=>level>=(item.level??1)&&(!item.after||
    (choices.get(item.after.milestone_key)?.status==='granted'&&choices.get(item.after.milestone_key)?.choice_key===item.after.choice_key));
  if(p_action==='status'){
   res.end(JSON.stringify({status:'ok',data:{entries:milestones.map(item=>({
    key:item.key,...(choices.get(item.key)??{status:available(item)?'available':'locked'}),
   }))}}));return;
  }
  const milestone=milestones.find(({key})=>key===p_payload.milestone_key);
  const choice=milestone?.choices.find(({key})=>key===p_payload.choice_key);
  if(p_action!=='claim'||!milestone||!choice||!available(milestone)){res.end('{"status":"unavailable"}');return}
  const previous=choices.get(milestone.key);
  if(previous&&previous.choice_key!==choice.key){res.end('{"status":"conflict"}');return}
  const status=previous?.status??(milestone.level&&!milestone.requires_approval?'granted':'pending');
  if(!previous&&status==='granted'){
   for(const [key,amount] of Object.entries(choice.resources??{})){
    const balance=entry.resources.find((item)=>item.key===key);
    if(balance)updateFixtureResource(entry,balance,Math.min(balance.maximum,balance.current+amount));
   }
  }
  choices.set(milestone.key,{status,choice_key:choice.key});
  res.end(JSON.stringify({status:'ok',data:{status}}));return;
 }
 if(rpc==='manage_store_administration'){res.end(JSON.stringify(storeRpc(JSON.parse(input||'{}'))));return}
 if(rpc==='consume_character_item'){
  const {p_system,p_character,p_stack,p_request}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  if(!entry||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const previous=entry.consumptionRequests?.get(p_request);
  if(previous){
   res.end(JSON.stringify(previous.stack===p_stack?previous.result:{status:'conflict'}));return;
  }
  const next=structuredClone(entry);
  const stack=next.inventory.find(({id})=>id===p_stack);
  const item=catalog.find(({id})=>id===stack?.item_id);
  const recipe=item?.item_rules?.consumable;
  if(!stack||item?.status!=='active'||item.item_type!=='consumable'||!recipe){res.end('{"status":"unavailable"}');return}
  let recovered=0;
  if(recipe.recover){
   const resource=next.resources.find(({key})=>key===recipe.recover.resource_key);
   if(!resource){res.end('{"status":"unavailable"}');return}
   recovered=Math.min(resource.maximum-resource.current,recipe.recover.amount);
   if(!updateFixtureResource(next,resource,resource.current+recovered)){res.end('{"status":"formula_error"}');return}
  }
  const applied=(next.definition.effects??[]).filter(({key})=>recipe.apply_conditions?.includes(key));
  next.effectStates=activateFixtureConditions(next,applied);
  stack.quantity--;
  next.inventory=next.inventory.filter(({quantity})=>quantity>0);
  const result={status:'ok',data:{quantity:stack.quantity,recovered}};
  next.consumptionRequests??=new Map();
  next.consumptionRequests.set(p_request,{stack:p_stack,result});
  createdCharacters.set(p_character,next);
  res.end(JSON.stringify(result));return;
 }
 if(rpc==='change_character_equipment'){
  const {p_system,p_character,p_stack,p_request,p_equipped}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  const stack=entry?.inventory.find(({id})=>id===p_stack);
  if(!stack||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const original=entry.equipmentRequests.get(p_request);
  if(original){
   res.end(JSON.stringify(original.stack===p_stack&&original.equipped===p_equipped
    ?{status:'ok',data:{equipped:p_equipped}}:{status:'conflict'}));return;
  }
  const next=structuredClone(entry);
  let changedSlots=[];
  if(p_equipped&&!next.equipped.has(p_stack)){
   const item=catalog.find(({id})=>id===stack.item_id);
   if(!item?.equipment||!fixtureMeetsPrerequisites(next,item.equipment.prerequisites)){res.end('{"status":"ineligible"}');return}
   if([...next.equipped.values()].some(worn=>worn.slot_keys.some(key=>item.equipment.slot_keys.includes(key)))){
    res.end('{"status":"slot_occupied"}');return;
   }
   next.equipped.set(p_stack,item.equipment);
   changedSlots=item.equipment.slot_keys;
  }else if(!p_equipped){
   changedSlots=next.equipped.get(p_stack)?.slot_keys??[];
   next.equipped.delete(p_stack);
  }
  if(changedSlots.length){
   const operation=p_equipped?'equip':'unequip';
   const effects=(next.definition.effects??[]).filter(({activate_on})=>sheetEquipmentTriggerMatches(activate_on,operation,changedSlots));
   next.effectStates=activateFixtureConditions(next,effects);
  }
  try{recalculateFixtureSheet(next,next.totalXp)}catch{res.end('{"status":"formula_error"}');return}
  next.equipmentRequests.set(p_request,{stack:p_stack,equipped:p_equipped});
  createdCharacters.set(p_character,next);
  res.end(JSON.stringify({status:'ok',data:{equipped:p_equipped}}));return;
 }
 if(rpc==='get_character_equipment'){
  const {p_system,p_character}=JSON.parse(input);
  const entry=createdCharacters.get(p_character);
  if(!entry||p_system!==administrationSystem){res.end('{"status":"not_found"}');return}
  const slots=entry.definition.equipment_slots??[];
  const candidates=entry.inventory.flatMap(stack=>{
   const item=catalog.find(({id})=>id===stack.item_id);
   if(!item||item.item_type!=='equipment')return [];
   const slot_keys=item.equipment?.slot_keys??[];
   const matched=slot_keys.map(key=>slots.find(slot=>slot.key===key));
   const eligibility=item.status==='archived'?'archived':!item.equipment?'not_configured'
    :matched.some(slot=>!slot)?'slot_unavailable'
    :matched.some(slot=>slot.category_ids?.length&&!slot.category_ids.includes(item.category_id))?'category_mismatch'
    :fixtureMeetsPrerequisites(entry,item.equipment.prerequisites)?'eligible':'prerequisite_unmet';
   return [{stack_id:stack.id,item_name:item.name,slot_keys,eligibility}];
  });
  const gear=fixtureGear(entry);
  const equipped=[...entry.equipped].map(([stack_id,{slot_keys}])=>({stack_id,slot_keys}));
  res.end(JSON.stringify({status:'ok',data:{slots,candidates,equipped,active_sets:gear.sets.map(({label})=>label),modifiers:gear.modifiers}}));return;
 }
 if(url.pathname==='/rest/v1/character_inventory'){
  const characterId=url.searchParams.get('character_id')?.replace(/^eq\./,'');
  res.end(JSON.stringify(createdCharacters.get(characterId)?.inventory??[]));return;
 }
 if(url.pathname==='/rest/v1/items'){
  const ids=url.searchParams.get('id')??'';
  res.end(JSON.stringify(catalog.filter(({id})=>ids.includes(id)).map(item=>({...item,rules_data:{},is_archived:item.status==='archived'}))));return;
 }
 if(rpc==='system_administration'){res.end(JSON.stringify(administrationRpc(JSON.parse(input||'{}'))));return}
 if(rpc==='update_game_system_profile'){
  const body=JSON.parse(input||'{}');
  if(body.p_system_id!==administrationSystem){res.end(JSON.stringify({status:'not_owner',system:null}));return}
  const {p_name:name,p_description:description,p_is_public:is_public,p_play_mode:play_mode,p_tags:tags,
   p_cover_image_path:cover_image_path,p_cover_focus_x:cover_focus_x,p_cover_focus_y:cover_focus_y}=body;
  Object.assign(administration.system,{name,description,is_public,play_mode,tags,cover_image_path,cover_focus_x,cover_focus_y});
  res.end(JSON.stringify({status:'updated',system:administration.system}));return;
 }
 if(rpc==='list_system_chats'){res.end(JSON.stringify({status:'ok',chats:[]}));return}
 if(rpc==='manage_system_localities'){res.end(JSON.stringify({status:'ok',can_manage:true,rooms:[],messages:[]}));return}
 if(url.pathname==='/rest/v1/game_systems'){
  const systemId=url.searchParams.get('id');
  const items=dashboardSystems.map(system=>system.id===administrationSystem?administration.system:system)
   .filter(system=>system.is_active===(url.searchParams.get('is_active')!=='eq.false')&&(!systemId?.startsWith('eq.')||systemId===`eq.${system.id}`));
  const dailyLogin=url.searchParams.get('select')?.split(',').includes('daily_login_timezone');
  res.end(JSON.stringify(dailyLogin?items.map(system=>({...system,currency_name:'Cristais',daily_login_timezone:'UTC',daily_login_rewards_enabled:true})):items));return;
 }
 if(url.pathname==='/rest/v1/game_system_tag_catalog'){res.end(JSON.stringify(dashboardThemes));return}
 if(['/rest/v1/game_system_memberships','/rest/v1/characters'].includes(url.pathname)){res.end('[]');return}
 if(url.pathname==='/rest/v1/user_profiles'){res.end(JSON.stringify(replies.get_my_profile));return}
 if(url.pathname==='/rest/v1/notifications'){res.setHeader('Content-Range','*/0');res.end('[]');return}
 res.writeHead(404);res.end(JSON.stringify({error:'Unhandled synthetic provider route',path:url.pathname}));
});
server.listen(41901,'127.0.0.1',()=>console.log('Synthetic provider listening on loopback'));
process.on('SIGINT',()=>server.close());process.on('SIGTERM',()=>server.close());
