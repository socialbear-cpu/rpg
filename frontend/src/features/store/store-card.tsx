'use client';

import { UiIcon } from '../shell/ui-icon';

import { useEffect, useRef, useState } from 'react';
import { getCharacterStore, purchaseStoreOffer, type CharacterStore } from '../../api';
import './store.css';
import { BifrostLoading } from '../loading/bifrost-loading';

const money = (amount: number) => amount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const itemTypeLabels: Record<string, string> = { consumable: 'Consumível', equipment: 'Equipamento', misc: 'Diversos' };
function offerImage(value?: string | null) {
  try { return value && new URL(value).protocol === 'https:' ? value : null; } catch { return null; }
}

export function scrollToStoreOffers(element: Pick<HTMLElement, 'scrollIntoView'> | null) {
  element?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' });
}

export function StoreCard({ characterId, characterName, store, busy, message, onPurchase }: {
  characterId: string | null; characterName: string; store: CharacterStore | null; busy: boolean;
  message: string | null; onPurchase: (offerId: string) => void;
}) {
  const offersRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<{ characterId: string; offerId: string; price: number; currency: string } | null>(null);
  const confirmation = pending && !busy && characterId === pending.characterId && store?.character_id === characterId && store.currency_name === pending.currency
    ? store.offers.find(offer => offer.store_product_id === pending.offerId && offer.price === pending.price && offer.is_available && store.balance >= offer.price) : null;
  return <article className="card store-card">
    <header className="store-card-header">
      <div className="store-card-heading">
        <h2>Mercado do sistema</h2>
        {characterId && store && <p className="store-card-balance"><span>Saldo disponível:</span><strong>{money(store.balance)} {store.currency_name}</strong></p>}
      </div>
      <button className="store-explore-link" type="button" disabled={!store?.offers.length} onClick={() => scrollToStoreOffers(offersRef.current)}>Explorar <span aria-hidden="true">→</span></button>
    </header>
    {!characterId && <p>Selecione um personagem para comprar.</p>}
    {busy && <BifrostLoading variant={store ? 'inline' : 'panel'} label={store ? 'Comprando…' : 'Carregando loja…'} />}
    {message && <p role="status" aria-live="polite">{message}</p>}
    {store?.offers.length === 0 && <p>Nenhuma oferta disponível.</p>}
    <div className="store-offers" ref={offersRef}>{store?.offers.map((offer, index) => <section className="store-offer" key={offer.store_product_id ?? index}>
      <span className="store-offer-art" aria-hidden="true">{offerImage(offer.item_image_url) ? <img src={offerImage(offer.item_image_url)!} alt="" loading="lazy" /> : <UiIcon name="package" />}</span>
      <div className="store-offer-copy"><h3>{offer.item_name}</h3>{(offer.item_type || offer.item_description) && <p className="store-offer-description">{[offer.item_type ? itemTypeLabels[offer.item_type] ?? offer.item_type : null, offer.item_description].filter(Boolean).join(' · ')}</p>}</div>
      <div className="store-offer-actions"><span className="store-offer-price">{money(offer.price)} {store.currency_name}</span>
        {!offer.is_available ? <span className="store-offer-status">Indisponível</span> : store.balance < offer.price && <span className="store-offer-status">Saldo insuficiente</span>}
        <button className="button primary" type="button" disabled={busy || !characterId || !offer.is_available || !offer.store_product_id || store.character_id !== characterId || store.balance < offer.price} onClick={() => { if (offer.store_product_id && characterId) setPending({ characterId, offerId: offer.store_product_id, price: offer.price, currency: store.currency_name }); }}>Comprar</button>
      </div>
    </section>)}</div>
    {confirmation && <section className="store-purchase-review" aria-label="Confirmar compra">
      <h3>Confirmar compra</h3><p>{confirmation.item_name} para {characterName}: {money(confirmation.price)} {store!.currency_name}.</p>
      <div><button className="button primary" type="button" onClick={() => { if (confirmation.store_product_id) { setPending(null); onPurchase(confirmation.store_product_id); } }}>Confirmar compra</button><button className="button secondary" type="button" onClick={() => setPending(null)}>Cancelar compra</button></div>
    </section>}
  </article>;
}

export function SystemStore({ systemId, characterId, characterName }: { systemId: string; characterId: string | null; characterName: string }) {
  const [store, setStore] = useState<CharacterStore | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const purchasing = useRef(false);
  useEffect(() => {
    const current = ++generation.current;
    setStore(null); setMessage(null); setBusy(false); purchasing.current = false;
    if (!characterId) return;
    setBusy(true);
    getCharacterStore(systemId, characterId).then((data) => { if (generation.current === current) setStore(data); })
      .catch((error: unknown) => { if (generation.current === current) setMessage(error instanceof Error ? error.message : 'Não foi possível carregar a loja.'); })
      .finally(() => { if (generation.current === current) setBusy(false); });
    return () => { generation.current++; };
  }, [systemId, characterId]);
  async function purchase(offerId: string) {
    if (!characterId || purchasing.current || busy || store?.character_id !== characterId) return;
    purchasing.current = true; setBusy(true); setMessage(null);
    const current = generation.current;
    try {
      const result = await purchaseStoreOffer(systemId, characterId, offerId);
      if (current !== generation.current) return;
      setStore((old) => old ? { ...old, balance: result.balance } : old);
      setMessage(`${result.quantity} unidade de ${result.item_name} adicionada ao inventário de ${characterName}.`);
    } catch (error) {
      if (current !== generation.current) return;
      const text = error instanceof Error ? error.message : '';
      setMessage(text === 'Insufficient balance' ? 'Saldo insuficiente para esta compra.' : text === 'Store offer unavailable' ? 'Esta oferta não está mais disponível.' : 'Não foi possível concluir a compra. Confira seu inventário antes de tentar novamente.');
    } finally { if (current === generation.current) { purchasing.current = false; setBusy(false); } }
  }
  return <StoreCard characterId={characterId} characterName={characterName} store={store} busy={busy} message={message} onPurchase={(id) => void purchase(id)} />;
}
