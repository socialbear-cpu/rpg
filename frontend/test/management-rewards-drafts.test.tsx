// @vitest-environment jsdom
import {act,createElement as h,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {DailyLoginAdminCard} from '../src/features/daily-login/daily-login-admin-card';
import {buildDailyLoginSchedule,changeDailyLoginReward} from '../src/features/daily-login/daily-login-calendar-model';
import {ManagementDraftsProvider,useManagementDraft,useManagementDrafts} from '../src/features/system-management/management-drafts-provider';
import type {DailyLoginOwnerCalendar} from '../src/api';
vi.mock('../src/features/shell/modal',()=>({Modal:({open,title,children,actions}:{open:boolean;title:string;children:never;actions:never})=>open?h('section',{'data-title':title},children,actions):null}));
const calendar:DailyLoginOwnerCalendar={system:{id:'s',name:'Mundo',is_active:true,currency_name:'Moeda',daily_login_timezone:'America/Sao_Paulo',daily_login_rewards_enabled:true},is_active:true,items:[{id:'item',name:'Poção'}],rewards:Array.from({length:7},(_,i)=>({weekday:i+1,item_id:i===6?'':'item',item_name:'Poção',quantity:1,currency_amount:0}))};
let saves=0;
function Editor(){
 const [value,setValue]=useState(calendar),[saved,setSaved]=useState(''),[xp,setXp]=useState(false),[left,setLeft]=useState(false);
 const drafts=useManagementDrafts();
 useManagementDraft('calendar',{dirty:JSON.stringify(value)!==saved,saving:false,save:async()=>{if(!buildDailyLoginSchedule(value))return false;saves++;setSaved(JSON.stringify(value));return true;},discard:()=>setValue(calendar)});
 useManagementDraft('xp',{dirty:xp,saving:false,save:async()=>{setXp(false);return true;},discard:()=>setXp(false)});
 return h('div',null,h('button',{onClick:()=>setXp(true)},'Editar XP'),h('output',null,xp?'XP pendente':'XP salvo'),h('button',{onClick:()=>drafts!.requestNavigation(()=>setLeft(true))},'Sair'),left?'Saiu':null,h(DailyLoginAdminCard,{systems:[{system:calendar.system,can_manage:true,is_owner:true}],selectedSystemId:'s',calendar:value,loading:false,saving:false,message:null,messageIsError:false,onSystemChange:()=>{},onRewardChange:(day,field,newValue)=>setValue(old=>changeDailyLoginReward(old,day,field,newValue)),onActiveChange:()=>{},onSave:()=>{}}));
}
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(async()=>{saves=0;vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);host=document.createElement('div');document.body.append(host);root=createRoot(host);await act(async()=>root.render(h(ManagementDraftsProvider,null,h(Editor))));});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function click(label:string){await act(async()=>[...host.querySelectorAll('button')].find(button=>button.textContent===label||button.getAttribute('aria-label')===label)!.click());}
it('closes an untouched reward editor without resolving unrelated XP drafts',async()=>{
 await click('Editar XP');await act(async()=>host.querySelector<HTMLButtonElement>('[aria-label*="Domingo"]')!.click());await click('Cancelar');expect(host.querySelector('[data-title="Alterações não salvas"]')).toBeNull();expect(host.querySelector('output')!.textContent).toBe('XP pendente');
});
it('applies the last missing day before validating and saving its parent calendar',async()=>{
 await act(async()=>host.querySelector<HTMLButtonElement>('[aria-label*="Domingo"]')!.click());
 await act(async()=>{const select=host.querySelector<HTMLSelectElement>('#daily-day-item')!;select.value='item';select.dispatchEvent(new Event('change',{bubbles:true}));});
 await click('Sair');await click('Salvar e continuar');expect(host.textContent).toContain('Saiu');expect(saves).toBe(1);
});
