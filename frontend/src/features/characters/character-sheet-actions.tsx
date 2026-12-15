'use client';

import { useEffect, useRef, useState } from 'react';
import type { SheetActionDefinition, SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { executeCharacterAction } from '../../api/sheets';

type ActionContext = {
  systemId: string;
  characterId: string;
  refreshing: boolean;
  onRefresh: () => void;
};

function CharacterSheetAction({ action, resource, systemId, characterId, refreshing, onRefresh }: ActionContext & {
  action: SheetActionDefinition;
  resource: SheetResourceDefinition | undefined;
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function execute() {
    if (refreshing || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      request.current ??= crypto.randomUUID();
      const result = await executeCharacterAction(systemId, characterId, action.key, { request_id: request.current });
      request.current = null;
      if (!mounted.current) return;
      setMessage(result.cost && resource
        ? `${action.label} executada. Consumo de ${result.cost} de ${resource.label}.`
        : `${action.label} executada.`);
      if (result.cost > 0) onRefresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) request.current = null;
      if (mounted.current) setError(cause instanceof ApiError ? cause.message : 'Não foi possível executar a ação.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <article className="character-record-field width-half">
    <h3>{action.label}</h3>
    {action.description && <p>{action.description}</p>}
    {resource && <p>Custo de {resource.spend_amount} de {resource.label}</p>}
    <button type="button" className="character-record-refresh" disabled={busy || refreshing}
      onClick={() => { void execute(); }}>Executar {action.label}</button>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="character-record-notice">{error}</p>}
  </article>;
}

export function CharacterSheetActions({ actions, resources, ...context }: ActionContext & {
  actions: SheetActionDefinition[];
  resources: SheetResourceDefinition[];
}) {
  return <section className="character-record-sheet-section" aria-label="Ações do personagem">
    <h2>Ações da ficha</h2>
    <div className="character-record-fields">
      {actions.map((action) => <CharacterSheetAction key={action.key} action={action} {...context}
        resource={resources.find(({ key }) => key === action.resource_key)} />)}
    </div>
  </section>;
}
