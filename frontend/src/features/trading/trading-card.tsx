'use client';

import { BifrostLoading } from '../loading/bifrost-loading';
import { StatusNotice } from '../shell/status-notice';

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import type { FormEventHandler } from 'react';
import {
  cancelTradeOffer,
  counterTradeOffer,
  createTradeOffer,
  getTradeCharacterInventory,
  getTradeCharacters,
  getTradeOffers,
  respondToTradeOffer,
  type DailyLoginSystemView,
  type TradeCharacter,
  type TradeInventoryStack,
  type TradeOffer,
  type TradeOfferBox,
} from '../../api';
import { reviewTradeOffer } from './trade-composer';

type StackSelection = Record<string, number>;

function useTradeRead() {
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const retry = () => setAttempt(value => value + 1);
  const failure = error ? <div className="notice error" role="alert">
    <p>{error}</p>
    <button className="button secondary" type="button" onClick={retry}>Tentar novamente</button>
  </div> : null;
  return { attempt, retry, setError, failure };
}

export type TradingCardViewProps = {
  failures?: Partial<Record<'characters' | 'sender' | 'recipient' | 'offers', ReactNode>>;
  systems: DailyLoginSystemView[];
  selectedSystemId: string;
  characters: TradeCharacter[];
  senderCharacterId: string;
  recipientCharacterId: string;
  senderStacks: TradeInventoryStack[];
  recipientStacks: TradeInventoryStack[];
  senderSelection: StackSelection;
  recipientSelection: StackSelection;
  offers: TradeOffer[];
  box: TradeOfferBox;
  loading: boolean;
  submitting: boolean;
  busyOfferId?: string | null;
  message: string | null;
  messageIsError: boolean;
  counterOfferId: string | null;
  systemsLoading?: boolean;
  onSystemChange: (systemId: string) => void;
  onSenderCharacterChange: (characterId: string) => void;
  onRecipientCharacterChange: (characterId: string) => void;
  onSenderQuantityChange: (stackId: string, quantity: number) => void;
  onRecipientQuantityChange: (stackId: string, quantity: number) => void;
  onSubmitComposer: FormEventHandler<HTMLFormElement>;
  onBoxChange: (box: TradeOfferBox) => void;
  onRespond: (offerId: string, action: 'accept' | 'decline') => void;
  onStartCounter: (offer: TradeOffer) => void;
  onCancelCounter: () => void;
  onCancel: (offerId: string) => void;
};

const statusLabels: Record<TradeOffer['status'], string> = {
  pending: 'Pendente', accepted: 'Aceita', declined: 'Recusada', cancelled: 'Cancelada',
  countered: 'Contraproposta enviada', expired: 'Expirada', invalidated: 'Indisponível',
};

