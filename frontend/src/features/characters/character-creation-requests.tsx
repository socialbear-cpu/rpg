'use client';

import { useEffect, useId, useState } from 'react';
import { UiIcon } from '../shell/ui-icon';
import { usePopoverDismiss } from '../shell/use-popover-dismiss';
import type { CreationRequests } from '@rpg/contracts/http/creation';
import { decideCreationRequest, getCreationRequests } from '../../api/characters';

const labels = { pending: 'Em análise', approved: 'Aprovado', rejected: 'Recusado' } as const;

export function CharacterCreationRequests({ systemId, submitted, onApproved }: {
  systemId: string;
  submitted: boolean;
  onApproved: () => void;
}) {
  const [open, setOpen] = useState(submitted);
  const [listing, setListing] = useState<CreationRequests | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const container = usePopoverDismiss(open, setOpen, busy);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void getCreationRequests(systemId, controller.signal).then((value) => {
      if (!controller.signal.aborted) {
        setListing(value);
        setError('');
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError('Não foi possível consultar os pedidos.');
    });
    return () => controller.abort();
  }, [systemId, open, attempt]);

  async function decide(id: string, status: 'approved' | 'rejected') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await decideCreationRequest(systemId, id, status);
      setAttempt((value) => value + 1);
      if (status === 'approved') onApproved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível decidir o pedido.');
    } finally {
      setBusy(false);
    }
  }

  return <div ref={container}>
    <button type="button" className="gallery-action" aria-label="Pedidos de criação" title="Pedidos de criação"
      aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(!open)}>
      <UiIcon name="rune-sheet" />
    </button>
    {open && <section id={panelId} className="gallery-request-panel" aria-label="Pedidos de criação">
      <header><strong>Pedidos de criação</strong>
        <button type="button" disabled={busy} onClick={() => setAttempt((value) => value + 1)}>Atualizar pedidos</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {!error && !listing && <p role="status">Carregando pedidos…</p>}
      {listing?.requests.length === 0 && <p>Nenhum pedido de criação.</p>}
      {listing?.requests.map(({ id, character_name, attributes, status }) => <section key={id} aria-label={character_name}>
        <strong>{character_name}</strong> <span>{labels[status]}</span>
        {listing.can_review && status === 'pending' && <>
          <dl>{Object.entries(attributes).map(([key, value]) => <div key={key}><dt>{key}</dt>
            <dd>{Array.isArray(value) ? value.join(', ') : String(value ?? '—')}</dd></div>)}</dl>
          <button type="button" disabled={busy} onClick={() => void decide(id, 'approved')}>Aprovar {character_name}</button>
          <button type="button" disabled={busy} onClick={() => void decide(id, 'rejected')}>Recusar {character_name}</button>
        </>}
      </section>)}
    </section>}
  </div>;
}
