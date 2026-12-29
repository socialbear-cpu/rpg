'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { CharacterResource, CharacterResourceOperation } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { getCharacterResources, setCharacterResource } from '../../api/sheets';
import { BifrostLoading } from '../loading/bifrost-loading';

export function CharacterResourcePanel({ systemId, characterId, refreshing, onResourceChange }: {
  systemId: string; characterId: string; refreshing: boolean; onResourceChange: () => void;
}) {
  const [resources, setResources] = useState<CharacterResource[] | null>(null);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (refreshing) return;
    let current = true;
    void getCharacterResources(systemId, characterId)
      .then((result) => { if (current) setResources(result.resources); })
      .catch(() => { if (current) setError('Não foi possível carregar os recursos.'); });
    return () => { current = false; };
  }, [systemId, characterId, refreshing, reload]);

  async function update(resource: CharacterResource, change: { value: number } | { operation: CharacterResourceOperation }) {
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    try {
      const result = await setCharacterResource(systemId, characterId, resource.key, {
        ...change, expected_revision: resource.revision,
      });
      setResources(result.resources);
      onResourceChange();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível salvar o recurso.');
      if (cause instanceof ApiError && cause.status === 409) {
        setResources(null);
        setReload((previous) => previous + 1);
        onResourceChange();
      }
    } finally {
      setBusy(false);
    }
  }

  return <section className="character-record-sheet-section" aria-label="Recursos do personagem" aria-busy={busy || refreshing}>
    <details open className="character-record-collapsible">
      <summary><h2>Recursos</h2>{resources && resources.length > 0 && <span className="character-record-count">{resources.length}</span>}</summary>
      {error && <p role="alert" className="character-record-notice">{error}</p>}
      {!resources && (error
        ? <button type="button" className="character-record-refresh" onClick={() => {
          setError('');
          setReload((previous) => previous + 1);
        }}>Atualizar recursos</button>
        : <BifrostLoading variant="panel" label="Carregando recursos..." />)}
      {resources?.length === 0 && <p className="character-record-notice">Esta ficha não possui recursos.</p>}
      {resources && resources.length > 0 && <div className="character-record-fields">
        {resources.map((resource) => <ResourceValue key={`${resource.key}:${resource.revision}`}
          resource={resource} busy={busy || refreshing} onSave={(value) => { void update(resource, { value }); }}
          onAction={(operation) => { void update(resource, { operation }); }} />)}
      </div>}
    </details>
  </section>;
}

function ResourceValue({ resource, busy, onSave, onAction }: {
  resource: CharacterResource; busy: boolean; onSave: (value: number) => void;
  onAction: (operation: CharacterResourceOperation) => void;
}) {
  const gain = resource.level_gain;
  const [draft, setDraft] = useState(String(resource.current));
  const value = Number(draft);
  const valid = draft.trim() !== '' && Number.isInteger(value) && value >= resource.minimum && value <= resource.maximum;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid && !busy && value !== resource.current) onSave(value);
  }
  return <article className="character-record-field character-record-resource-card">
    <div className="character-record-card-header">
      <h3>{resource.label}</h3>
      <p className="character-record-value character-record-value-badge">{resource.current} / {resource.maximum}</p>
    </div>
    {resource.maximum > resource.minimum && <meter className="character-record-meter" aria-label={resource.label}
      min={resource.minimum} max={resource.maximum} value={resource.current} />}
    {gain && <p className="character-record-meta">
      Nível {gain.level} · {gain.count}d{gain.faces}
      {!!gain.adjustment && ` (${gain.adjustment > 0 ? '+' : ''}${gain.adjustment} por dado)`} · +{gain.amount} ao máximo
      {gain.total !== gain.amount && <small> (total por níveis +{gain.total})</small>}
    </p>}
    {resource.can_edit && <div className="character-record-resource-controls">
      {(resource.spend_amount !== undefined || resource.recovery) && <div className="character-record-resource-actions">
        {resource.spend_amount !== undefined && <button type="button" className="character-record-action-chip"
          aria-label={`Consumir ${resource.spend_amount} de ${resource.label}`}
          disabled={busy || resource.current - resource.spend_amount < resource.minimum}
          onClick={() => onAction('spend')}>−{resource.spend_amount}</button>}
        {resource.recovery && <button type="button" className="character-record-action-chip"
          aria-label={`Recuperar ${resource.label}`}
          disabled={busy || resource.current >= resource.maximum} onClick={() => onAction('recover')}>
          {resource.recovery.mode === 'full' ? 'Máx.' : `+${resource.recovery.amount}`}
        </button>}
      </div>}
      <form className="character-record-resource-form" onSubmit={submit}>
        <label><span className="character-record-sr-only">Valor de {resource.label}</span><input type="number"
          min={resource.minimum} max={resource.maximum}
          value={draft} onChange={(event) => setDraft(event.target.value)} disabled={busy} required /></label>
        <button type="submit" className="character-record-action-chip is-primary"
          aria-label={`Salvar ${resource.label}`}
          disabled={busy || !valid || value === resource.current}>Salvar</button>
      </form>
    </div>}
  </article>;
}
