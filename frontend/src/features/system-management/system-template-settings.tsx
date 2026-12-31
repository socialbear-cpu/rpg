'use client';

import { useCallback, useState, type FormEvent } from 'react';
import type { ManagedSystemTemplate, SystemTemplateVisibility } from '@rpg/contracts/http/system-templates';
import { downloadSystemTemplate, readManagedSystemTemplate, saveSystemTemplate } from '../../api/system-templates';
import { Modal } from '../shell/modal';
import { ManagementState } from './management-state';
import { useAdministrativeResource } from './use-administrative-resource';
import { useTabRecovery } from './tab-recovery';
import { SystemTemplateUpdate } from './system-template-update';

function TemplateForm({ systemId, data, busy, mutate }: {
  systemId: string;
  data: ManagedSystemTemplate;
  busy: boolean;
  mutate: ReturnType<typeof useAdministrativeResource<ManagedSystemTemplate>>['mutate'];
}) {
  const { template, bundle } = data;
  const revision = template?.revision ?? 0;
  const initialTitle = template?.title ?? bundle?.metadata.title ?? '';
  const initialDescription = template?.description ?? '';
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [visibility, setVisibility] = useState<SystemTemplateVisibility>(template?.visibility ?? 'private');
  const edited = title !== initialTitle || description !== initialDescription;
  const recovery = useTabRecovery('template:' + systemId, JSON.stringify([revision, initialTitle, initialDescription]),
    edited || visibility !== (template?.visibility ?? 'private') ? JSON.stringify({ title, description, visibility }) : null,
    value => {
      const copy = value as Partial<typeof template>;
      if (typeof copy?.title !== 'string' || typeof copy.description !== 'string'
        || (copy.visibility !== 'public' && copy.visibility !== 'private')) return false;
      setTitle(copy.title);
      setDescription(copy.description);
      setVisibility(copy.visibility);
      return true;
    });

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await mutate(() => saveSystemTemplate(systemId, {
      action: 'publish', expected_revision: revision, visibility, title, description,
    }))) recovery.clear();
  }

  return <form className="admin-form" onSubmit={publish}>
    {template && <p>Versão publicada {template.version} · {template.visibility === 'public' ? 'Pública' : 'Privada'}</p>}
    {recovery.prompt}
    <fieldset disabled={busy || recovery.pending}>
      <legend>Publicação na biblioteca</legend>
      <label>Título do template<input name="title" required maxLength={80} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Descrição do template<textarea name="description" maxLength={500} value={description} onChange={event => setDescription(event.target.value)} /></label>
      <label>Visibilidade do template<select value={visibility} onChange={event => setVisibility(event.target.value === 'public' ? 'public' : 'private')}>
        <option value="private">Privado</option>
        <option value="public">Público</option>
      </select></label>
      {visibility === 'public' && <p>Qualquer conta ativa poderá baixar e copiar as versões publicadas.</p>}
      {bundle ? <div className="admin-actions">
        <button className="button secondary" type="button" onClick={() => downloadSystemTemplate(bundle)}>Baixar exportação JSON</button>
        <button className="button primary" type="submit" disabled={!title.trim()}>Publicar versão</button>
      </div> : <p role="alert">Revise as referências entre ficha e catálogo para exportar ou publicar.</p>}
      {template && visibility !== template.visibility && <button className="button secondary" type="button" onClick={async () => {
        if (await mutate(() => saveSystemTemplate(systemId, { action: 'visibility', expected_revision: revision, visibility })) && !edited) recovery.clear();
      }}>Salvar visibilidade</button>}
    </fieldset>
  </form>;
}

function TemplateEditor({ systemId, onClose }: { systemId: string; onClose: () => void }) {
  const [updating, setUpdating] = useState(false);
  const [showOrigin, setShowOrigin] = useState(false);
  const load = useCallback(() => readManagedSystemTemplate(systemId), [systemId]);
  const { data, busy, loading, error, mutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  return <Modal open title="Templates e exportação" busy={busy || updating} onClose={onClose}>
    <ManagementState loading={loading} error={error} onRetry={refresh} />
    {mutationError && <p role="alert">{mutationError}</p>}
    {/* A visibility change advances the revision without publishing the edited text. */}
    {data && !error && <TemplateForm key={data.template?.version ?? 0} systemId={systemId} data={data} busy={busy || loading || updating} mutate={mutate} />}
    <button className="button secondary" type="button" disabled={busy || updating} aria-expanded={showOrigin}
      onClick={() => setShowOrigin(value => !value)}>Atualizações do template de origem</button>
    {showOrigin && <SystemTemplateUpdate systemId={systemId} disabled={busy || loading} onBusy={setUpdating} onApplied={refresh} />}
  </Modal>;
}

export function SystemTemplateSettings({ systemId }: { systemId: string }) {
  const [open, setOpen] = useState(false);
  return <section className="system-management-lifecycle" aria-label="Templates e exportação">
    <div><h3>Templates e exportação</h3></div>
    <button className="button secondary" type="button" onClick={() => setOpen(true)}>Gerenciar template</button>
    {open && <TemplateEditor systemId={systemId} onClose={() => setOpen(false)} />}
  </section>;
}
