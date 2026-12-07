'use client';

import { BifrostLoading } from '../loading/bifrost-loading';
import { StatusNotice } from '../shell/status-notice';
import { Modal } from '../shell/modal';
import { useState } from 'react';

import type { FormEventHandler } from 'react';
import './daily-login-admin.css';
import type { DailyLoginOwnerCalendar, DailyLoginSystemView } from '../../api';

const weekdays = [
  'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira',
  'Sexta-feira', 'Sábado', 'Domingo',
];

type Props = {
  systems: DailyLoginSystemView[];
  selectedSystemId: string;
  calendar: DailyLoginOwnerCalendar | null;
  loading: boolean;
  saving: boolean;
  hasUnsavedChanges?: boolean;
  message: string | null;
  messageIsError: boolean;
  onSystemChange: (systemId: string) => void;
  onRewardChange: (weekday: number, field: 'item_id' | 'quantity' | 'currency_amount', value: string | number) => void;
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
  const manageableSystems = systems.filter((entry) => entry.can_manage);
  if (manageableSystems.length === 0) return null;

  const selected = manageableSystems.find((entry) => entry.system.id === selectedSystemId) ?? manageableSystems[0]!;
  const rewards = calendar?.system.id === selected.system.id ? calendar.rewards : [];
  const rewardByDay = new Map(rewards.map((reward) => [reward.weekday, reward]));
  const complete = weekdays.every((_, index) => {
    const reward = rewardByDay.get(index + 1);
    return reward !== undefined
      && calendar?.items.some((item) => item.id === reward.item_id)
      && Number.isInteger(reward.quantity)
      && reward.quantity >= 1
      && reward.quantity <= 1_000_000
      && Number.isFinite(reward.currency_amount ?? 0)
      && (reward.currency_amount ?? 0) >= 0
      && (reward.currency_amount ?? 0) <= 9999999999.99;
  });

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
      {calendar.items.length === 0 && <p className="daily-state" role="status">Cadastre itens neste sistema antes de ativar as recompensas.</p>}
      <form className="daily-admin-form" onSubmit={onSave}>
        <div className="daily-week-grid" aria-label="Recompensas da semana">
          {weekdays.map((day, index) => {
            const weekday = index + 1;
            const reward = rewardByDay.get(weekday);
            const item = calendar.items.find((entry) => entry.id === reward?.item_id);
            return <button className="daily-day-tile" key={weekday} type="button" aria-haspopup="dialog" aria-label={`Editar recompensa de ${day}`} disabled={saving} onClick={() => setEditingDay(weekday)}>
              <span className="daily-day-name">{day}</span>
              <strong>{item ? `${reward?.quantity} × ${item.name}` : 'Configurar recompensa'}</strong>
              {(reward?.currency_amount ?? 0) > 0 && <span className="daily-day-currency">+{reward!.currency_amount} {calendar.system.currency_name || 'moedas'}</span>}
              <span className="daily-day-edit">Editar</span>
            </button>;
          })}
        </div>
        <label className="daily-active-toggle"><input type="checkbox" checked={calendar.is_active} onChange={(event) => onActiveChange(event.target.checked)} /> Ativar calendário de recompensas</label>
        <div className="actions"><button className="button primary" type="submit" disabled={saving || !complete}>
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
  onApply: (itemId: string, quantity: number, currencyAmount: number) => void;
}) {
  const reward = calendar.rewards.find((entry) => entry.weekday === weekday);
  const [itemId, setItemId] = useState(reward?.item_id ?? '');
  const [quantity, setQuantity] = useState<string | number>(reward?.quantity ?? 1);
  const [currencyAmount, setCurrencyAmount] = useState<string | number>(reward?.currency_amount ?? 0);

  return <Modal open title={`Recompensa de ${weekdays[weekday - 1]}`} onClose={onClose} className="daily-day-modal">
    <form className="form daily-day-form" onSubmit={(event) => { event.preventDefault(); onApply(itemId, Number(quantity), Number(currencyAmount)); }}>
      <label htmlFor="daily-day-item">Item do catálogo
        <select id="daily-day-item" data-modal-autofocus required value={itemId} onChange={(event) => setItemId(event.target.value)}>
          <option value="">Selecione um item</option>
          {calendar.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label htmlFor="daily-day-quantity">Quantidade
        <input id="daily-day-quantity" type="number" min={1} max={1_000_000} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </label>
      <label htmlFor="daily-day-currency">Moedas (opcional)
        <input id="daily-day-currency" type="number" min={0} max={9999999999.99} step="0.01" value={currencyAmount} onChange={(event) => setCurrencyAmount(event.target.value)} />
      </label>
      <p className="card-copy">Aplique a edição e salve o calendário para publicar.</p>
      <div className="actions">
        <button className="button secondary" type="button" onClick={onClose}>Cancelar</button>
        <button className="button primary" type="submit" disabled={calendar.items.length === 0}>Aplicar alteração</button>
      </div>
    </form>
  </Modal>;
}
