'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, getSystemManagementContext, type GameSystem, type SystemManagementContext } from '../../api';
import { hasSession } from '../../supabase-auth';

export function useSystemManagement(systemId: string) {
  const router = useRouter();
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  const [error, setError] = useState('');
  const [context, setContext] = useState<SystemManagementContext | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setContext(null); setState('loading'); setError('');
    if (!hasSession()) { router.replace('/'); return; }
    void getSystemManagementContext(systemId).then(result => {
      if (active) { setContext(result); setState('ready'); }
    }).catch(reason => {
      if (!active) return;
      setError(reason instanceof Error ? reason.message : 'Não foi possível carregar o sistema.');
      setState(reason instanceof ApiError && [403, 404].includes(reason.status) ? 'forbidden' : 'error');
    });
    return () => { active = false; };
  }, [systemId, attempt, router]);
  const reload = useCallback(() => setAttempt(value => value + 1), []);
  const updateSystemDetails = useCallback((system: GameSystem) => setContext(current => current?.system.id === system.id ? { ...current, system } : current), []);
  return { state, error, context: context?.system.id === systemId ? context : null, reload, updateSystemDetails };
}
