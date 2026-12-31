'use client';
import{useSystemModule}from'../system-management/system-modules-context';

import { UiIcon } from '../shell/ui-icon';
import {StoreItemImage} from './store-item-image';
import {ApiError} from '../../api/client';

import { useEffect, useRef, useState } from 'react';
import { getCharacterStore, purchaseStoreOffer, type CharacterStore } from '../../api';
import './store.css';
import { BifrostLoading } from '../loading/bifrost-loading';
import { CharacterStorefronts } from './character-storefronts';

const money = (amount: number) => amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const itemTypeLabels: Record<string, string> = { consumable: 'Consumível', equipment: 'Equipamento', misc: 'Diversos' };
function offerImage(value?: string | null) {
  try { return value && new URL(value).protocol === 'https:' ? value : null; } catch { return null; }
}

export function scrollToStoreOffers(element: Pick<HTMLElement, 'scrollIntoView'> | null) {
  element?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' });
}

export function StoreCard({ characterId, characterName, store, busy, message, onPurchase, onRetry, systemId }: {
  characterId: string | null; characterName: string; store: CharacterStore | null; busy: boolean;
  message: string | null; systemId?:string; onRetry?: () => void; onPurchase: (offerId: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const purchaseTrigger = useRef<HTMLButtonElement>(null);
  const offersRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<{ characterId: string; offerId: string; price: number; currency: string } | null>(null);
  const confirmation = pending && !busy && characterId === pending.characterId && store?.character_id === characterId && store.currency_name === pending.currency
    ? store.offers.find(offer => offer.store_product_id === pending.offerId && offer.price === pending.price && offer.is_available && store.balance >= offer.price) : null;
  return <article className="card store-card">
    <header className="store-card-header">
      <div className="store-card-heading">
        <h2 ref={heading} tabIndex={-1}>Mercado do sistema</h2>
        {characterId && store && <p className="store-card-balance"><span>Saldo disponível:</span><strong>{money(store.balance)} {store.currency_name}</strong></p>}
      </div>
      <button className="store-explore-link" type="button" disabled={!store?.offers.length} onClick={() => scrollToStoreOffers(offersRef.current)}>Explorar <span aria-hidden="true">→</span></button>
    </header>
    {!characterId && <p>Selecione um personagem para comprar.</p>}
    {busy && <BifrostLoading variant={store ? 'inline' : 'panel'} label={store ? 'Comprando…' : 'Carregando loja…'} />}
    {message && (!store && onRetry ? <>
      <p role="alert">{message}</p>
      <button className="button secondary" type="button" onClick={() => {
        heading.current?.focus();
        onRetry();
      }}>Tentar novamente</button>
    </> : <p role="status" aria-live="polite">{message}</p>)}
    {store?.offers.length === 0 && <p>Nenhuma oferta disponível.</p>}
    <div className="store-offers" ref={offersRef}>{store?.offers.map((offer, index) => <section className="store-offer" key={offer.store_product_id ?? index}>
      <span className="store-offer-art" aria-hidden="true">{systemId&&offer.item_image_path?<StoreItemImage systemId={systemId} itemId={offer.item_id} path={offer.item_image_path}/>:offerImage(offer.item_image_url) ? <img src={offerImage(offer.item_image_url)!} alt="" loading="lazy" /> : <UiIcon name="package" />}</span>
      <div className="store-offer-copy"><h3>{offer.item_name}</h3>{(offer.item_type || offer.item_description) && <p className="store-offer-description">{[offer.item_type ? itemTypeLabels[offer.item_type] ?? offer.item_type : null, offer.item_description].filter(Boolean).join(' · ')}</p>}</div>
      <div className="store-offer-actions"><span className="store-offer-price">{money(offer.price)} {store.currency_name}</span>
        {!offer.is_available ? <span className="store-offer-status">Indisponível</span> : store.balance < offer.price && <span className="store-offer-status">Saldo insuficiente</span>}
        <button className="button primary" type="button" disabled={busy || !characterId || !offer.is_available || !offer.store_product_id || store.character_id !== characterId || store.balance < offer.price} onClick={event => { purchaseTrigger.current = event.currentTarget; if (offer.store_product_id && characterId) setPending({ characterId, offerId: offer.store_product_id, price: offer.price, currency: store.currency_name }); }}>Comprar</button>
      </div>
    </section>)}</div>
    {confirmation && <section className="store-purchase-review" aria-label="Confirmar compra">
      <h3>Confirmar compra</h3><p>{confirmation.item_name} para {characterName}: {money(confirmation.price)} {store!.currency_name}.</p>
      <div><button className="button primary" type="button" onClick={() => { if (confirmation.store_product_id) { setPending(null); onPurchase(confirmation.store_product_id); } }}>Confirmar compra</button><button className="button secondary" type="button" autoFocus onClick={() => { setPending(null); purchaseTrigger.current?.focus(); }}>Cancelar compra</button></div>
    </section>}
  </article>;
}

function ActiveSystemStore({ systemId, characterId, characterName }: { systemId: string; characterId: string | null; characterName: string }) {
  const [store, setStore] = useState<CharacterStore | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const purchasing = useRef(false);
  const requests=useRef(new Map<string,{key:string;price:number}>());
  useEffect(() => {
    const current = ++generation.current;
    setStore(null); setMessage(null); setBusy(false); purchasing.current = false;
    if (!characterId) return;
    setBusy(true);
    getCharacterStore(systemId, characterId).then((data) => { if (generation.current === current) setStore(data); })
      .catch(() => { if (generation.current === current) setMessage('Não foi possível carregar a loja.'); })
      .finally(() => { if (generation.current === current) setBusy(false); });
    return () => { generation.current++; };
  }, [systemId, characterId, attempt]);
  async function purchase(offerId: string) {
    if (!characterId || purchasing.current || busy || store?.character_id !== characterId) return;
    purchasing.current = true; setBusy(true); setMessage(null);
    const current = generation.current;
    try {
      const requestId=characterId+':'+offerId;let intent=requests.current.get(requestId);if(!intent){const offer=store.offers.find(offer=>offer.store_product_id===offerId);if(!offer)throw Error('Store offer unavailable');intent={key:crypto.randomUUID(),price:offer.price};requests.current.set(requestId,intent);}
      const result = await purchaseStoreOffer(systemId, characterId, offerId,{idempotency_key:intent.key,expected_unit_price:intent.price});
      requests.current.delete(requestId);
      if (current !== generation.current) return;
      setStore((old) => old ? { ...old, balance: result.balance } : old);
      void getCharacterStore(systemId,characterId).then(data=>{if(current===generation.current)setStore(data);}).catch(()=>{});
      setMessage(`${result.quantity} unidade de ${result.item_name} adicionada ao inventário de ${characterName}.`);
    } catch (error) {
      if (current !== generation.current) return;
      if(error instanceof ApiError&&error.status>=400&&error.status<500){requests.current.delete(characterId+':'+offerId);void getCharacterStore(systemId,characterId).then(data=>{if(current===generation.current)setStore(data);}).catch(()=>{});}
      const text = error instanceof Error ? error.message : '';
      setMessage(text === 'Insufficient balance' ? 'Saldo insuficiente para esta compra.' : text === 'Store offer unavailable' ? 'Esta oferta não está mais disponível.' : text.includes('price changed')?'O preço mudou. Confira a oferta atual antes de confirmar outra compra.': 'Não foi possível concluir a compra. Confira seu inventário antes de tentar novamente.');
    } finally { if (current === generation.current) { purchasing.current = false; setBusy(false); } }
  }
  return <StoreCard systemId={systemId} characterId={characterId} characterName={characterName} store={store} busy={busy} message={message} onRetry={() => setAttempt(n => n + 1)} onPurchase={(id) => void purchase(id)} />;
}

export function SystemStore(props: Parameters<typeof ActiveSystemStore>[0]) {
  const enabled = useSystemModule('store');
  const [campaignStores, setCampaignStores] = useState(false);
  if (!enabled) return null;
  return <>
    {props.characterId && <nav className="storefront-navigation" aria-label="Mercados">
      <button type="button" className={campaignStores ? 'button secondary' : 'button primary'} aria-pressed={!campaignStores} onClick={() => setCampaignStores(false)}>Mercado do sistema</button>
      <button type="button" className={campaignStores ? 'button primary' : 'button secondary'} aria-pressed={campaignStores} onClick={() => setCampaignStores(true)}>Lojas da campanha</button>
    </nav>}
    {campaignStores && props.characterId
      ? <CharacterStorefronts key={props.systemId + props.characterId} systemId={props.systemId} characterId={props.characterId} />
      : <ActiveSystemStore {...props} />}
  </>;
}
