'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getSystemLobby, getVoiceLobby, type SystemLobbyData, type VoiceLobbyData } from '../../api';

export function useSystemLobby(systemId: string, characterId: string) {
  const [data, setData] = useState<SystemLobbyData | null>(null);
  const [voiceData, setVoiceData] = useState<VoiceLobbyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const mounted = useRef(false);
  const generation = useRef(0);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);

  useEffect(() => {
    let active = true, running = false;
    async function load() {
      if (running || pending.current || document.visibilityState === 'hidden') return;
      running = true;
      const request = ++generation.current;
      const [lobby, voice] = await Promise.allSettled([getSystemLobby(systemId, characterId), getVoiceLobby(systemId, characterId)]);
      running = false;
      if (!active || request !== generation.current) return;
      if (lobby.status === 'fulfilled') { setData(lobby.value); setRevision(value => value + 1); setError(null); }
      else {
        setError(lobby.reason instanceof Error ? lobby.reason.message : 'Não foi possível carregar o saguão.');
        if (lobby.reason instanceof ApiError && [401, 403, 404].includes(lobby.reason.status)) { setData(null); setVoiceData(null); setLoading(false); return; }
      }
      if (voice.status === 'fulfilled') { setVoiceData(voice.value); setVoiceError(null); }
      else {
        setVoiceError(voice.reason instanceof Error ? voice.reason.message : 'Não foi possível carregar as mesas.');
        if (voice.reason instanceof ApiError && [401, 403, 404].includes(voice.reason.status)) setVoiceData(null);
      }
      setLoading(false);
    }
    void load();
    const timer = window.setInterval(() => { void load(); }, 8000);
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('online', onVisible); document.removeEventListener('visibilitychange', onVisible); };
  }, [systemId, characterId, attempt]);

  const reload = useCallback(() => setAttempt(value => value + 1), []);
  async function mutate(operation: () => Promise<unknown>) {
    if (pending.current) return false;
    pending.current = true; generation.current++; setBusy(true); setMutationError(null);
    try { await operation(); return mounted.current; }
    catch (reason) {
      if (mounted.current) {
        setMutationError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.');
        if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setData(null); setVoiceData(null); }
      }
      return false;
    } finally {
      pending.current = false;
      if (mounted.current) { setBusy(false); reload(); }
    }
  }
  return { data, voiceData, loading, error: mutationError ?? error, voiceError, busy, revision, reload, mutate, clearMutationError: () => setMutationError(null) };
}
