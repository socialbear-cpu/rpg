// @vitest-environment jsdom
import {act,createElement as h,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {SystemEventsCard} from '../src/features/system-events/system-events-card';
import {RoomSettingsEditor} from '../src/features/chats/room-settings';
import {ManagementDraftsProvider,useManagementDrafts} from '../src/features/system-management/management-drafts-provider';
const mocks=vi.hoisted(()=>({events:vi.fn(),saveEvent:vi.fn(),settings:vi.fn(),saveSettings:vi.fn()}));
vi.mock('../src/api',()=>({getSystemEvents:mocks.events,updateSystemEvent:mocks.saveEvent,createSystemEvent:mocks.saveEvent,deleteSystemEvent:vi.fn(),startSystemEvent:vi.fn(),getRoomSettings:mocks.settings,saveRoomSettings:mocks.saveSettings,ApiError:class extends Error{}}));
vi.mock('../src/features/shell/modal',()=>({Modal:({open,children,actions}:{open:boolean;children:never;actions:never})=>open?h('div',{role:'dialog'},children,actions):null}));
const event=(id:string)=>({id,game_system_id:'s',title:id,description:null,starts_at:'2026-12-12T18:00:00Z',ends_at:'2026-12-12T20:00:00Z',started_at:null});
const settings={chat:{id:'r',name:'Sala',max_players:5},roles:[{role:'owner',view:true,enter:true,write:true},{role:'user',view:true,enter:true,write:false}],users:[],members:[]};
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
function Exit(){const drafts=useManagementDrafts();const [left,setLeft]=useState(false);return h('div',null,h('button',{onClick:()=>drafts!.requestNavigation(()=>setLeft(true))},'Sair'),left?'Saiu':'Aqui');}
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.resetAllMocks();mocks.events.mockResolvedValue({events:[event('A'),event('B')]});mocks.settings.mockResolvedValue(settings);host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function render(child:ReturnType<typeof h>){await act(async()=>root.render(h(ManagementDraftsProvider,null,child,h(Exit))));}
async function click(label:string){await act(async()=>[...host.querySelectorAll('button')].find(button=>button.getAttribute('aria-label')===label||button.textContent===label)!.click());}
async function edit(value:string){await act(async()=>{const input=host.querySelector('input')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});}
it('confirms before replacing or canceling an event draft',async()=>{
 await render(h(SystemEventsCard,{systemId:'s',canManage:true}));await click('Editar evento A');await edit('Rascunho A');await click('Editar evento B');expect(host.querySelector('input')?.value).toBe('Rascunho A');expect(host.querySelector('[role=dialog]')).not.toBeNull();
 await click('Permanecer na página');await click('Cancelar edição');expect(host.querySelector('[role=dialog]')).not.toBeNull();await click('Descartar alterações');expect(host.querySelector('input')?.value).toBe('');
});
it('disables event editing while saving and preserves the submitted draft on failure',async()=>{
 let reject!:(reason:Error)=>void;mocks.saveEvent.mockReturnValue(new Promise((_resolve,fail)=>{reject=fail}));
 await render(h(SystemEventsCard,{systemId:'s',canManage:true}));await click('Editar evento A');await edit('Rascunho');await click('Salvar evento');expect(host.querySelector('input')!.matches(':disabled')).toBe(true);expect(host.querySelector('[aria-label="Editar evento B"]')).toBeNull();await act(async()=>reject(new Error('Offline')));expect(host.querySelector('input')!.value).toBe('Rascunho');
});
it('treats room role order as irrelevant after a successful save',async()=>{
 mocks.saveSettings.mockImplementation(async(_id,input)=>({...settings,roles:input.roles.slice().sort((a:{role:string},b:{role:string})=>a.role.localeCompare(b.role))}));
 await render(h(RoomSettingsEditor,{chatId:'r',onClose:vi.fn(),onSaved:vi.fn()}));const owner=host.querySelectorAll('input[type=checkbox]')[0]!;await act(async()=> (owner as HTMLInputElement).click());await click('Salvar permissões');await click('Sair');expect(host.textContent).toContain('Saiu');expect(host.querySelector('[role=dialog]')).toBeNull();
});
it('retains room fields after a failed PUT and retries without remounting',async()=>{
 mocks.saveSettings.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({...settings,chat:{...settings.chat,max_players:8}});
 await render(h(RoomSettingsEditor,{chatId:'r',onClose:vi.fn(),onSaved:vi.fn()}));await edit('8');await click('Salvar permissões');expect(host.querySelector('input')!.value).toBe('8');await click('Salvar permissões');await click('Sair');expect(host.textContent).toContain('Saiu');
});
