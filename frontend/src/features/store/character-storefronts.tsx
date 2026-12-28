'use client';

import { CampaignAuctions } from './campaign-auctions';
import { useCallback, useRef, useState } from 'react';
import type { StorefrontOffer, StorefrontPurchaseInput } from '@rpg/contracts/http/storefronts';
import { ApiError } from '../../api/client';
import { buyStorefrontOffer, readStorefronts } from '../../api/storefronts';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { displayStorefrontMoney, StorefrontHistory } from './storefront-history';

function decimalUnits(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(6, '0'));
}

type Intent = { offer: StorefrontOffer; quantity: number; requestId: string };

export function CharacterStorefronts({ systemId, characterId }: { systemId: string; characterId: string }) {
  const [shopId, setShopId] = useState('');
  const [page, setPage] = useState(1);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [notice, setNotice] = useState('');
  const purchaseAttempt = useRef<StorefrontPurchaseInput | null>(null);
  const load = useCallback(() => readStorefronts(systemId, characterId, page), [systemId, characterId, page]);
  const resource = useAdministrativeResource(load, systemId + characterId);
  const { data, loading, busy, error, mutationError, refresh, mutate } = resource;

  const shop = data?.stores.find(entry => entry.id === shopId) ?? data?.stores[0];
  const offers = data?.offers.filter(offer => offer.store_id === shop?.id) ?? [];

  async function confirmPurchase(selection: Intent) {
    const { offer, requestId, quantity } = selection;
    setNotice('');
    const request: StorefrontPurchaseInput = {
      offer_id: offer.id, quantity, request_id: requestId, expected_revision: offer.revision,
      expected_unit_price: offer.unit_price, currency_id: offer.currency_id,
    };
    purchaseAttempt.current = request;
    await mutate(async () => {
      try {
        const receipt = await buyStorefrontOffer(systemId, characterId, request);
        purchaseAttempt.current = null;
        setIntent(null);
        setPage(1);
        setNotice(receipt.item_id ? receipt.name + ' foi adicionado ao inventário.' : receipt.name + ' consta no histórico. Combine a entrega com o mestre.');
      } catch (reason) {
        if (reason instanceof ApiError && reason.status >= 400 && reason.status < 500) {
          purchaseAttempt.current = null;
          setIntent(null);
          refresh();
        }
        throw reason;
      }
    });
  }

  return <article className="card store-card storefront-player">
    <h2>Lojas da campanha</h2>
    <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
    {notice && <p role="status">{notice}</p>}
    {data && !error && <>
      {shop ? <>
        <label>Loja da campanha<select value={shop.id} disabled={busy || Boolean(intent)} onChange={event => setShopId(event.target.value)}>
          {data.stores.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select></label>
        {shop.location_name && <p>{shop.location_name}</p>}
        {shop.merchant && <p>Atendimento de <strong>{shop.merchant}</strong></p>}
        {shop.description && <p>{shop.description}</p>}
        {!offers.length && <p>Nenhuma oferta nesta loja.</p>}
        <ul className="storefront-offers">{offers.map(offer => {
          const affordable = decimalUnits(offer.balance ?? '0') >= decimalUnits(offer.unit_price);
          return <li className="storefront-offer" key={offer.id}>
            <div><strong>{offer.name}</strong>
              <p>{offer.description}</p>
              <p>{displayStorefrontMoney(offer.unit_price)} {offer.currency_name}
                {offer.unit_price !== offer.price && ' · Promoção'}
                {offer.stock !== null && ' · ' + offer.stock + ' em estoque'}</p>
              <small>Saldo de {displayStorefrontMoney(offer.balance ?? '0')} {offer.currency_name}</small>
            </div>
            <button className="button primary" type="button" disabled={busy || loading || Boolean(intent) || offer.stock === 0 || !affordable}
              onClick={() => setIntent({ offer, requestId: crypto.randomUUID(), quantity: 1 })}>Comprar {offer.name}</button>
          </li>;
        })}</ul>
      </> : <p>Nenhuma loja da campanha está disponível.</p>}
      {intent && <form className="store-purchase-review" onSubmit={event => { event.preventDefault(); void confirmPurchase(intent); }}>
        <fieldset disabled={busy}>
          <legend>Confirmar compra de {intent.offer.name}</legend>
          <label>Quantidade<input type="number" required min={1} max={Math.min(intent.offer.stock ?? 1000000, 1000000)}
            disabled={Boolean(purchaseAttempt.current)} value={intent.quantity || ''} onChange={event => {
              setIntent({ ...intent, quantity: event.target.valueAsNumber });
            }} /></label>
          <p>{displayStorefrontMoney(intent.offer.unit_price)} {intent.offer.currency_name} por unidade</p>
          <button className="button primary" disabled={loading}>Confirmar compra</button>
          {!purchaseAttempt.current && <button className="button secondary" type="button" onClick={() => setIntent(null)}>Cancelar compra</button>}
        </fieldset>
      </form>}
      <CampaignAuctions character={characterId} onSettlement={refresh}/>
      <StorefrontHistory orders={data.orders} page={page} more={data.has_more} loading={loading} onPage={setPage} />
    </>}
  </article>;
}
