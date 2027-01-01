// @vitest-environment jsdom
import {act,createElement,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {SystemLocalities} from '../src/features/system-management/system-localities';
const mocks=vi.hoisted(()=>({commands:vi.fn(),list:vi.fn(),detail:vi.fn(),save:vi.fn(),reorder:vi.fn(),members:vi.fn(),characters:vi.fn()}));
vi.mock('../src/api/client',()=>({jsonRequest:mocks.commands}));
vi.mock('../src/api',()=>({getSystemCharacters:mocks.characters}));
vi.mock('../src/api/system-administration',()=>({getAdministrativeMembers:mocks.members,getAdministrativeLocations:mocks.list,getAdministrativeLocation:mocks.detail,saveAdministrativeLocation:mocks.save,reorderAdministrativeLocations:mocks.reorder,changeAdministrativeLocationStatus:vi.fn(),removeAdministrativeParticipant:vi.fn(),uploadLocalityImage:vi.fn(),deleteLocalityImage:vi.fn(),localityImageFileError:vi.fn()}));
vi.mock('../src/features/shell/modal',()=>({Modal:({title,children}:{title:string;children:ReactNode})=>createElement('section',{'data-editor':true},createElement('h2',null,title),children)}));
const room={id:'room',name:'Taverna',description:null,kind:'locality' as const,status:'active' as const,featured:false,sort_order:0,is_visible:true,image_path:null,max_players:5,player_count:2};
const roles=[{role:'user' as const,view:true,enter:true,write:false}];
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.resetAllMocks();mocks.members.mockResolvedValue({members:[],total:0,page:1,page_size:100});mocks.list.mockResolvedValue({locations:[room],total:1,page:1,page_size:20});mocks.detail.mockResolvedValue({location:room,settings:{max_players:5,roles,users:[]},members:[],participants:[]});mocks.save.mockResolvedValue({status:'ok',location_id:'new-room'});mocks.reorder.mockResolvedValue({status:'ok'});host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function render(allowOrganization=true){await act(async()=>root.render(createElement(SystemLocalities,{systemId:'system',allowOrganization,onMapAccessLost:vi.fn()})));}
async function click(label:string){const button=[...host.querySelectorAll('button')].find(button=>button.textContent===label||button.getAttribute('aria-label')===label);expect(button,`Missing button: ${label}`).toBeDefined();await act(async()=>button!.click());}
async function change(selector:string,value:string){const input=host.querySelector<HTMLInputElement>(selector)!;await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});}
const name=(value:string)=>change('section[aria-label="Criar chat"] input[name="name"]',value);
async function submit(editor='section[aria-label="Criar chat"]'){await act(async()=>{host.querySelector(editor+' form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});}
describe('localities in system settings',()=>{
 it('lets only the owner manage commands without a character', async () => {
  await render(false);
  expect(host.textContent).not.toContain('Comandos de Taverna');
  mocks.commands.mockResolvedValue({commands:[]});
  await act(async()=>root.render(createElement(SystemLocalities,{systemId:'system',isOwner:true,onMapAccessLost:vi.fn()})));
  await click('Comandos de Taverna');
  await change('[data-editor] input','/x1');
  const action=host.querySelector<HTMLSelectElement>('[data-editor] select')!;
  await act(async()=>{action.value='duel';action.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(host.textContent).toContain('Só os dois personagens');
  const response=host.querySelector('textarea')!;
  await act(async()=>{
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(response,'Desafio {alvo}!');
   response.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await submit('[data-editor]');
  expect(mocks.commands).toHaveBeenLastCalledWith('/api/v1/owner/chats/room/commands','POST',{action:'save',name:'/x1',effect:'duel',spectators:false,response:'Desafio {alvo}!'});
  expect(host.textContent).toContain('Comando salvo.');
  await change('[data-editor] input','/treinar');
  await change('[data-editor] input[type="number"]','2');
  await act(async()=>{
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(response,'Treino');
   response.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await submit('[data-editor]');
  expect(mocks.commands).toHaveBeenLastCalledWith('/api/v1/owner/chats/room/commands','POST',expect.objectContaining({name:'/treinar',rules:{level:2}}));
 });
 it('keeps presentation and duel controls in owner chat settings',async()=>{
  const tools={presentation:{theme:'forest',rules:'Respeito',notice:'Bem-vindos'},matches:[{arena:'arena',first:'Lua',second:'Sol',decision:'active'}]};
  mocks.commands.mockResolvedValueOnce({commands:[]}).mockResolvedValue(tools);
  await act(async()=>root.render(createElement(SystemLocalities,{systemId:'system',isOwner:true,onMapAccessLost:vi.fn()})));
  await click('Comandos de Taverna');
  const details=host.querySelector<HTMLDetailsElement>('[data-editor] details:last-child')!;
  await act(async()=>{details.open=true;details.dispatchEvent(new Event('toggle'));});
  expect(host.textContent).toContain('Vitória de Lua');
  await click('Salvar ambiente');
  expect(mocks.commands).toHaveBeenLastCalledWith('/api/v1/owner/chats/room/tools','POST',{action:'presentation',...tools.presentation});
  expect(mocks.characters).not.toHaveBeenCalled();
 });
 it('edits capacity and role permissions without leaving localities',async()=>{await render();await click('Editar Taverna');await change('input[type="number"]','8');const user=[...host.querySelectorAll('fieldset')].find(field=>field.querySelector('legend')?.textContent==='User')!;await act(async()=>user.querySelectorAll<HTMLInputElement>('input')[2]!.click());await click('Salvar chat');expect(mocks.save).toHaveBeenCalledWith('system','room',expect.objectContaining({max_players:8,roles:[{role:'user',view:true,enter:true,write:true}],users:[]}));expect(host.querySelector('main')).toBeNull();expect(host.querySelector('a[href$="/rooms"]')).toBeNull();});
 it('keeps creation and configuration available without a character',async()=>{await render();expect(host.textContent).toContain('Criar chat');await click('Editar Taverna');expect(host.querySelector('input[type="number"]')).not.toBeNull();expect(mocks.detail).toHaveBeenCalledWith('system','room');expect(mocks.characters).not.toHaveBeenCalled();});
 it('creates a room with permissions in the unified locality editor',async()=>{await render();await click('Criar chat');await name('Bosque');await submit();expect(mocks.save).toHaveBeenCalledWith('system',null,expect.objectContaining({name:'Bosque',kind:'locality',max_players:null,roles:[{role:'owner',view:true,enter:true,write:true},{role:'mod',view:true,enter:true,write:true},{role:'user',view:true,enter:true,write:true}],users:[]}));expect(host.querySelector('section[aria-label="Criar chat"]')).toBeNull();});
 it('does not offer creation to moderators but keeps access configuration',async()=>{await render(false);expect(host.textContent).not.toContain('Criar chat');expect(host.textContent).not.toContain('Organizar ordem');await click('Editar Taverna');expect(host.querySelector('input[type="number"]')).not.toBeNull();expect(host.querySelector('input[name="name"]')).toBeNull();expect(host.textContent).not.toContain('Organização e imagem');expect(mocks.characters).not.toHaveBeenCalled();});
 it('creates a highlighted locality with explicit member access without a character',async()=>{await render();await click('Criar chat');await name(' Bosque ');const featured=[...host.querySelectorAll('label')].find(label=>label.textContent==='Em destaque')!.querySelector<HTMLInputElement>('input')!;await act(async()=>featured.click());await submit();expect(mocks.save).toHaveBeenCalledWith('system',null,expect.objectContaining({name:'Bosque',description:null,kind:'locality',featured:true,is_visible:true,max_players:null,roles:expect.arrayContaining([{role:'user',view:true,enter:true,write:true}])}));expect(host.querySelector('section[aria-label="Criar chat"]')).toBeNull();});
 it('makes a newly created locality immediately available for editing',async()=>{await render();await click('Criar chat');await name('Bosque');mocks.list.mockResolvedValue({locations:[{...room,id:'new-room',name:'Bosque'}],total:1,page:1,page_size:20});await submit();expect(host.textContent).toContain('Editar Bosque');expect(mocks.list).toHaveBeenCalledTimes(2);});
 it('organizes existing localities without changing permissions',async()=>{const other={...room,id:'other',name:'Arena',kind:'arena',sort_order:1};mocks.list.mockResolvedValue({locations:[room,other],total:2,page:1,page_size:20});await render();await click('Organizar ordem');await click('Mover Taverna para baixo');await click('Salvar ordem');expect(mocks.reorder).toHaveBeenCalledWith('system',['other','room']);expect(mocks.save).not.toHaveBeenCalled();expect(mocks.detail).not.toHaveBeenCalled();});
 it('retains the form and draft when saving fails',async()=>{mocks.save.mockRejectedValue(Error('Falha ao salvar'));await render();await click('Criar chat');await name('Bosque');await submit();expect(host.querySelector<HTMLInputElement>('section[aria-label="Criar chat"] input[name="name"]')?.value).toBe('Bosque');expect(host.querySelector('[role="alert"]')?.textContent).toContain('Falha ao salvar');});
 it('allows an owner without characters to organize localities',async()=>{await render();expect(host.textContent).toContain('Criar chat');expect(host.textContent).toContain('Organizar ordem');expect(host.textContent).not.toContain('Crie um personagem');expect(mocks.characters).not.toHaveBeenCalled();expect(mocks.list).toHaveBeenCalledWith('system',expect.objectContaining({page:1,page_size:20}));});
 it('offers retry when locality loading fails',async()=>{mocks.list.mockRejectedValueOnce(Error('Falha ao carregar'));await render();expect(host.querySelector('[role="alert"]')?.textContent).toContain('Falha ao carregar');await click('Tentar novamente');expect(host.textContent).toContain('Editar Taverna');});
 it('keeps owner actions hidden for restricted capability and failed authorization',async()=>{mocks.list.mockRejectedValue(Error('Acesso negado'));await render(false);expect(host.textContent).not.toContain('Criar chat');expect(host.textContent).not.toContain('Organizar ordem');expect(host.textContent).not.toContain('Editar Taverna');expect(host.querySelector('[role="alert"]')?.textContent).toContain('Acesso negado');});
 it('shows loading while waiting for authorized locality data',async()=>{let resolve!:(value:unknown)=>void;mocks.list.mockReturnValueOnce(new Promise(done=>{resolve=done;}));await render();expect(host.textContent).not.toContain('Editar Taverna');expect(host.querySelector('[aria-label="Carregando…"]')).not.toBeNull();await act(async()=>resolve({locations:[room],total:1,page:1,page_size:20}));expect(host.textContent).toContain('Editar Taverna');});
});
