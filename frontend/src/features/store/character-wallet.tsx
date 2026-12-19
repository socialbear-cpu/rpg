'use client';

import { useCallback, useRef, useState } from 'react';
import type { CurrencyExchangeInput } from '@rpg/contracts/http/currencies';
import { exchangeCurrency, getWallet } from '../../api/currencies';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';

const decimal = (value: string) => value.replace('.', ',');

export function CharacterWallet({ systemId, characterId }: { systemId: string; characterId: string }) {
  const [currency, setCurrency] = useState('');
  const [page, setPage] = useState(1);
  const [pair, setPair] = useState('');
  const [amount, setAmount] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef<CurrencyExchangeInput | null>(null);
  const load = useCallback(() => getWallet(systemId, characterId, page, currency), [systemId, characterId, page, currency]);
  const { data, error, loading, busy, mutationError, mutate, refresh } = useAdministrativeResource(load, characterId);
  const rates = data?.rates ?? [];
  const pairKey = (rate: (typeof rates)[number]) => rate.from_currency_id + rate.to_currency_id;
  const rate = rates.find(item => pairKey(item) === pair);
  const name = (id: string) => data?.currencies.find(item => item.id === id)?.name;

  return <section className="admin-form" aria-label="Carteira do personagem">
    <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
    {notice && <p role="status">{notice}</p>}
    {data && !error && <>
      <ul className="admin-list">{data.currencies.map(item => <li key={item.id}>
        {item.image_url?.startsWith('https://') && <img src={item.image_url} alt="" width={24} height={24} loading="lazy" />}
        {item.name}{item.symbol && ' (' + item.symbol + ')'}{item.active ? '' : ' (inativa)'} <strong>{decimal(item.balance ?? '0')}</strong>
      </li>)}</ul>
      {rates.length > 0 && <form className="admin-form" onSubmit={event => {
        event.preventDefault();
        if (!rate || busy) return;
        const input = { from_currency_id: rate.from_currency_id, to_currency_id: rate.to_currency_id,
          amount: amount.trim().replace(',', '.'), rate_revision: rate.revision };
        const previous = pending.current;
        const request = previous?.amount === input.amount && previous.from_currency_id === input.from_currency_id
          && previous.to_currency_id === input.to_currency_id && previous.rate_revision === input.rate_revision
          ? previous : { ...input, request_id: crypto.randomUUID() };
        pending.current = request;
        setNotice('');
        void mutate(async () => {
          const receipt = await exchangeCurrency(systemId, characterId, request);
          pending.current = null;
          setAmount('');
          setPage(1);
          setNotice('Crédito de ' + decimal(receipt.credited) + ' ' + name(rate.to_currency_id) + '.');
        });
      }}>
        <fieldset disabled={busy || loading}>
          <legend>Converter saldo</legend>
          <label>Conversão<select required value={pair} onChange={event => setPair(event.target.value)}>
            <option value="">Selecione</option>
            {rates.map(item => <option key={pairKey(item)} value={pairKey(item)}>
              {name(item.from_currency_id)} → {name(item.to_currency_id)} ({decimal(item.rate)})
            </option>)}
          </select></label>
          <label>Valor de origem<input required inputMode="decimal" maxLength={21} value={amount} onChange={event => setAmount(event.target.value)} /></label>
          <small>O crédito é arredondado para baixo na precisão da moeda de destino.</small>
          <button disabled={!rate}>Converter</button>
        </fieldset>
      </form>}
      <label>Extrato por moeda<select value={currency} onChange={event => { setCurrency(event.target.value); setPage(1); }}>
        <option value="">Todas as moedas</option>
        {data.currencies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      {!loading && (data.entries.length ? <ol className="admin-list">
        {data.entries.map(item => <li key={item.id}>
          <strong>{decimal(item.amount)} {item.currency_name_snapshot}</strong>
          {' · Saldo ' + decimal(item.balance_after) + ' · '}
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('pt-BR')}</time>
          {item.item_name_snapshot && ' · ' + item.item_name_snapshot}
        </li>)}
      </ol> : <p>Nenhum movimento neste extrato.</p>)}
      {(page > 1 || data.has_more) && <div className="admin-pagination">
        <button type="button" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
        <span>Página {page}</span>
        <button type="button" disabled={loading || !data.has_more} onClick={() => setPage(page + 1)}>Próxima</button>
      </div>}
    </>}
  </section>;
}
