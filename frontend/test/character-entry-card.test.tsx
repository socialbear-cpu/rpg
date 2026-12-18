// @vitest-environment jsdom
import {act,createElement as h} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {CharacterEntry} from '../src/features/characters/character-entry';
const api=vi.hoisted(()=>({sheet:vi.fn(),characters:vi.fn(),create:vi.fn()}));
vi.mock('../src/api',()=>({getGameSystems:async()=>({systems:[{id:'s',name:'Sistema',is_public:true}]}),getMySystemMemberships:async()=>({memberships:[]}),getCharacterSheet:api.sheet,getSystemCharacters:api.characters,createSystemCharacter:api.create,getCharacterExperience:async()=>({level:1}),requestSystemAccess:vi.fn(),respondToSocialInvitation:vi.fn()}));
vi.mock('../src/features/shell/app-header',()=>({AppHeader:()=>null}));
vi.mock('../src/features/social/invite-friend-control',()=>({InviteFriendControl:()=>null}));
vi.mock('../src/features/characters/character-form',()=>({CharacterForm:({onSubmit}:any)=>h('button',{onClick:()=>onSubmit('Nova',{class:'mage'},'preset')},'Salvar personagem')}));
vi.mock('next/link',()=>({default:({children,...props}:any)=>h('a',props,children)}));
const sheet=(label:string)=>({definition:{version:1,steps:[{key:'identity',label:'Identidade',position:0,components:[{key:'class',label,type:'single_select',required:false,position:0,width:'full',show_on_card:true,options:[{label:'Maga vinculada',value:'mage'}]}]}]}});
const character=(id:string)=>({id,game_system_id:'s',character_name:id==='new'?'Nova':'Anterior',attributes:{class:'mage'},status:'active'});
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.resetAllMocks();api.sheet.mockImplementation(async(_s:string,id?:string)=>sheet(id?'Classe vinculada':'Classe ativa'));api.characters.mockResolvedValue({characters:[]});api.create.mockResolvedValue({character:character('new')});host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
const click=async(text:string)=>act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===text)!.click());
async function create(){await act(async()=>root.render(h(CharacterEntry,{systemId:'s',push:vi.fn()})));await click('Criar personagem');await click('Salvar personagem');}
it('submits the selected template and confirms a pending creation request', async () => {
  api.create.mockResolvedValue({ request_id: 'request', status: 'pending' });
  await create();
  expect(api.create).toHaveBeenCalledWith('s', {
    character_name: 'Nova', attributes: { class: 'mage' }, creation_template: 'preset',
  });
  expect(host.querySelector('[role="status"]')?.textContent).toBe('Pedido de criação enviado para aprovação.');
  expect(host.querySelector('.character-card')).toBeNull();
});
it('loads the new character bound card definition without reloading the gallery',async()=>{await create();expect(host.querySelector('.character-card-detail')?.textContent).toBe('Classe vinculadaMaga vinculada');});
it('does not replace a new bound definition when older gallery reads finish later',async()=>{let finish!:(value:ReturnType<typeof sheet>)=>void;api.characters.mockResolvedValue({characters:[character('old')]});api.sheet.mockImplementation((_s:string,id?:string)=>id==='old'?new Promise(resolve=>{finish=resolve;}):Promise.resolve(sheet(id?'Classe vinculada':'Classe ativa')));await create();await act(async()=>finish(sheet('Classe antiga')));expect([...host.querySelectorAll('.character-card')].find(card=>card.textContent?.includes('Nova'))?.querySelector('.character-card-detail')?.textContent).toBe('Classe vinculadaMaga vinculada');});
it('keeps successful creation and allows retry when the bound sheet read fails',async()=>{api.sheet.mockImplementation((_s:string,id?:string)=>id?Promise.reject(Error('Rede indisponível')):Promise.resolve(sheet('Classe ativa')));await create();expect(host.textContent).toContain('Nova');expect(host.querySelector('.character-card-detail')).toBeNull();expect(host.textContent).toContain('Não foi possível carregar a ficha do novo personagem.');api.sheet.mockResolvedValue(sheet('Classe vinculada'));await click('Tentar carregar ficha novamente');expect(host.querySelector('.character-card-detail')?.textContent).toBe('Classe vinculadaMaga vinculada');expect(api.create).toHaveBeenCalledTimes(1);});
it('keeps the first character retry available after another character sheet loads',async()=>{
  api.create.mockResolvedValueOnce({character:character('new')}).mockResolvedValueOnce({character:character('second')});
  api.sheet.mockImplementation((_s:string,id?:string)=>id==='new'?Promise.reject(Error('Rede indisponível')):Promise.resolve(sheet(id?'Classe segunda':'Classe ativa')));
  await create();
  await click('Criar personagem');await click('Salvar personagem');
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
  const retry=[...host.querySelectorAll('button')].find(button=>button.textContent==='Tentar carregar ficha novamente');
  expect(retry).toBeDefined();
  api.sheet.mockResolvedValue(sheet('Classe recuperada'));
  await act(async()=>retry!.click());
  expect([...host.querySelectorAll('.character-card')].find(card=>card.textContent?.includes('Nova'))?.querySelector('.character-card-detail')?.textContent).toBe('Classe recuperadaMaga vinculada');
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(0);
});
it('offers independent retries for two concurrent sheet failures',async()=>{
  const failures:Record<string,(reason:Error)=>void>={};
  api.create.mockResolvedValueOnce({character:character('new')}).mockResolvedValueOnce({character:character('second')});
  api.sheet.mockImplementation((_s:string,id?:string)=>id?new Promise((_resolve,reject)=>{failures[id]=reject;}):Promise.resolve(sheet('Classe ativa')));
  await create();await click('Criar personagem');await click('Salvar personagem');
  await act(async()=>{failures.new(Error('Primeira falha'));failures.second(Error('Segunda falha'));});
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(2);
  const retries=()=>[...host.querySelectorAll('button')].filter(button=>button.textContent==='Tentar carregar ficha novamente');
  expect(retries()).toHaveLength(2);
  api.sheet.mockImplementation(async(_s:string,id:string)=>sheet(id==='new'?'Classe primeira recuperada':'Classe segunda recuperada'));
  await act(async()=>retries()[0]!.click());
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
  await act(async()=>retries()[0]!.click());
  expect([...host.querySelectorAll('.character-card-detail')].map(detail=>detail.textContent)).toEqual(expect.arrayContaining(['Classe primeira recuperadaMaga vinculada','Classe segunda recuperadaMaga vinculada']));
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(0);
});
