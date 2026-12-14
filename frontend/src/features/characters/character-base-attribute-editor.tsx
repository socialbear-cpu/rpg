'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { setCharacterBaseAttribute } from '../../api/sheets';

export function CharacterBaseAttributeEditor({ systemId, characterId, fieldKey, label, value, revision, refreshing, onRefresh }: {
  systemId: string;
  characterId: string;
  fieldKey: string;
  label: string;
  value: unknown;
  revision: number;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftRevision, setDraftRevision] = useState(revision);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const nextValue = Number(draft);
  const valid = draft.trim() !== '' && Number.isFinite(nextValue) && Math.abs(nextValue) <= Number.MAX_SAFE_INTEGER
    && nextValue !== value;
  const busy = saving || refreshing;
  const stale = draftRevision !== revision;

  function loadCurrentValue() {
    setDraft(typeof value === 'number' ? String(value) : '');
    setDraftRevision(revision);
    setError('');
    setEditing(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!valid || busy || stale) return;
    setSaving(true);
    setError('');
    try {
      await setCharacterBaseAttribute(systemId, characterId, fieldKey, { value: nextValue, expected_revision: draftRevision });
      if (!mounted.current) return;
      setEditing(false);
      onRefresh();
    } catch (cause) {
      if (!mounted.current) return;
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível salvar o atributo.');
      if (cause instanceof ApiError && cause.status === 409) onRefresh();
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  if (!editing) return <button type="button" disabled={busy} onClick={loadCurrentValue}>Editar {label}</button>;

  return <form onSubmit={(event) => { void save(event); }}>
    <label>Valor base de {label}<input type="number" step="any" required value={draft}
      disabled={busy} onChange={(event) => setDraft(event.target.value)} /></label>
    {error && <p role="alert">{error}</p>}
    {stale && <button type="button" disabled={busy} onClick={loadCurrentValue}>Usar valor atualizado</button>}
    <button type="submit" disabled={busy || stale || !valid}>Salvar {label}</button>
    <button type="button" disabled={busy} onClick={() => setEditing(false)}>Cancelar</button>
  </form>;
}
