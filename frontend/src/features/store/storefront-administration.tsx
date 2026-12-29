'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { Storefront, StorefrontOffer, StorefrontPage } from '@rpg/contracts/http/storefronts';
import { readManagedStorefronts, saveStorefront, saveStorefrontOffer } from '../../api/storefronts';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { StorefrontHistory } from './storefront-history';

type Mutate = ReturnType<typeof useAdministrativeResource<StorefrontPage>>['mutate'];

const value = (form: FormData, name: string) => String(form.get(name) ?? '');
const amount = (input: string) => input.trim().replace(',', '.');

function localDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function toInstant(value: string) {
  return value ? new Date(value).toISOString() : null;
}

function useStorefrontDraft(id: string, busy: boolean, submit: (form: FormData) => Promise<boolean>, reset?: () => void) {
  const form = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(false);
  const discard = () => {
    form.current?.reset();
    reset?.();
    setDirty(false);
  };
  async function save() {
    if (form.current?.querySelector('fieldset')?.disabled || !form.current?.reportValidity()) return false;
    const saved = await submit(new FormData(form.current));
    if (saved) setDirty(false);
    return saved;
  }
  useManagementDraft(id, { dirty, saving: busy && dirty, save, discard });
  return {
    ref: form,
    onChange: () => setDirty(true),
    onSubmit: (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void save(); },
  };
}

function StorefrontForm({ systemId, store, data, disabled, busy, mutate, onSaved }: {
  systemId: string; store?: Storefront; data: StorefrontPage; disabled: boolean; busy: boolean; mutate: Mutate; onSaved: (id: string) => void;
}) {
  const draft = useStorefrontDraft('storefront-details', busy, form => mutate(async () => {
    const result = await saveStorefront(systemId, {
      id: store?.id ?? null, expected_revision: store?.revision ?? 0, name: value(form, 'name'),
      ...(store?.merchant || value(form,'merchant') ? {merchant:value(form,'merchant') || null} : {}),
      description: value(form, 'description'), location_id: value(form, 'location_id') || null,
      access: value(form, 'access') === 'staff' ? 'staff' : 'members', active: form.has('active'),
    });
    onSaved(result.id);
  }));

  return <form className="admin-form" {...draft}>
    <fieldset disabled={disabled}>
      <legend>{store ? 'Editar loja' : 'Criar loja'}</legend>
      <label>Nome da loja<input name="name" maxLength={80} required defaultValue={store?.name} /></label>
      <label>Descrição da loja<textarea name="description" maxLength={1000} defaultValue={store?.description} /></label>
      <label>NPC comerciante<input name="merchant" placeholder="Nome de um NPC visível neste chat" maxLength={80} defaultValue={store?.merchant ?? ''}/></label>
      <label>Chat<select name="location_id" defaultValue={store?.location_id ?? ''}>
        <option value="">Sem vínculo</option>
        {store?.location_id && !data.locations.some(location => location.id === store.location_id)
          && <option value={store.location_id}>{store.location_name ?? 'Chat indisponível'}</option>}
        {data.locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}
      </select></label>
      <label>Acesso<select name="access" defaultValue={store?.access ?? 'members'}>
        <option value="members">Membros ativos</option>
        <option value="staff">Mestre e moderadores</option>
      </select></label>
      <label><input name="active" type="checkbox" defaultChecked={store?.active ?? true} /> Loja ativa</label>
      <button className="button primary" type="submit">Salvar loja</button>
    </fieldset>
  </form>;
}

