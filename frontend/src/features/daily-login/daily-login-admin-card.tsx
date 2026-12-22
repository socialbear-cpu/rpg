'use client';
import { UiIcon } from '../shell/ui-icon';

import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { BifrostLoading } from '../loading/bifrost-loading';
import { StatusNotice } from '../shell/status-notice';
import { Modal } from '../shell/modal';
import { useState } from 'react';
import {buildDailyLoginSchedule,copyDailyLoginReward} from './daily-login-calendar-model';

import type { FormEventHandler } from 'react';
import './daily-login-admin.css';
import type { DailyLoginOwnerCalendar, DailyLoginSystemView } from '../../api';

const weekdays = [
  'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira',
  'Sexta-feira', 'Sábado', 'Domingo',
];

type Props = {
  systems: Array<Pick<DailyLoginSystemView, 'can_manage' | 'is_owner'> & Partial<Pick<DailyLoginSystemView, 'characters' | 'today'>> & { system: Pick<DailyLoginSystemView['system'], 'id' | 'name'> & Partial<DailyLoginSystemView['system']> }>;
  selectedSystemId: string;
  calendar: DailyLoginOwnerCalendar | null;
  loading: boolean;
  saving: boolean;
  hasUnsavedChanges?: boolean;
  message: string | null;
  messageIsError: boolean;
  onSystemChange: (systemId: string) => void;
  onRewardChange: (weekday: number, field: 'item_id' | 'quantity' | 'currency_amount', value: string | number | null) => void;
  onActiveChange: (isActive: boolean) => void;
  onSave: FormEventHandler<HTMLFormElement>;
};

export function DailyLoginAdminCard({
  systems,
  selectedSystemId,
  calendar,
  loading,
  saving,
  hasUnsavedChanges = false,
  message,
  messageIsError,
  onSystemChange,
  onRewardChange,
  onActiveChange,
  onSave,
}: Props) {
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [copySource,setCopySource]=useState(1),[copyTargets,setCopyTargets]=useState<number[]>([]);

  const manageableSystems = systems.filter((entry) => entry.can_manage);
  if (manageableSystems.length === 0) return null;

  const selected = manageableSystems.find((entry) => entry.system.id === selectedSystemId) ?? manageableSystems[0]!;
  const rewards = calendar?.system.id === selected.system.id ? calendar.rewards : [];
  const rewardByDay = new Map(rewards.map((reward) => [reward.weekday, reward]));
  const complete=Boolean(calendar&&buildDailyLoginSchedule({...calendar,is_active:true})&&calendar.rewards.every(reward=>reward.item_id===null||calendar.items.some(item=>item.id===reward.item_id)));
  function copyDays(){if(!calendar)return;const next=copyDailyLoginReward(calendar,copySource,copyTargets);for(const day of next.rewards.filter(day=>copyTargets.includes(day.weekday)&&day.weekday!==copySource)){onRewardChange(day.weekday,'item_id',day.item_id);onRewardChange(day.weekday,'quantity',day.quantity);onRewardChange(day.weekday,'currency_amount',day.currency_amount??0);}setCopyTargets([]);}


  return <article className="card daily-login-admin-card">
    <div className="section-heading"><div><p className="eyebrow">{manageableSystems.some((entry) => !entry.is_owner) ? 'OWNER / ADMIN' : 'OWNER'}</p><h2>Gerenciar recompensas diárias</h2></div><span className="step">02</span></div>
    <p className="card-copy">Clique em um dia para editar sua recompensa. Depois, salve o calendário para publicar as alterações.</p>
    <StatusNotice message={message} isError={messageIsError} />
    {hasUnsavedChanges && <p role="status">Alterações não salvas. Salve antes de sair desta página.</p>}
    {manageableSystems.length > 1 && <label className="daily-field" htmlFor="daily-login-owner-system">Sistema de RPG
      <select id="daily-login-owner-system" value={selected.system.id} onChange={(event) => { setEditingDay(null); onSystemChange(event.target.value); }}>
        {manageableSystems.map(({ system }) => <option key={system.id} value={system.id}>{system.name}</option>)}
      </select>
    </label>}
    {loading && <BifrostLoading variant="panel" label="Carregando calendário…" />}
    {!loading && calendar?.system.id === selected.system.id && <>
      {calendar.items.length === 0 && <p className="daily-state" role="status">Este sistema ainda não tem itens. Você pode configurar recompensas só monetárias.</p>}
      <form className="daily-admin-form" onSubmit={onSave}>
        <div className="daily-week-grid" aria-label="Recompensas da semana">
          {weekdays.map((day, index) => {
            const weekday = index + 1;
            const reward = rewardByDay.get(weekday);
            const item = calendar.items.find((entry) => entry.id === reward?.item_id);
            return <button className="daily-day-tile" key={weekday} type="button" aria-haspopup="dialog" aria-label={`Editar recompensa de ${day}`} disabled={saving} onClick={() => setEditingDay(weekday)}>
              <span className="daily-day-name">{day}</span>
              {(item || (reward?.currency_amount ?? 0) > 0) && <UiIcon name="gift" />}
              <strong>{item ? `${reward?.quantity} × ${item.name}` : (reward?.currency_amount??0)>0?'Recompensa monetária':'Configurar recompensa'}</strong>
              {(reward?.currency_amount ?? 0) > 0 && <span className="daily-day-currency">+{reward!.currency_amount} {calendar.system.currency_name || 'moedas'}</span>}
              <span className="daily-day-edit">{!reward||(!reward.item_id&&(reward.currency_amount??0)<=0)?'Incompleto · Editar':'Editar'}</span>
            </button>;
          })}
        </div>
        <fieldset disabled={saving}><legend>Copiar recompensa entre dias</legend><label>Dia de origem<select aria-label="Dia de origem" value={copySource} onChange={e=>setCopySource(Number(e.target.value))}>{weekdays.map((day,index)=><option key={day} value={index+1}>{day}</option>)}</select></label><div>{weekdays.map((day,index)=><label key={day}><input type="checkbox" disabled={copySource===index+1} checked={copyTargets.includes(index+1)} onChange={e=>setCopyTargets(old=>e.target.checked?[...old,index+1]:old.filter(n=>n!==index+1))}/>{day}</label>)}</div><button type="button" disabled={!copyTargets.length||!calendar.rewards.some(day=>day.weekday===copySource)} onClick={copyDays}>Copiar para dias selecionados</button></fieldset>
        <label className="daily-active-toggle"><input type="checkbox" checked={calendar.is_active} onChange={(event) => onActiveChange(event.target.checked)} /> Ativar calendário de recompensas</label>
        <div className="actions"><button className="button primary" type="submit" disabled={saving || (calendar.is_active&&!complete)}>
          {saving ? <BifrostLoading variant="inline" label="Salvando…" /> : 'Salvar calendário'}
        </button></div>
      </form>
      {editingDay !== null && <DailyRewardEditor key={`${selected.system.id}-${editingDay}`} calendar={calendar} weekday={editingDay} onClose={() => setEditingDay(null)} onApply={(itemId, quantity, currencyAmount) => {
        onRewardChange(editingDay, 'item_id', itemId);
        onRewardChange(editingDay, 'quantity', quantity);
        onRewardChange(editingDay, 'currency_amount', currencyAmount);
        setEditingDay(null);
      }} />}
    </>}
  </article>;
}

