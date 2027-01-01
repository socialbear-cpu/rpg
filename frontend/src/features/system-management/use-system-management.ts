'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, getSystemManagementContext, type GameSystem, type SystemManagementContext } from '../../api';
import { watchSystemAccess } from '../shell/watch-system-access';
import { hasSession } from '../../supabase-auth';

export function useSystemManagement(systemId: string) {
  const router = useRouter();
  const [accessLost, setAccessLost] = useState<'map' | 'sheet' | null>(null);
  const onMapAccessLost = useCallback(() => setAccessLost('map'), []);
  const onSheetAccessLost = useCallback(() => setAccessLost('sheet'), []);
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  const [error, setError] = useState('');
  const [context, setContext] = useState<SystemManagementContext | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let generation = 0;
    setContext(null); setState('loading'); setError('');
    async function load() {
      const request = ++generation;
      if (!hasSession()) {
        setContext(null);
        router.replace('/');
        return;
      }
      try {
        const result = await getSystemManagementContext(systemId);
        if (request !== generation) return;
        if (result.system.id !== systemId || !result.capabilities.enter) {
          setContext(null);
          setState('forbidden');
          return;
        }
        setContext(current => current ? { ...current, access: result.access, capabilities: result.capabilities } : result);
        setState('ready');
      } catch (reason) {
        if (request !== generation) return;
        setContext(null);
        setError(reason instanceof Error ? reason.message : 'Não foi possível carregar o sistema.');
        setState(reason instanceof ApiError && [401, 403, 404].includes(reason.status) ? 'forbidden' : 'error');
      }
    }
    void load();
    const stop = watchSystemAccess(load);
    return () => { generation++; stop(); };
  }, [systemId, attempt, router]);
  const reload = useCallback(() => setAttempt(value => value + 1), []);
  const updateSystemDetails = useCallback((system: GameSystem) => setContext(current => current?.system.id === system.id ? { ...current, system } : current), []);
  return {
    state: accessLost ? 'forbidden' as const : state, error,
    context: !accessLost && context?.system.id === systemId ? context : null,
    reload, updateSystemDetails, accessLost, onMapAccessLost, onSheetAccessLost,
  };
}
