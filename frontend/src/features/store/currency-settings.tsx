'use client';

import { useCallback, useState } from 'react';
import { getCurrencies, saveCurrency, saveCurrencyRate } from '../../api/currencies';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';

export function CurrencySettings({ systemId }: { systemId: string }) {
  const load = useCallback(() => getCurrencies(systemId), [systemId]);
  const resource = useAdministrativeResource(load, systemId);
  const [code, setCode] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, busy, loading, error, mutationError, refresh, mutate } = resource;
  const currencies = data?.currencies ?? [];
  const currency = currencies.find(item => item.code === code);
  const rate = data?.rates.find(item => item.from_currency_id === from && item.to_currency_id === to);

  return <section className="admin-form">
    <h3>Moedas e conversões</h3>
    <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
    {data && !error && <>
      <label>Moeda<select value={code} onChange={event => setCode(event.target.value)} disabled={busy}>
        <option value="">Nova moeda</option>
        {currencies.map(item => <option key={item.id} value={item.code}>{item.name}{item.active ? '' : ' (inativa)'}</option>)}
      </select></label>
      <form className="admin-form" key={code + currency?.revision} onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void mutate(() => saveCurrency(systemId, {
          code: currency?.code ?? String(form.get('code')),
          name: String(form.get('name')), symbol: String(form.get('symbol')),
          image_url: String(form.get('image_url')).trim() || null,
          precision: currency?.precision ?? Number(form.get('precision')),
          active: currency?.code === 'primary' || form.has('active'),
          expected_revision: currency?.revision ?? 0,
        })).then(saved => { if (saved && !currency) setCode(String(form.get('code'))); });
      }}>
        <fieldset disabled={busy || loading}>
          <legend>{currency ? 'Editar moeda' : 'Criar moeda'}</legend>
          <label>Código<input name="code" defaultValue={currency?.code} disabled={Boolean(currency)} required pattern="[a-z][a-z0-9_\x2D]{0,23}" /></label>
          <label>Nome<input name="name" defaultValue={currency?.name} maxLength={80} required /></label>
          <label>Símbolo<input name="symbol" defaultValue={currency?.symbol} maxLength={12} /></label>
          <label>Imagem (URL HTTPS)<input name="image_url" type="url" defaultValue={currency?.image_url ?? ''} maxLength={2048} /></label>
          <label>Casas decimais<input name="precision" type="number" min={0} max={6} defaultValue={currency?.precision ?? 2} required disabled={Boolean(currency)} /></label>
          <label><input name="active" type="checkbox" defaultChecked={currency?.active ?? true} disabled={currency?.code === 'primary'} /> Ativa</label>
          <button>Salvar moeda</button>
        </fieldset>
      </form>
      <form className="admin-form" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void mutate(() => saveCurrencyRate(systemId, {
          from_currency_id: from, to_currency_id: to, rate: String(form.get('rate')).trim().replace(',', '.'),
          active: form.has('active'), expected_revision: rate?.revision ?? 0,
        }));
      }}>
        <fieldset disabled={busy || loading}>
          <legend>Taxa de conversão</legend>
          <label>Moeda de origem<select required value={from} onChange={event => setFrom(event.target.value)}>
            <option value="">Selecione</option>
            {currencies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>Moeda de destino<select required value={to} onChange={event => setTo(event.target.value)}>
            <option value="">Selecione</option>
            {currencies.filter(item => item.id !== from).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <div key={from + to + rate?.revision}>
            <label>Unidades de destino por unidade de origem<input name="rate" inputMode="decimal" required maxLength={21} defaultValue={rate?.rate} /></label>
            <label><input name="active" type="checkbox" defaultChecked={rate?.active ?? true} /> Taxa ativa</label>
          </div>
          <button disabled={!from || !to || from === to}>Salvar taxa</button>
        </fieldset>
      </form>
    </>}
  </section>;
}
