'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterRestResult } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { restCharacter } from '../../api/sheets';

export function CharacterRestAction({ systemId, characterId, refreshing, onRefresh }: {
  systemId: string;
  characterId: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const [result, setResult] = useState<CharacterRestResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function rest() {
    if (refreshing || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setResult(null);
    setError('');
    try {
      request.current ??= crypto.randomUUID();
      const response = await restCharacter(systemId, characterId, { request_id: request.current });
      request.current = null;
      if (!mounted.current) return;
      setResult(response);
      onRefresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) request.current = null;
      if (mounted.current) setError(cause instanceof ApiError ? cause.message : 'Não foi possível registrar o descanso.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <div className="character-record-rest-bar">
    <button type="button" className="character-record-refresh character-record-rest-button" disabled={busy || refreshing}
      onClick={() => { void rest(); }}>Descansar</button>
    {error && <p role="alert" className="character-record-notice">{error}</p>}
    {result && <p role="status" className="character-record-rest-status">
      Descanso registrado.
      {result.applied && ' As condições foram aplicadas.'}
      {result.resources_recovered === 1 && ' 1 recurso recuperado.'}
      {result.resources_recovered > 1 && ` ${result.resources_recovered} recursos recuperados.`}
      {result.actions_restored === 1 && ' Usos de 1 ação restaurados.'}
      {result.actions_restored > 1 && ` Usos de ${result.actions_restored} ações restaurados.`}
      {!result.applied && result.resources_recovered === 0 && result.actions_restored === 0 && ' Nenhuma condição, saldo ou uso mudou.'}
    </p>}
  </div>;
}
