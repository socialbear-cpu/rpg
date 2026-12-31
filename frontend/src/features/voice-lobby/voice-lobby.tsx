'use client';

import { useSessionDraft } from '../chats/session-draft';
import { useAdventure } from '../dashboard/adventure';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, createVoiceTable, getVoiceLobby, joinVoiceTable, sendSystemLobbyMessage, type VoiceLobbyData } from '../../api';
import { Modal } from '../shell/modal';
import { canReviewVoiceTable, VoiceLobbyPanel } from './voice-lobby-panel';
import { subscribeRoomReconnect, type RoomConnection } from '../chats/room-reconnect';
import { RoomConnectionNotice } from '../chats/room-connection-notice';

export function VoiceLobby({ systemId, characterId, onOpenTable, canCreateRooms }: { canCreateRooms: boolean; systemId: string; characterId: string; onOpenTable: (tableId: string) => void }) {
  const [data, setData] = useState<VoiceLobbyData | null>(null);
  useAdventure(systemId, characterId, 'voice', null, Boolean(data));
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState<string | null>(null), [actionError, setActionError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useSessionDraft('general:' + characterId, Boolean(data)), [creating, setCreating] = useState(false), [attempt, setAttempt] = useState(0);
  const [name, setName] = useState(''), [description, setDescription] = useState(''), [capacity, setCapacity] = useState(5);
  const [connection, setConnection] = useState<RoomConnection>('connecting');
  const generation = useRef(0), pending = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
  useEffect(() => {
    let cancelled = false, running = false, rerun = false;
    async function load() {
      if (cancelled || pending.current || document.visibilityState === 'hidden') return;
      if (running) { rerun = true; return; }
      if (navigator.onLine === false) { setConnection('offline'); setLoading(false); return; }
      setConnection(current => current === 'offline' ? 'reconnecting' : current);
      running = true; const request = ++generation.current;
      try { const result = await getVoiceLobby(systemId, characterId); if (!cancelled && request === generation.current) { setData(result); setLoadError(null); setConnection('connected'); } }
      catch (reason) { if (!cancelled && request === generation.current) { setConnection('reconnecting'); setLoadError(reason instanceof Error ? reason.message : 'Não foi possível carregar o lobby.'); if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) setData(null); } }
      finally { running = false; if (!cancelled) { setLoading(false); if (rerun) { rerun = false; void load(); } } }
    }
    void load(); const timer = window.setInterval(() => { void load(); }, 8000);
    const stopReconnect = subscribeRoomReconnect(() => { void load(); }, () => { generation.current++; setConnection('offline'); setLoading(false); });
    return () => { cancelled = true; window.clearInterval(timer); stopReconnect(); };
  }, [systemId, characterId, attempt]);
  async function mutate(operation: () => Promise<void>) {
    if (pending.current || connection !== 'connected') return; pending.current = true; generation.current++; setBusy(true); setActionError(null);
    try { await operation(); }
    catch (reason) { if (mounted.current) { setActionError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.'); if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setData(null); setConnection('reconnecting'); } } }
    finally { pending.current = false; if (mounted.current) { setBusy(false); setAttempt(value => value + 1); } }
  }
  function enter(tableId: string) { if (connection !== 'connected') return; const table = data?.tables.find(item => item.chat.id === tableId); if (table && canReviewVoiceTable(table)) { onOpenTable(tableId); return; } void mutate(async () => { await joinVoiceTable(systemId, characterId, tableId); if (mounted.current) onOpenTable(tableId); }); }
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const sent = draft.trim(); if (!sent) return;
    void mutate(async () => { const { message } = await sendSystemLobbyMessage(systemId, characterId, sent); if (!mounted.current) return; setDraft(current => current.trim() === sent ? '' : current); setData(current => current ? { ...current, messages: [...current.messages.filter(m => m.id !== message.id), message] } : current); });
  }
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canCreateRooms || !name.trim() || !data?.can_manage) return;
    void mutate(async () => { await createVoiceTable(systemId, characterId, { name, description, max_players: capacity }); if (!mounted.current) return; setCreating(false); setName(''); setDescription(''); });
  }
  const error = actionError ?? loadError;
  return <>
    <RoomConnectionNotice connection={connection} />
    <VoiceLobbyPanel data={data && !canCreateRooms ? { ...data, can_manage: false } : data} loading={loading} error={error} busy={busy} connected={connection === 'connected'} characterId={characterId} draft={draft} onDraftChange={setDraft} onSend={send} onEnter={enter} onCreate={() => setCreating(true)} onRetry={() => { setActionError(null); setAttempt(value => value + 1); }} />
    {canCreateRooms && data?.can_manage && creating && <Modal open busy={busy} title="Criar mesa" onClose={() => { if (!busy) setCreating(false); }}><form className="voice-create-form" onSubmit={create}>
      <label>Nome da mesa<input required data-modal-autofocus maxLength={80} value={name} onChange={event => setName(event.target.value)} disabled={busy} /></label>
      <label>Descrição<textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} disabled={busy} /></label>
      <label>Vagas de personagens<input type="number" min={1} max={30} required value={capacity} onChange={event => setCapacity(Number(event.target.value))} disabled={busy} /></label>
      {error && <p role="alert">{error}</p>}<button type="submit" className="voice-primary" disabled={busy || connection !== 'connected' || !data?.can_manage || !name.trim()}>{busy ? 'Criando…' : 'Criar mesa'}</button>
    </form></Modal>}
  </>;
}
