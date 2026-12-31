'use client';

import { useSessionDraft } from '../chats/session-draft';
import { useAdventure } from '../dashboard/adventure';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, getCharacterChatMessages, getVoiceTable, leaveVoiceTable, rollVoiceTableDice, sendCharacterChatMessage, updateVoiceTable, type ChatMessage, type VoiceTable } from '../../api';
import { BifrostLoading } from '../loading/bifrost-loading';
import { UiIcon } from '../shell/ui-icon';
import { VoiceScene } from './voice-scene';
import { subscribeRoomReconnect, type RoomConnection } from '../chats/room-reconnect';
import { RoomConnectionNotice } from '../chats/room-connection-notice';
import { getVoiceTableControls, getVoiceTableWriteNotice } from './voice-table-controls';
import { RoomEncounter } from '../system-lobby/room-encounter';

export function VoiceTableView({ systemId, characterId, tableId, onBackToLobby, onWritableTableChange, onTargetTableChange }: {
  systemId: string;
  characterId: string;
  tableId: string;
  onBackToLobby: () => void;
  onWritableTableChange?: (tableId: string | null) => void;
  onTargetTableChange?: (table: VoiceTable | null) => void;
}) {
  const [table, setTable] = useState<VoiceTable | null>(null), [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState<string | null>(null), [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [attempt, setAttempt] = useState(0), [draft, setDraft] = useSessionDraft('table:' + characterId + ':' + tableId, Boolean(table?.chat.permissions.view && table.chat.permissions.write && table.chat.is_member));
  const [faces, setFaces] = useState(20), [quantity, setQuantity] = useState(1), [modifier, setModifier] = useState(0), [roll, setRoll] = useState<{ rolls: number[]; total: number } | null>(null);
  const [imageDraft, setImageDraft] = useState('');
  const [connection, setConnection] = useState<RoomConnection>('connecting');
  const alive = useRef(true), pending = useRef(false), generation = useRef(0);
  useAdventure(systemId, characterId, 'voice', tableId, Boolean(table?.chat.is_member && table.chat.permissions.view && table.phase !== 'closed'));
  const writable = table !== null && getVoiceTableControls(table, connection === 'connected').canWrite;
  useEffect(() => {
    onWritableTableChange?.(writable ? tableId : null);
    return () => { onWritableTableChange?.(null); };
  }, [onWritableTableChange, tableId, writable]);
  useEffect(() => {
    onTargetTableChange?.(connection === 'connected' && table?.chat.is_member && table.chat.permissions.view
      && table.chat.status === 'active' && table.phase !== 'closed' ? table : null);
  }, [connection, table, onTargetTableChange]);
  useEffect(() => () => onTargetTableChange?.(null), [onTargetTableChange]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; generation.current++; }; }, []);
  useEffect(() => {
    let cancelled = false, running = false, rerun = false;
    async function load() {
      if (cancelled || pending.current || document.visibilityState === 'hidden') return;
      if (running) { rerun = true; return; }
      if (navigator.onLine === false) { setConnection('offline'); setLoading(false); return; }
      setConnection(current => current === 'offline' ? 'reconnecting' : current);
      running = true; const request = ++generation.current;
      try { const [result, history] = await Promise.all([getVoiceTable(systemId, characterId, tableId), getCharacterChatMessages(characterId, tableId)]); if (!cancelled && request === generation.current) { setTable(result.table); setMessages(history.messages); setLoadError(null); setConnection('connected'); } }
      catch (reason) { if (!cancelled && request === generation.current) { setConnection('reconnecting'); setLoadError(reason instanceof Error ? reason.message : 'Não foi possível carregar a mesa.'); if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setTable(null); setMessages([]); } } }
      finally { running = false; if (!cancelled) { setLoading(false); if (rerun) { rerun = false; void load(); } } }
    }
    void load(); const timer = window.setInterval(() => { void load(); }, 5000);
    const stopReconnect = subscribeRoomReconnect(() => { void load(); }, () => { generation.current++; setConnection('offline'); setLoading(false); });
    return () => { cancelled = true; window.clearInterval(timer); stopReconnect(); };
  }, [systemId, characterId, tableId, attempt]);
  async function mutate(action: () => Promise<void>) {
    if (pending.current || connection !== 'connected') return; pending.current = true; generation.current++; setBusy(true); setActionError(null);
    try { await action(); }
    catch (reason) { if (alive.current) { setActionError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.'); if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setTable(null); setMessages([]); setConnection('reconnecting'); } } }
    finally { pending.current = false; if (alive.current) { setBusy(false); setAttempt(value => value + 1); } }
  }
  function send(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const content = draft.trim(); if (!content || !table || !getVoiceTableControls(table, connection === 'connected').canWrite) return; void mutate(async () => { await sendCharacterChatMessage(characterId, tableId, content); if (alive.current) setDraft(current => current.trim() === content ? '' : current); }); }
  function configure(input: Parameters<typeof updateVoiceTable>[3]) { if (!table || !getVoiceTableControls(table, connection === 'connected').canManage) return; void mutate(async () => { const result = await updateVoiceTable(systemId, characterId, tableId, input); if (alive.current) setTable(result.table); }); }
  if (loading) return <BifrostLoading variant="panel" label="Carregando mesa…" />;
  const error = actionError ?? loadError;
  if (!table) return <section><RoomConnectionNotice connection={connection} /><p className="voice-error" role="alert">{error ?? 'Esta mesa está indisponível. Entre pelo lobby com seu personagem.'}</p><button type="button" onClick={() => { setActionError(null); setAttempt(v => v + 1); }}>Tentar novamente</button><button type="button" onClick={onBackToLobby}>Voltar ao saguão</button></section>;
  const { canManage, canWrite } = getVoiceTableControls(table, connection === 'connected');
  return <>
    <RoomConnectionNotice connection={connection} />
    {error && <p className="voice-error" role="alert">{error}<button type="button" onClick={() => { setActionError(null); setAttempt(v => v + 1); }}>Tentar novamente</button></p>}
    <div className="voice-session-grid">
      <section className="voice-dice" aria-labelledby="voice-dice-heading"><h2 id="voice-dice-heading">Mesa de dados</h2>
        <div className="voice-dice-result" role="status" aria-live="polite"><span className="voice-die-shape" data-faces={faces}><span>{roll?.rolls[0] ?? (faces === 100 ? '00' : faces)}</span></span>{roll ? <><strong>Total {roll.total}</strong><small>{roll.rolls.join(' + ')}{modifier ? ` ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}` : ''}</small></> : <small>Pronto para rolar</small>}</div>
        <details className="voice-roll-options"><summary>Ajustar rolagem</summary><div className="voice-dice-types" role="group" aria-label="Tipo de dado">{[4, 6, 8, 10, 12, 20, 100].map(value => <button type="button" key={value} aria-pressed={faces === value} aria-label={`Dado de ${value} faces`} onClick={() => { setFaces(value); setRoll(null); }}><span className="voice-die-shape" data-faces={value}><span>{value === 100 ? '00' : value}</span></span></button>)}</div><div className="voice-roll-fields"><label>Quantidade<input type="number" min={1} max={20} value={quantity} onChange={event => setQuantity(Number(event.target.value))} /></label><label>Modificador<input type="number" min={-100} max={100} value={modifier} onChange={event => setModifier(Number(event.target.value))} /></label></div></details>
        <button type="button" className="voice-primary" disabled={busy || !canWrite || !Number.isInteger(quantity) || quantity < 1 || quantity > 20 || !Number.isInteger(modifier) || Math.abs(modifier) > 100} onClick={() => { void mutate(async () => { const result = await rollVoiceTableDice(systemId, characterId, tableId, { faces, quantity, modifier }); if (alive.current) setRoll(result); }); }}>Rolar {quantity}d{faces}{modifier ? ` ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}` : ''}</button>
        <small className="voice-muted">Resultado compartilhado na conversa.</small>
      </section>
      <section className="voice-scene-panel" aria-labelledby="voice-table-title"><header className="voice-scene-heading"><h2 id="voice-table-title">{table.chat.name}</h2><span>{table.phase === 'closed' ? 'Encerrada' : table.phase === 'playing' ? 'Em sessão' : 'Reunindo o grupo'}</span></header>
        {canManage && <details className="voice-scene-settings"><summary>Cenário e sessão</summary><label>Cenário<select disabled={busy} value={table.scene} onChange={event => configure({ scene: event.target.value as VoiceTable['scene'], scene_image_url: null })}><option value="ruins">Ruínas</option><option value="forest">Floresta</option></select></label><form onSubmit={event => { event.preventDefault(); configure({ scene_image_url: imageDraft.trim() || null }); }}><label>Imagem do cenário (HTTPS)<input type="url" placeholder="https://…" value={imageDraft} onChange={event => setImageDraft(event.target.value)} /></label><button type="submit" disabled={busy}>Aplicar imagem</button></form><label>Estado da sessão<select disabled={busy} value={table.phase} onChange={event => configure({ phase: event.target.value as VoiceTable['phase'] })}><option value="waiting">Reunindo o grupo</option><option value="playing">Em sessão</option><option value="closed">Encerrada</option></select></label></details>}
        <VoiceScene scene={table.scene} imageUrl={table.scene_image_url} participants={table.participants} canManage={canManage} busy={busy} onMove={(id, x, y) => configure({ tokens: [{ character_id: id, x, y }] })} />
        <div className="voice-session-members">{table.participants.map(p => <span key={p.character_id}>{p.character_name}</span>)}</div>
        <RoomEncounter key={tableId} systemId={systemId} roomId={tableId} />
        {canManage && <p className="voice-muted">Arraste os tokens ou selecione um e use as setas do teclado.</p>}
        <button type="button" className="voice-leave" disabled={busy || connection !== 'connected'} onClick={() => { void mutate(async () => { await leaveVoiceTable(systemId, characterId, tableId); if (alive.current) onBackToLobby(); }); }}>Sair desta mesa</button>
      </section>
      <section className="voice-table-conversation" aria-labelledby="voice-table-chat"><h2 id="voice-table-chat">Conversa da mesa</h2><ol className="voice-system-messages" aria-live="polite" aria-label="Mensagens da mesa">{messages.length === 0 && <li className="voice-empty">Nenhuma mensagem ainda.</li>}{messages.map(message => <li key={message.id}><strong>{table.participants.find(p => p.character_id === message.character_id)?.character_name ?? 'Personagem'}{message.character_id === characterId && ' · Você'}</strong><p>{message.content}</p></li>)}</ol><form className="voice-composer" onSubmit={send}><label className="voice-sr-only" htmlFor="voice-table-message">Mensagem para a mesa</label><textarea id="voice-table-message" rows={1} value={draft} onChange={event => setDraft(event.target.value)} disabled={busy || !canWrite} maxLength={2000} required placeholder="Conversar com o grupo…" /><button type="submit" className="voice-primary" aria-label="Enviar mensagem para a mesa" disabled={busy || !canWrite || !draft.trim()}><UiIcon name="send" /></button></form>{!canWrite && <p className="voice-muted">{getVoiceTableWriteNotice(table, connection === 'connected')}</p>}</section>
    </div>
  </>;
}