function formatMetadata(metadata: Record<string, unknown>) {
  const entries = Object.entries(metadata);
  if (entries.length === 0) return 'sem características adicionais';
  return entries.map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`).join(' · ');
}

function OfferLines({ title, lines }: { title: string; lines: TradeOffer['sender_lines'] }) {
  return <div className="trade-offer-lines">
    <h4>{title}</h4>
    {lines.length === 0 ? <p className="trade-empty-lines">Nenhum item oferecido.</p> : <ul>
      {lines.map((line) => <li key={`${line.stack_id}-${line.item_id}`}>
        <span>{line.quantity} × {line.item_name}</span>
        <small>{formatMetadata(line.metadata)}</small>
      </li>)}
    </ul>}
  </div>;
}

function StackQuantityRows({
  stacks,
  selection,
  onChange,
  label,
}: {
  stacks: TradeInventoryStack[];
  selection: StackSelection;
  onChange: (stackId: string, quantity: number) => void;
  label: string;
}) {
  if (stacks.length === 0) return <p className="trade-empty-lines">Este personagem não tem itens disponíveis para troca.</p>;
  return <div className="trade-stack-list">
    {stacks.map((stack) => <label className="trade-stack-row" key={stack.stack_id}>
      <span><strong>{stack.item_name}</strong><small>{stack.quantity} disponíveis · {formatMetadata(stack.metadata)}</small></span>
      <input
        type="number"
        min={0}
        max={stack.quantity}
        step={1}
        value={Number.isFinite(selection[stack.stack_id] ?? 0) ? selection[stack.stack_id] ?? 0 : ''}
        aria-label={`${label}: ${stack.item_name}, ${formatMetadata(stack.metadata)}`}
        onChange={(event) => onChange(stack.stack_id, event.target.value === '' ? 0 : Number(event.target.value))}
      />
    </label>)}
  </div>;
}

export function TradingCardView({
  systems,
  selectedSystemId,
  characters,
  senderCharacterId,
  recipientCharacterId,
  senderStacks,
  recipientStacks,
  senderSelection,
  recipientSelection,
  offers,
  box,
  loading,
  submitting,
  busyOfferId = null,
  message,
  messageIsError,
  counterOfferId,
  systemsLoading = false,
  failures = {},
  onSystemChange,
  onSenderCharacterChange,
  onRecipientCharacterChange,
  onSenderQuantityChange,
  onRecipientQuantityChange,
  onSubmitComposer,
  onBoxChange,
  onRespond,
  onStartCounter,
  onCancelCounter,
  onCancel,
}: TradingCardViewProps) {
  const [reviewed, setReviewed] = useState<string | null>(null);
  const tabsId = useId();
  const tabs = useRef<Partial<Record<TradeOfferBox, HTMLButtonElement>>>({});
  const activeSystems = systems.filter((entry) => entry.system.is_active && entry.characters.length > 0);
  const selectedSystem = activeSystems.find((entry) => entry.system.id === selectedSystemId);
  const ownCharacters = characters.filter((character) => character.is_mine);
  const otherCharacters = characters.filter((character) => !character.is_mine);
  const review = reviewTradeOffer(senderStacks, recipientStacks, senderSelection, recipientSelection);
  const senderCharacter = characters.find((character) => character.id === senderCharacterId);
  const recipientCharacter = characters.find((character) => character.id === recipientCharacterId);
  const signature = JSON.stringify({ selectedSystemId, senderCharacterId, recipientCharacterId, senderSelection, recipientSelection, senderStacks, recipientStacks, counterOfferId });
  const reviewOpen = reviewed === signature;
  const composerTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (counterOfferId) composerTitle.current?.focus(); }, [counterOfferId]);
  useEffect(() => { setReviewed(null); }, [selectedSystemId, counterOfferId]);
  const reviewTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (reviewOpen) reviewTitle.current?.focus(); }, [reviewOpen]);
  const canSubmit = !failures.characters && !failures.sender && !failures.recipient && !submitting && !loading && !systemsLoading && Boolean(selectedSystem) && review.valid && Boolean(senderCharacter?.is_mine) && Boolean(recipientCharacter && !recipientCharacter.is_mine);
  function submitAfterReview(event: FormEvent<HTMLFormElement>) {
    if (!canSubmit) { event.preventDefault(); return; }
    if (!reviewOpen) { event.preventDefault(); setReviewed(signature); return; }
    setReviewed(null);
    onSubmitComposer(event);
  }
  function navigateBox(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const order: TradeOfferBox[] = ['incoming', 'sent', 'history'];
    const index = order.indexOf(box);
    const next = event.key === 'ArrowRight' ? order[(index + 1) % 3] : event.key === 'ArrowLeft' ? order[(index + 2) % 3]
      : event.key === 'Home' ? order[0] : event.key === 'End' ? order[2] : undefined;
    if (!next) return;
    event.preventDefault(); onBoxChange(next); tabs.current[next]?.focus();
  }
  const summary = {
    empty: 'Nenhum item selecionado. Escolha itens de pelo menos um dos inventários.',
    gift: 'Presente: você oferece itens sem pedir outros em troca.',
    request: 'Solicitação de itens: você pede itens sem oferecer outros em troca.',
    exchange: 'Troca bilateral: há itens dos dois lados.',
  }[review.kind];

  return <article className="card trading-card">
    <div className="trade-guide"><span aria-hidden="true">01</span><p>Escolha os personagens</p><span aria-hidden="true">02</span><p>Compare os inventários</p><span aria-hidden="true">03</span><p>Revise e envie</p></div>
    <p className="card-copy trade-safety-note">Os itens só mudam de inventário quando a oferta é aceita.</p>
    <StatusNotice message={message} isError={messageIsError} />
    {(systemsLoading || loading) && <BifrostLoading variant="panel" label="Carregando ofertas e personagens…" />}
    {!systemsLoading && activeSystems.length === 0 && <p className="card-copy">Nenhum sistema com personagem ativo disponível para troca.</p>}
    {activeSystems.length > 0 && <>
      <div className="trade-workspace">
      <form className="trade-composer" onSubmit={submitAfterReview}>
        <div className="trade-composer-heading">
          <div><p className="eyebrow">NOVA NEGOCIAÇÃO</p><h2 ref={composerTitle} tabIndex={-1}>{counterOfferId ? 'Contraproposta' : 'Criar oferta de troca'}</h2>
            {counterOfferId && <p>Você pode ajustar os itens dos dois lados antes de devolver a oferta.</p>}
          </div>
          {counterOfferId && <button className="button secondary" type="button" disabled={submitting} onClick={onCancelCounter}>Sair da contraproposta</button>}
        </div>
        {!counterOfferId && activeSystems.length > 1 && <label className="daily-field" htmlFor="trade-system">Sistema de RPG
          <select id="trade-system" disabled={submitting} value={selectedSystem?.system.id ?? ''} onChange={(event) => onSystemChange(event.target.value)}>
            {activeSystems.map(({ system }) => <option key={system.id} value={system.id}>{system.name}</option>)}
          </select>
        </label>}
        {counterOfferId && <div className="trade-counter-note">Personagens: {senderCharacter?.character_name ?? 'seu personagem'} ↔ {recipientCharacter?.character_name ?? 'personagem parceiro'}.</div>}
        {failures.characters}
        <div className="trade-composer-columns">
          <fieldset className="trade-side" disabled={submitting}>
            <legend>Você oferece</legend>
            {!counterOfferId && <label className="daily-field" htmlFor="trade-sender-character">Seu personagem
              <select id="trade-sender-character" value={senderCharacterId} onChange={(event) => onSenderCharacterChange(event.target.value)} required>
                {ownCharacters.map((character) => <option key={character.id} value={character.id}>{character.character_name}</option>)}
              </select>
            </label>}
            {counterOfferId && <p className="trade-fixed-character">{senderCharacter?.character_name ?? 'Seu personagem'}</p>}
            {!failures.characters && (failures.sender ?? <StackQuantityRows stacks={senderStacks} selection={senderSelection} onChange={onSenderQuantityChange} label="Oferecer" />)}
          </fieldset>
          <fieldset className="trade-side" disabled={submitting}>
            <legend>Você pede em troca</legend>
            {!counterOfferId && <label className="daily-field" htmlFor="trade-recipient-character">Personagem do outro jogador
              <select id="trade-recipient-character" value={recipientCharacterId} onChange={(event) => onRecipientCharacterChange(event.target.value)} required>
                {otherCharacters.map((character) => <option key={character.id} value={character.id}>{character.character_name} · {character.owner_display_name}</option>)}
              </select>
            </label>}
            {counterOfferId && <p className="trade-fixed-character">{recipientCharacter?.character_name ?? 'Personagem parceiro'}</p>}
            {!failures.characters && (failures.recipient ?? <StackQuantityRows stacks={recipientStacks} selection={recipientSelection} onChange={onRecipientQuantityChange} label="Pedir" />)}
          </fieldset>
        </div>
        <div className="trade-review" aria-live="polite">
          <strong>Resumo</strong>
          <span>{review.offeredQuantity} item(ns) oferecido(s)</span>
          <span>{review.requestedQuantity} item(ns) solicitado(s)</span>
          <small>{review.error ?? summary}</small>
        </div>
        <div className="trade-composer-actions">
          <button className="button primary" type="submit" disabled={!canSubmit}>
            {submitting ? <BifrostLoading variant="inline" label="Enviando…" /> : reviewOpen ? 'Confirmar envio' : counterOfferId ? 'Enviar contraproposta' : 'Enviar oferta'}
          </button>
          {counterOfferId && <button className="button secondary" type="button" disabled={submitting} onClick={onCancelCounter}>Cancelar</button>}
        </div>
        {reviewOpen && <section className="trade-proposal-review" aria-label="Revisar proposta">
          <h3 tabIndex={-1} ref={reviewTitle}>Revisar proposta</h3><p>{senderCharacter?.character_name} → {recipientCharacter?.character_name}. Confira os itens antes de confirmar o envio.</p>
          <OfferLines title="Você oferece" lines={review.senderLines.map(line => ({ ...line, ...senderStacks.find(stack => stack.stack_id === line.stack_id)!, quantity: line.quantity }))} />
          <OfferLines title="Você solicita" lines={review.recipientLines.map(line => ({ ...line, ...recipientStacks.find(stack => stack.stack_id === line.stack_id)!, quantity: line.quantity }))} />
          <button className="button secondary" type="button" onClick={() => setReviewed(null)}>Editar proposta</button>
        </section>}
      </form>

      <section className="trade-offer-section" aria-label="Ofertas de troca">
        <header className="trade-inbox-heading"><p className="eyebrow">SUAS NEGOCIAÇÕES</p><h2>Acompanhe as propostas</h2><p>Responda, ajuste ou consulte suas trocas.</p></header>
        <div className="trade-box-tabs bifrost-tab-list--segment" role="tablist" aria-label="Caixas de ofertas">
          {(['incoming', 'sent', 'history'] as const).map((value) => <button
            key={value} ref={element => { tabs.current[value] = element ?? undefined; }} id={`${tabsId}-${value}`} type="button" role="tab" aria-selected={box === value} aria-controls={`${tabsId}-panel`} tabIndex={box === value ? 0 : -1} onKeyDown={navigateBox}
            className="bifrost-tab"
            onClick={() => onBoxChange(value)}
          >{value === 'incoming' ? 'Recebidas' : value === 'sent' ? 'Enviadas' : 'Histórico'}</button>)}
        </div>
        {loading && <BifrostLoading variant="panel" label="Carregando caixa de ofertas…" />}
        {failures.offers}
        {!loading && !failures.offers && offers.length === 0 && <p className="card-copy">Não há ofertas nesta caixa.</p>}
        <div className="trade-offer-list" id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${box}`} tabIndex={0}>
          {offers.map((offer) => <article className="trade-offer" key={offer.id}>
            <div className="trade-offer-heading">
              <div><h3>{offer.sender_character.character_name} ↔ {offer.recipient_character.character_name}</h3>
                <p>{offer.sender_character.owner_display_name} → {offer.recipient_character.owner_display_name}</p>
              </div>
              <span className={`trade-status trade-status-${offer.status}`}>{statusLabels[offer.status]}</span>
            </div>
            {offer.status === 'pending' && <p className="trade-expiry">Válida até {new Date(offer.expires_at).toLocaleDateString('pt-BR')}</p>}
            <div className="trade-offer-parts">
              <OfferLines title="Oferece" lines={offer.sender_lines} />
              <OfferLines title="Pede" lines={offer.recipient_lines} />
            </div>
            {offer.status === 'invalidated' && <p className="trade-invalidated" role="status">Oferta indisponível. Um ou mais itens mudaram desde o envio e nenhum item foi transferido.</p>}
            {offer.status === 'pending' && box === 'incoming' && <div className="trade-offer-actions">
              <button className="button primary" type="button" disabled={busyOfferId === offer.id} onClick={() => onRespond(offer.id, 'accept')}>Aceitar</button>
              <button className="button secondary" type="button" disabled={busyOfferId === offer.id} onClick={() => onRespond(offer.id, 'decline')}>Recusar</button>
              <button className="button secondary" type="button" disabled={submitting || busyOfferId === offer.id} onClick={() => onStartCounter(offer)}>Contrapropor</button>
            </div>}
            {offer.status === 'pending' && box === 'sent' && <div className="trade-offer-actions">
              <button className="button secondary" type="button" disabled={busyOfferId === offer.id} onClick={() => onCancel(offer.id)}>Cancelar oferta</button>
            </div>}
          </article>)}
        </div>
      </section>
      </div>
    </>}
  </article>;
}