function DailyRewardEditor({ calendar, weekday, onClose, onApply }: {
  calendar: DailyLoginOwnerCalendar; weekday: number; onClose: () => void;
  onApply: (itemId: string | null, quantity: number, currencyAmount: number) => void;
}) {
  const reward = calendar.rewards.find((entry) => entry.weekday === weekday);
  const [itemId, setItemId] = useState(reward?.item_id ?? '');
  const [quantity, setQuantity] = useState<string | number>(reward?.quantity ?? 1);
  const [currencyAmount, setCurrencyAmount] = useState<string | number>(reward?.currency_amount ?? 0);

  const drafts=useManagementDrafts();
  const dirty=itemId!==(reward?.item_id??'')||Number(quantity)!==(reward?.quantity??1)||Number(currencyAmount)!==(reward?.currency_amount??0);
  const [validationError,setValidationError]=useState('');
  function apply(){const amount=Number(currencyAmount),count=itemId?Number(quantity):0;if((itemId&&!calendar.items.some(item=>item.id===itemId))||!Number.isInteger(count)||(itemId?count<1:amount<=0)||count>1000000||!Number.isFinite(amount)||amount<0||amount>9999999999.99||Math.abs(amount*100-Math.round(amount*100))>0.0001){setValidationError('Confira a recompensa: item com quantidade positiva ou moeda maior que zero, com até duas casas decimais.');return false;}setValidationError('');onApply(itemId||null,count,amount);return true;}
  useManagementDraft('daily-day-'+weekday,{dirty,saving:false,priority:-10,save:async()=>apply(),discard:onClose});
  function close(){if(drafts)drafts.requestNavigation(onClose,['daily-day-'+weekday]);else onClose();}
  return <Modal open title={`Recompensa de ${weekdays[weekday - 1]}`} onClose={close} className="daily-day-modal">
    <form className="form daily-day-form" onSubmit={(event) => { event.preventDefault(); apply(); }}>
      <label htmlFor="daily-day-item">Item do catálogo
        <select id="daily-day-item" data-modal-autofocus value={itemId} onChange={(event) => setItemId(event.target.value)}>
          <option value="">Sem item (apenas moedas)</option>
          {calendar.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label htmlFor="daily-day-quantity">Quantidade
        <input id="daily-day-quantity" type="number" min={1} max={1_000_000} step={1} disabled={!itemId} required={Boolean(itemId)} value={itemId?quantity:0} onChange={(event) => setQuantity(event.target.value)} />
      </label>
      <label htmlFor="daily-day-currency">Moedas (opcional)
        <input id="daily-day-currency" type="number" min={0} max={9999999999.99} step="0.01" value={currencyAmount} onChange={(event) => setCurrencyAmount(event.target.value)} />
      </label>
      <p className="card-copy">Aplique a edição e salve o calendário para publicar.</p>
      <div className="actions">
        <button className="button secondary" type="button" onClick={close}>Cancelar</button>
        {validationError&&<p role="alert">{validationError}</p>}<button className="button primary" type="submit">Aplicar alteração</button>
      </div>
    </form>
  </Modal>;
}
