'use client';

import { useState, type FormEvent } from 'react';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { Modal } from '../shell/modal';

export function LobbyRoomEditor({ busy, error, onSave, onClose }: {
  busy: boolean; error: string | null; onSave: (input: { name: string; description: string; max_players: number }) => Promise<boolean>; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [capacity, setCapacity] = useState(5);
  const drafts = useManagementDrafts();
  const save = () => onSave({ name: name.trim(), description: description.trim(), max_players: capacity });
  useManagementDraft('locality-editor', { dirty: Boolean(name || description || capacity !== 5), saving: busy, save, discard: onClose });
  function close() { if (drafts) drafts.requestNavigation(onClose, ['locality-editor']); else onClose(); }
  function submit(event: FormEvent) { event.preventDefault(); if (name.trim() && !busy) void save(); }
  return <Modal open busy={busy} title="Criar mesa" onClose={close} className="unified-tool-modal">
    <form className="unified-editor" onSubmit={submit}>
      <label>Nome<input data-modal-autofocus required maxLength={80} value={name} onChange={event => setName(event.target.value)} disabled={busy} /></label><label>Descrição<textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} disabled={busy} /></label>
      <label>Máximo de jogadores<input type="number" min={1} max={30} required value={capacity} onChange={event => setCapacity(Number(event.target.value))} disabled={busy} /></label>
      {error && <p className="unified-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy || !name.trim()}>{busy ? 'Salvando…' : 'Criar'}</button>
    </form>
  </Modal>;
}
