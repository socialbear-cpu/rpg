'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, createVoiceTable, getVoiceLobby, joinVoiceTable, sendSystemLobbyMessage, type VoiceLobbyData } from '../../api';
import { Modal } from '../shell/modal';
import { canReviewVoiceTable, VoiceLobbyPanel } from './voice-lobby-panel';

export function VoiceLobby({ systemId, characterId, onOpenTable }: { systemId: string; characterId: string; onOpenTable: (tableId: string) => void }) {
  const [data, setData] = useState<VoiceLobbyData | null>(null);
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState<string | null>(null), [actionError, setActionError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(''), [creating, setCreating] = useState(false), [attempt, setAttempt] = useState(0);
  const [name, setName] = useState(''), [description, setDescription] = useState(''), [capacity, setCapacity] = useState(5);
  const generation = useRef(0), pending = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
  useEffect(() => {
    let cancelled = false, running = false;
    async function load() {
      if (running || pending.current || document.visibilityState === 'hidden') return;
      running = true; const request = ++generation.current;
      try { const result = await getVoiceLobby(systemId, characterId); if (!cancelled && request === generation.current) { setData(result); setLoadError(null); } }
      catch (reason) { if (!cancelled && request === generation.current) { setLoadError(reason instanceof Error ? reason.message : 'Não foi possível carregar o lobby.'); if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) setData(null); } }
      finally { running = false; if (!cancelled) setLoading(false); }
    }
    void load(); const timer = window.setInterval(() => { void load(); }, 8000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [systemId, characterId, attempt]);
  async function mutate(operation: () => Promise<void>) {
    if (pending.current) return; pending.current = true; generation.current++; setBusy(true); setActionError(null);
    try { await operation(); }
    catch (reason) { if (mounted.current) setActionError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.'); }
    finally { pending.current = false; if (mounted.current) { setBusy(false); setAttempt(value => value + 1); } }
  }
  function enter(tableId: string) { const table = data?.tables.find(item => item.chat.id === tableId); if (table && canReviewVoiceTable(table)) { onOpenTable(tableId); return; } void mutate(async () => { await joinVoiceTable(systemId, characterId, tableId); if (mounted.current) onOpenTable(tableId); }); }
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const sent = draft.trim(); if (!sent) return;
    void mutate(async () => { const { message } = await sendSystemLobbyMessage(systemId, characterId, sent); if (!mounted.current) return; setDraft(current => current.trim() === sent ? '' : current); setData(current => current ? { ...current, messages: [...current.messages.filter(m => m.id !== message.id), message] } : current); });
  }
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!name.trim()) return;
    void mutate(async () => { await createVoiceTable(systemId, characterId, { name, description, max_players: capacity }); if (!mounted.current) return; setCreating(false); setName(''); setDescription(''); });
  }
  const error = actionError ?? loadError;
  return <>
    <VoiceLobbyPanel data={data} loading={loading} error={error} busy={busy} characterId={characterId} draft={draft} onDraftChange={setDraft} onSend={send} onEnter={enter} onCreate={() => setCreating(true)} onRetry={() => { setActionError(null); setAttempt(value => value + 1); }} />
    {creating && <Modal open busy={busy} title="Criar mesa" onClose={() => { if (!busy) setCreating(false); }}><form className="voice-create-form" onSubmit={create}>
      <label>Nome da mesa<input required data-modal-autofocus maxLength={80} value={name} onChange={event => setName(event.target.value)} disabled={busy} /></label>
      <label>Descrição<textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} disabled={busy} /></label>
      <label>Vagas de personagens<input type="number" min={1} max={30} required value={capacity} onChange={event => setCapacity(Number(event.target.value))} disabled={busy} /></label>
      {error && <p role="alert">{error}</p>}<button type="submit" className="voice-primary" disabled={busy || !name.trim()}>{busy ? 'Criando…' : 'Criar mesa'}</button>
    </form></Modal>}
  </>;
}
