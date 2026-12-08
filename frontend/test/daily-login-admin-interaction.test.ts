// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { DailyLoginAdminCard } from '../src/features/daily-login/daily-login-admin-card';
import type { DailyLoginOwnerCalendar } from '../src/api';

it('edits the selected day, discards cancelled drafts, and leaves publishing to the calendar action', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const onRewardChange = vi.fn(), onSave = vi.fn();
  const system = { id: 'system', name: 'Sistema', currency_name: 'Cristais', is_active: true, daily_login_timezone: 'America/Sao_Paulo', daily_login_rewards_enabled: true };
  const calendar: DailyLoginOwnerCalendar = { system, is_active: true, items: [{ id: 'potion', name: 'Poção' }], rewards: Array.from({ length: 7 }, (_, index) => ({ weekday: index + 1, item_id: 'potion', item_name: 'Poção', quantity: index + 1 })) };
  const click = async (element: HTMLElement) => { await act(async () => { element.focus(); element.click(); }); };
  const setQuantity = async (value: string) => {
    const input = host.querySelector<HTMLInputElement>('#daily-day-quantity')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  try {
    await act(async () => root.render(createElement(DailyLoginAdminCard, { systems: [{ system, is_owner: true, can_manage: true, characters: [], today: null }], selectedSystemId: system.id, calendar, loading: false, saving: false, message: null, messageIsError: false, onSystemChange: vi.fn(), onRewardChange, onActiveChange: vi.fn(), onSave })));
    const tiles = host.querySelectorAll<HTMLButtonElement>('[aria-haspopup="dialog"]');
    expect(tiles).toHaveLength(7);
    await click(tiles[1]!);
    expect(host.querySelector('dialog')!.open).toBe(true);
    expect(host.querySelector('dialog h2')!.textContent).toContain('Terça-feira');
    await setQuantity('8');
    await click([...host.querySelectorAll('button')].find(button => button.textContent === 'Cancelar')!);
    expect(onRewardChange).not.toHaveBeenCalled();
    await click(tiles[1]!);
    expect(host.querySelector<HTMLInputElement>('#daily-day-quantity')!.value).toBe('2');
    await setQuantity('9');
    await click([...host.querySelectorAll('button')].find(button => button.textContent === 'Aplicar alteração')!);
    expect(onRewardChange.mock.calls).toEqual([[2, 'item_id', 'potion'], [2, 'quantity', 9], [2, 'currency_amount', 0]]);
    expect(host.querySelector('dialog')).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  }
});

it('edits and copies money-only rewards without publishing or creating an item',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;};const host=document.createElement('div');document.body.append(host);const root=createRoot(host),onRewardChange=vi.fn(),onSave=vi.fn();const system={id:'s',name:'Sistema',currency_name:'Runas',is_active:true,daily_login_timezone:'America/Sao_Paulo',daily_login_rewards_enabled:true};const calendar={system,is_active:true,items:[],rewards:Array.from({length:7},(_,i)=>({weekday:i+1,item_id:null,item_name:null,quantity:0,currency_amount:5}))};
 try{await act(async()=>root.render(createElement(DailyLoginAdminCard,{systems:[{system,is_owner:true,can_manage:true,characters:[],today:null}],selectedSystemId:'s',calendar,loading:false,saving:false,message:null,messageIsError:false,onSystemChange:vi.fn(),onRewardChange,onActiveChange:vi.fn(),onSave})));await act(async()=>host.querySelector<HTMLButtonElement>('[aria-haspopup=dialog]')!.click());expect(host.querySelector<HTMLSelectElement>('#daily-day-item')!.value).toBe('');expect(host.querySelector<HTMLInputElement>('#daily-day-quantity')!.disabled).toBe(true);await act(async()=>{const input=host.querySelector('#daily-day-currency')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'10.5');input.dispatchEvent(new Event('input',{bubbles:true}));});await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Aplicar alteração')!.click());expect(onRewardChange.mock.calls).toEqual([[1,'item_id',null],[1,'quantity',0],[1,'currency_amount',10.5]]);onRewardChange.mockClear();const checkbox=[...host.querySelectorAll('label')].find(l=>l.textContent==='Terça-feira')!.querySelector<HTMLInputElement>('input')!;await act(async()=>checkbox.click());await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Copiar para dias selecionados')!.click());expect(onRewardChange.mock.calls).toEqual([[2,'item_id',null],[2,'quantity',0],[2,'currency_amount',5]]);expect(onSave).not.toHaveBeenCalled();}finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();Reflect.deleteProperty(HTMLDialogElement.prototype,'showModal');Reflect.deleteProperty(HTMLDialogElement.prototype,'close');}
});
