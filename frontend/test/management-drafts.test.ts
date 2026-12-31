// @vitest-environment jsdom
import {act,createElement as h} from 'react';
import {createRoot} from 'react-dom/client';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {SystemManagementPage} from '../src/features/system-management/system-management-page';
const mocks=vi.hoisted(()=>({xp:vi.fn(),calendar:vi.fn(),context:vi.fn(),xpLoad:vi.fn(),calendarLoad:vi.fn(),systemId:'s',router:{replace:vi.fn(),push:vi.fn()}}));
vi.mock('next/navigation',()=>({useRouter:()=>mocks.router,useParams:()=>({systemId:mocks.systemId}),usePathname:()=>'/dashboard'}));
vi.mock('next/link',()=>({default:(p:Record<string,unknown>)=>h('a',p)}));
vi.mock('../src/supabase-auth',()=>({hasSession:()=>true,sendDeletionEmailLink:vi.fn()}));
vi.mock('../src/api',()=>({getGameSystemCoverUrl:()=>null,getSystemManagementContext:mocks.context,ApiError:class extends Error{},getOwnerExperienceSettings:mocks.xpLoad,getOwnerDailyLoginCalendar:mocks.calendarLoad,saveOwnerExperienceSettings:mocks.xp,saveOwnerDailyLoginCalendar:mocks.calendar,setSystemModerator:vi.fn(),updateGameSystemLifecycle:vi.fn()}));
vi.mock('../src/api/progression',()=>({getProgressionSettings:async()=>({active_version:{id:'v',revision:1,rule:{mode:'linear',cost:100},created_at:'2026-12-07T12:00:00Z'},existing_characters:0}),previewProgression:vi.fn(),publishProgression:vi.fn()}));
vi.mock('../src/api/system-administration',()=>({getAdministrativeOverview:async()=>({counts:{members:0,characters:0,localities:0},upcoming_events:[],activities:[],pending_configuration:[]}),getAdministrativeMembers:async()=>({members:[],total:0,page:1,page_size:20})}));
vi.mock('../src/features/shell/app-header',()=>({AppHeader:()=>null}));
vi.mock('../src/features/shell/page-navigation',()=>({PageNavigation:()=>null}));
vi.mock('../src/features/shell/modal',()=>({Modal:({open,children,actions}:{open:boolean;children:unknown;actions:unknown})=>open?h('div',{role:'dialog'},children as never,actions as never):null}));
vi.mock('../src/features/system-management/system-details-editor',()=>({SystemDetailsEditor:()=>null}));
vi.mock('../src/features/system-creation/system-sheet-editor',()=>({SystemSheetEditor:()=>null}));
vi.mock('../src/features/store/store-admin-card',()=>({SystemStoreAdmin:()=>null}));
vi.mock('../src/features/system-events/system-events-card',()=>({SystemEventsCard:()=>null}));
vi.mock('../src/features/system-membership/system-membership-card',()=>({SystemMembershipCard:()=>null}));
vi.mock('../src/features/experience/experience-admin-card',()=>({ExperienceAdminCard:(p:{hasUnsavedChanges?:boolean;onXpPerLevelChange:(n:number)=>void;onSave:(e:Event)=>void})=>h('form',{id:'xp',onSubmit:p.onSave},p.hasUnsavedChanges?'XP pendente':'XP salvo',h('button',{type:'button',onClick:()=>p.onXpPerLevelChange(200)},'Editar XP'),h('button',{type:'submit'},'Salvar XP'))}));
vi.mock('../src/features/daily-login/daily-login-admin-card',()=>({DailyLoginAdminCard:(p:{hasUnsavedChanges?:boolean;onActiveChange:(b:boolean)=>void;onSave:(e:Event)=>void})=>h('form',{id:'calendar',onSubmit:p.onSave},p.hasUnsavedChanges?'Calendário pendente':'Calendário salvo',h('button',{type:'button',onClick:()=>p.onActiveChange(false)},'Editar calendário'),h('button',{type:'submit'},'Salvar calendário'))}));
vi.mock('../src/features/system-management/system-localities',()=>({SystemLocalities:({systemId}:{systemId:string})=>h('div',null,'Chats de '+systemId)}));
const ownerContext={system:{id:'s',name:'Crônicas',description:null,is_active:true,is_public:true},access:{is_platform_admin:false,memberships:[{game_system_id:'s',role:'owner'}]},capabilities:{enter:true,manageSettings:true,configureRooms:true,createRooms:true,organizeLocalities:true}};
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.resetAllMocks();mocks.systemId='s';mocks.context.mockResolvedValue(ownerContext);mocks.xpLoad.mockResolvedValue({game_system_id:'s',xp_per_level:100,sources:[]});mocks.calendarLoad.mockResolvedValue({system:{id:'s'},is_active:true,items:[{id:'item'}],rewards:Array.from({length:7},(_,i)=>({weekday:i+1,item_id:'item',quantity:1,currency_amount:0}))});history.replaceState(null,'','/dashboard/systems/s/manage#overview');host=document.createElement('div');document.body.append(host);root=createRoot(host)});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals()});
async function settle() {
  await act(async () => { await vi.dynamicImportSettled(); });
}
async function render() {
  await act(async () => root.render(h(SystemManagementPage)));
  await settle();
}
async function openIdentity() {
  await vi.waitFor(() => expect(host.querySelector('#management-overview-presentation')).not.toBeNull());
}
async function click(text: string) {
  const button = [...host.querySelectorAll('button')].find(b => b.textContent === text);
  expect(button, text).toBeDefined();
  await act(async () => button!.click());
  await settle();
}
describe('management navigation and drafts',()=>{
 it('loads XP and calendar only after opening their topics',async()=>{await render();await openIdentity();expect(mocks.xpLoad).not.toHaveBeenCalled();expect(mocks.calendarLoad).not.toHaveBeenCalled();await click('Regras');expect(mocks.xpLoad).not.toHaveBeenCalled();expect(mocks.calendarLoad).not.toHaveBeenCalled();await click('Experiência');expect(mocks.xpLoad).toHaveBeenCalledWith('s');expect(mocks.calendarLoad).not.toHaveBeenCalled();await click('Campanha');await click('Recompensas diárias');expect(mocks.calendarLoad).toHaveBeenCalledWith('s')});
 it('lets moderators configure rooms without exposing owner sections',async()=>{mocks.context.mockResolvedValue({...ownerContext,capabilities:{enter:true,manageSettings:false,configureRooms:true,createRooms:false,organizeLocalities:false}});await render();await settle();expect(host.textContent).toContain('Chats de s');expect(host.querySelector('#management-tab-settings')).toBeNull();expect(location.hash).toBe('#localities')});
 it('opens localities directly from a URL',async()=>{history.replaceState(null,'','#localities');await render();await settle();expect(host.textContent).toContain('Chats de s')});
 it('does not elevate global admins to locality owners',async()=>{mocks.context.mockResolvedValue({...ownerContext,capabilities:{...ownerContext.capabilities,configureRooms:false,organizeLocalities:false}});await render();await click('Comunicação');expect(host.textContent).toContain('Somente o dono do sistema');expect(host.textContent).not.toContain('Chats de s')});
 it('keeps XP dirty after failed save',async()=>{mocks.xp.mockRejectedValueOnce(new Error('Falha')).mockResolvedValue({});await render();await click('Regras');await click('Experiência');await click('Editar XP');await click('Salvar XP');expect(host.textContent).toContain('XP pendente');await click('Salvar XP');expect(host.textContent).toContain('XP salvo')});
 it('confirms calendar changes before leaving and preserves them when staying',async()=>{await render();await click('Regras');await click('Campanha');await click('Recompensas diárias');await click('Editar calendário');await click('Pessoas');expect(location.hash).toBe('#game/rewards');await click('Permanecer na página');expect(host.textContent).toContain('Calendário pendente');await click('Pessoas');await click('Descartar alterações');expect(location.hash).toBe('#people')});
 it('ignores an old system response after switching systems',async()=>{let resolve!:(value:unknown)=>void;mocks.context.mockReturnValueOnce(new Promise(r=>{resolve=r}));await render();mocks.systemId='b';mocks.context.mockResolvedValue({...ownerContext,system:{...ownerContext.system,id:'b',name:'Segundo'}});await render();await act(async()=>resolve(ownerContext));expect(host.querySelector('.system-management-codex-name')?.textContent).toBe('Segundo')});
});