function OfferForm({ systemId, store, offer, data, disabled, busy, mutate, onSaved }: {
  systemId: string; store: Storefront; offer?: StorefrontOffer; data: StorefrontPage;
  disabled: boolean; busy: boolean; mutate: Mutate; onSaved: (id: string) => void;
}) {
  const initialKind = offer && !offer.item_id ? 'service' : 'item';
  const [kind, setKind] = useState<'item' | 'service'>(initialKind);
  const draft = useStorefrontDraft('storefront-offer', busy, form => mutate(async () => {
    const stock = value(form, 'stock');
    const result = await saveStorefrontOffer(systemId, {
      id: offer?.id ?? null, store_id: store.id, expected_revision: offer?.revision ?? 0,
      item_id: kind === 'item' ? value(form, 'item_id') : null,
      service_name: kind === 'service' ? value(form, 'service_name') : null,
      service_description: kind === 'service' ? value(form, 'service_description') : null,
      currency_id: value(form, 'currency_id'), price: amount(value(form, 'price')),
      stock: stock ? Number(stock) : null, active: form.has('active'),
      promotion_price: amount(value(form, 'promotion_price')) || null,
      promotion_start: toInstant(value(form, 'promotion_start')), promotion_end: toInstant(value(form, 'promotion_end')),
    });
    onSaved(result.id);
  }), () => setKind(initialKind));

  return <form className="admin-form" {...draft}>
    <fieldset disabled={disabled}>
      <legend>{offer ? 'Editar oferta da loja' : 'Criar oferta da loja'}</legend>
      <label>Tipo da oferta<select value={kind} onChange={event => setKind(event.target.value === 'service' ? 'service' : 'item')}>
        <option value="item">Item do catálogo</option><option value="service">Serviço</option>
      </select></label>
      <div hidden={kind !== 'item'}>
        <label>Item do catálogo<select name="item_id" disabled={kind !== 'item'} required defaultValue={offer?.item_id ?? ''}>
          <option value="">Selecione</option>
          {offer?.item_id && !data.items.some(item => item.id === offer.item_id)
            && <option value={offer.item_id}>{offer.name} (arquivado)</option>}
          {data.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
      </div>
      <div hidden={kind !== 'service'}>
        <label>Nome do serviço<input name="service_name" disabled={kind !== 'service'} maxLength={80} required defaultValue={offer?.item_id === null ? offer.name : ''} /></label>
        <label>Entrega do serviço<textarea name="service_description" disabled={kind !== 'service'} maxLength={1000} required defaultValue={offer?.item_id === null ? offer.description : ''} /></label>
      </div>
      <label>Moeda da oferta<select name="currency_id" required defaultValue={offer?.currency_id ?? data.currencies.find(currency => currency.active)?.id ?? ''}>
          <option value="">Selecione</option>
        {data.currencies.map(currency => <option key={currency.id} value={currency.id}>{currency.name}{currency.active ? '' : ' (inativa)'}</option>)}
      </select></label>
      <label>Preço<input name="price" inputMode="decimal" maxLength={21} required defaultValue={offer?.price} /></label>
      <label>Estoque da oferta<input name="stock" type="number" min={0} max={2147483647} placeholder="Ilimitado" defaultValue={offer?.stock ?? ''} /></label>
      <label><input name="active" type="checkbox" defaultChecked={offer?.active ?? true} /> Oferta ativa</label>
      <fieldset>
        <legend>Promoção opcional</legend>
        <label>Preço promocional<input name="promotion_price" inputMode="decimal" maxLength={21} defaultValue={offer?.promotion_price ?? ''} /></label>
        <label>Início da promoção<input type="datetime-local" name="promotion_start" defaultValue={localDate(offer?.promotion_start)} /></label>
        <label>Fim da promoção<input type="datetime-local" name="promotion_end" defaultValue={localDate(offer?.promotion_end)} /></label>
      </fieldset>
      <button className="button primary" type="submit">Salvar oferta da loja</button>
    </fieldset>
  </form>;
}

export function StorefrontAdministration({ systemId }: { systemId: string }) {
  const [shopId, setShopId] = useState('');
  const [offerId, setOfferId] = useState('');
  const [page, setPage] = useState(1);
  const drafts = useManagementDrafts();
  const load = useCallback(() => readManagedStorefronts(systemId, page), [systemId, page]);
  const { data, loading, busy, error, mutationError, clearMutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  const store = data?.stores.find(entry => entry.id === shopId);
  const offers = data?.offers.filter(entry => entry.store_id === store?.id) ?? [];
  const offer = offers.find(entry => entry.id === offerId);
  const selectShop = (id: string) => { setShopId(id); setOfferId(''); };

  function navigate(action: () => void, scope: string[]) {
    const proceed = () => { clearMutationError(); action(); };
    if (drafts) drafts.requestNavigation(proceed, scope);
    else proceed();
  }

  return <div className="admin-form admin-editor">
    <ManagementState focusError loading={loading} error={error} onRetry={refresh} />
    <ManagementState focusError error={mutationError} />
    {data && <>
      <label>Loja para editar<select value={shopId} disabled={busy || loading || !!error} onChange={event => {
        const id = event.target.value;
        navigate(() => selectShop(id), ['storefront-details', 'storefront-offer']);
      }}>
        <option value="">Nova loja</option>
        {data.stores.map(entry => <option key={entry.id} value={entry.id}>{entry.name}{entry.active ? '' : ' (inativa)'}</option>)}
      </select></label>
      <StorefrontForm key={shopId + store?.revision} systemId={systemId} data={data} store={store} disabled={loading || busy || !!error}
        busy={busy} mutate={mutate} onSaved={id => { if (!store) selectShop(id); }} />
      {store && <>
        <label>Oferta para editar<select value={offerId} disabled={busy || loading || !!error} onChange={event => {
          const id = event.target.value;
          navigate(() => setOfferId(id), ['storefront-offer']);
        }}>
          <option value="">Nova oferta</option>
          {offers.map(entry => <option key={entry.id} value={entry.id}>{entry.name}{entry.active ? '' : ' (inativa)'}</option>)}
        </select></label>
        <OfferForm key={store.id + offerId + offer?.revision} systemId={systemId} data={data} store={store} offer={offer}
          disabled={loading || busy || !!error} busy={busy} mutate={mutate} onSaved={setOfferId} />
      </>}
      {!error && !loading && <StorefrontHistory orders={data.orders} page={page} more={data.has_more} loading={busy}
        onPage={next => navigate(() => setPage(next), ['storefront-details', 'storefront-offer'])} />}
    </>}
  </div>;
}