export function TradingCard({ systems, systemsLoading = false }: { systems: DailyLoginSystemView[]; systemsLoading?: boolean }) {
  const activeSystems = systems.filter((entry) => entry.system.is_active && entry.characters.length > 0);
  const [selectedSystemId, setSelectedSystemId] = useState(activeSystems[0]?.system.id ?? '');
  const [characters, setCharacters] = useState<TradeCharacter[]>([]);
  const [senderCharacterId, setSenderCharacterId] = useState('');
  const [recipientCharacterId, setRecipientCharacterId] = useState('');
  const [senderStacks, setSenderStacks] = useState<TradeInventoryStack[]>([]);
  const [recipientStacks, setRecipientStacks] = useState<TradeInventoryStack[]>([]);
  const [senderSelection, setSenderSelection] = useState<StackSelection>({});
  const [recipientSelection, setRecipientSelection] = useState<StackSelection>({});
  const [offers, setOffers] = useState<TradeOffer[]>([]);
  const [box, setBox] = useState<TradeOfferBox>('incoming');
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  const [loadingSenderInventory, setLoadingSenderInventory] = useState(false);
  const [loadingRecipientInventory, setLoadingRecipientInventory] = useState(false);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const composerInFlight = useRef(false);

  const charactersRead = useTradeRead();
  const senderRead = useTradeRead();
  const recipientRead = useTradeRead();
  const offersRead = useTradeRead();

  function selectSystem(systemId: string) {
    setMessage(null);
    setSelectedSystemId(systemId);
    setCounterOfferId(null);
    setCharacters([]);
    setSenderCharacterId('');
    setRecipientCharacterId('');
    setSenderStacks([]);
    setRecipientStacks([]);
    setSenderSelection({});
    setRecipientSelection({});
  }

  useEffect(() => {
    if (!activeSystems.some((entry) => entry.system.id === selectedSystemId)) {
      const nextSystemId = activeSystems[0]?.system.id ?? '';
      if (nextSystemId !== selectedSystemId) selectSystem(nextSystemId);
    }
  }, [activeSystems, selectedSystemId]);

  useEffect(() => {
    charactersRead.setError('');
    if (!selectedSystemId) {
      setCharacters([]);
      setLoadingCharacters(false);
      return;
    }
    let current = true;
    setLoadingCharacters(true);
    void getTradeCharacters(selectedSystemId).then((result) => {
      if (!current) return;
      setCharacters(result.characters);
      const own = result.characters.filter((character) => character.is_mine);
      const others = result.characters.filter((character) => !character.is_mine);
      if (counterOfferId) {
        if (!own.some(character => character.id === senderCharacterId) || !others.some(character => character.id === recipientCharacterId)) {
          charactersRead.setError('Os personagens da contraproposta não estão disponíveis neste sistema.');
        }
        return;
      }
      setSenderCharacterId(current => own.some(character => character.id === current) ? current : own[0]?.id ?? '');
      setRecipientCharacterId(current => others.some(character => character.id === current) ? current : others[0]?.id ?? '');
      setSenderSelection({});
      setRecipientSelection({});
    }).catch((error) => {
      if (current) {
        setCharacters([]);
        charactersRead.setError(error instanceof Error ? error.message : 'Não foi possível carregar os personagens.');
      }
    }).finally(() => { if (current) setLoadingCharacters(false); });
    return () => { current = false; };
  }, [selectedSystemId, charactersRead.attempt, counterOfferId]);

  useEffect(() => {
    senderRead.setError('');
    if (!selectedSystemId || !senderCharacterId) {
      setSenderStacks([]);
      setLoadingSenderInventory(false);
      return;
    }
    let current = true;
    setLoadingSenderInventory(true);
    void getTradeCharacterInventory(selectedSystemId, senderCharacterId).then((result) => {
      if (current) setSenderStacks(result.stacks);
    }).catch((error) => {
      if (current) {
        setSenderStacks([]);
        senderRead.setError(error instanceof Error ? error.message : 'Não foi possível carregar seu inventário.');
      }
    }).finally(() => { if (current) setLoadingSenderInventory(false); });
    return () => { current = false; };
  }, [selectedSystemId, senderCharacterId, senderRead.attempt]);

  useEffect(() => {
    recipientRead.setError('');
    if (!selectedSystemId || !recipientCharacterId) {
      setRecipientStacks([]);
      setLoadingRecipientInventory(false);
      return;
    }
    let current = true;
    setLoadingRecipientInventory(true);
    void getTradeCharacterInventory(selectedSystemId, recipientCharacterId).then((result) => {
      if (current) setRecipientStacks(result.stacks);
    }).catch((error) => {
      if (current) {
        setRecipientStacks([]);
        recipientRead.setError(error instanceof Error ? error.message : 'Não foi possível carregar o inventário do outro personagem.');
      }
    }).finally(() => { if (current) setLoadingRecipientInventory(false); });
    return () => { current = false; };
  }, [selectedSystemId, recipientCharacterId, recipientRead.attempt]);

  useEffect(() => {
    let current = true;
    setOffers([]);
    setLoadingOffers(true);
    offersRead.setError('');
    void getTradeOffers(box).then(result => {
      if (current) setOffers(result.offers);
    }).catch(error => {
      if (current) offersRead.setError(error instanceof Error ? error.message : 'Não foi possível carregar as ofertas.');
    }).finally(() => { if (current) setLoadingOffers(false); });
    return () => { current = false; };
  }, [box, offersRead.attempt]);

  async function submitComposer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const review = reviewTradeOffer(senderStacks, recipientStacks, senderSelection, recipientSelection);
    if (composerInFlight.current || charactersRead.failure || senderRead.failure || recipientRead.failure || systemsLoading || loadingCharacters || loadingSenderInventory || loadingRecipientInventory || loadingOffers
      || !activeSystems.some(entry => entry.system.id === selectedSystemId) || !review.valid
      || !characters.some(character => character.id === senderCharacterId && character.is_mine)
      || !characters.some(character => character.id === recipientCharacterId && !character.is_mine)) return;
    const { senderLines, recipientLines } = review;
    composerInFlight.current = true;
    setSubmitting(true);
    setMessage(null);
    try {
      if (counterOfferId) {
        await counterTradeOffer(counterOfferId, { sender_lines: senderLines, recipient_lines: recipientLines });
        setMessage('Contraproposta enviada. O jogador recebeu uma nova oferta para avaliar.');
      } else {
        await createTradeOffer({
          sender_character_id: senderCharacterId,
          recipient_character_id: recipientCharacterId,
          sender_lines: senderLines,
          recipient_lines: recipientLines,
        });
        setMessage('Oferta enviada. Os itens permanecem no inventário até a aceitação.');
      }
      setMessageIsError(false);
      setCounterOfferId(null);
      setSenderSelection({});
      setRecipientSelection({});
      offersRead.retry();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível enviar a oferta.');
      setMessageIsError(true);
    } finally {
      composerInFlight.current = false;
      setSubmitting(false);
    }
  }

  async function respond(offerId: string, action: 'accept' | 'decline') {
    setBusyOfferId(offerId);
    setMessage(null);
    try {
      await respondToTradeOffer(offerId, action);
      if (counterOfferId === offerId) {
        setCounterOfferId(null);
        setSenderSelection({});
        setRecipientSelection({});
      }
      setMessage(action === 'accept' ? 'Troca concluída; os itens foram transferidos.' : 'Oferta recusada.');
      setMessageIsError(false);
      offersRead.retry();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível responder à oferta.');
      setMessageIsError(true);
      offersRead.retry();
    } finally {
      setBusyOfferId(null);
    }
  }

  async function cancel(offerId: string) {
    setBusyOfferId(offerId);
    setMessage(null);
    try {
      await cancelTradeOffer(offerId);
      setMessage('Oferta cancelada.');
      setMessageIsError(false);
      offersRead.retry();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível cancelar a oferta.');
      setMessageIsError(true);
      offersRead.retry();
    } finally {
      setBusyOfferId(null);
    }
  }

  function startCounter(offer: TradeOffer) {
    if (composerInFlight.current) return;
    if (!activeSystems.some(entry => entry.system.id === offer.game_system_id)) {
      setMessageIsError(true);
      setMessage('O sistema desta oferta não está disponível.');
      return;
    }
    if (offer.game_system_id !== selectedSystemId) setCharacters([]);
    setSelectedSystemId(offer.game_system_id);
    setCounterOfferId(offer.id);
    setSenderCharacterId(offer.recipient_character.id);
    setRecipientCharacterId(offer.sender_character.id);
    if (selectedSystemId !== offer.game_system_id || senderCharacterId !== offer.recipient_character.id) setSenderStacks([]);
    if (selectedSystemId !== offer.game_system_id || recipientCharacterId !== offer.sender_character.id) setRecipientStacks([]);
    setSenderSelection({});
    setRecipientSelection({});
    setMessage(null);
    setBox('incoming');
  }

  return <TradingCardView
    systems={systems}
    selectedSystemId={selectedSystemId}
    characters={characters}
    senderCharacterId={senderCharacterId}
    recipientCharacterId={recipientCharacterId}
    senderStacks={senderStacks}
    recipientStacks={recipientStacks}
    senderSelection={senderSelection}
    recipientSelection={recipientSelection}
    failures={{ characters: charactersRead.failure, sender: senderRead.failure, recipient: recipientRead.failure, offers: offersRead.failure }}
    offers={offers}
    box={box}
    loading={loadingCharacters || loadingSenderInventory || loadingRecipientInventory || loadingOffers}
    submitting={submitting}
    busyOfferId={busyOfferId}
    message={message}
    messageIsError={messageIsError}
    counterOfferId={counterOfferId}
    systemsLoading={systemsLoading}
    onSystemChange={selectSystem}
    onSenderCharacterChange={(characterId) => { setSenderCharacterId(characterId); setSenderStacks([]); setSenderSelection({}); }}
    onRecipientCharacterChange={(characterId) => { setRecipientCharacterId(characterId); setRecipientStacks([]); setRecipientSelection({}); }}
    onSenderQuantityChange={(stackId, quantity) => setSenderSelection((current) => ({ ...current, [stackId]: quantity }))}
    onRecipientQuantityChange={(stackId, quantity) => setRecipientSelection((current) => ({ ...current, [stackId]: quantity }))}
    onSubmitComposer={submitComposer}
    onBoxChange={setBox}
    onRespond={(offerId, action) => { void respond(offerId, action); }}
    onStartCounter={startCounter}
    onCancelCounter={() => { setCounterOfferId(null); setSenderSelection({}); setRecipientSelection({}); }}
    onCancel={(offerId) => { void cancel(offerId); }}
  />;
}
