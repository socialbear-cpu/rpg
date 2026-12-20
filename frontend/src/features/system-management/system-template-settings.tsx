'use client';

import { useCallback, useState, type FormEvent } from 'react';
import type { ManagedSystemTemplate, SystemTemplateVisibility } from '@rpg/contracts/http/system-templates';
import { downloadSystemTemplate, readManagedSystemTemplate, saveSystemTemplate } from '../../api/system-templates';
import { Modal } from '../shell/modal';
import { ManagementState } from './management-state';
import { useAdministrativeResource } from './use-administrative-resource';
import { SystemTemplateUpdate } from './system-template-update';

function TemplateForm({ systemId, data, busy, mutate }: {
  systemId: string;
  data: ManagedSystemTemplate;
  busy: boolean;
  mutate: ReturnType<typeof useAdministrativeResource<ManagedSystemTemplate>>['mutate'];
}) {
  const { template, bundle } = data;
  const [visibility, setVisibility] = useState<SystemTemplateVisibility>(template?.visibility ?? 'private');
  const revision = template?.revision ?? 0;

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void mutate(() => saveSystemTemplate(systemId, {
      action: 'publish', expected_revision: revision, visibility,
      title: String(fields.get('title') ?? ''), description: String(fields.get('description') ?? ''),
    }));
  }

  return <form className="admin-form" onSubmit={publish}>
    {template && <p>Versão publicada {template.version} · {template.visibility === 'public' ? 'Pública' : 'Privada'}</p>}
    <fieldset disabled={busy}>
      <legend>Publicação na biblioteca</legend>
      <label>Título do template<input name="title" required maxLength={80} defaultValue={template?.title ?? bundle?.metadata.title} /></label>
      <label>Descrição do template<textarea name="description" maxLength={500} defaultValue={template?.description ?? ''} /></label>
      <label>Visibilidade do template<select value={visibility} onChange={event => setVisibility(event.target.value === 'public' ? 'public' : 'private')}>
        <option value="private">Privado</option>
        <option value="public">Público</option>
      </select></label>
      {visibility === 'public' && <p>Qualquer conta ativa poderá baixar e clonar as versões publicadas deste template.</p>}
      {bundle ? <div className="admin-actions">
        <button className="button secondary" type="button" onClick={() => downloadSystemTemplate(bundle)}>Baixar exportação JSON</button>
        <button className="button primary" type="submit">Publicar versão</button>
      </div> : <p role="alert">Revise as referências entre ficha e catálogo antes de exportar ou publicar uma versão.</p>}
      {template && visibility !== template.visibility && <button className="button secondary" type="button" onClick={() => void mutate(() =>
        saveSystemTemplate(systemId, { action: 'visibility', expected_revision: revision, visibility }))}>Salvar visibilidade</button>}
    </fieldset>
  </form>;
}

function TemplateEditor({ systemId, onClose }: { systemId: string; onClose: () => void }) {
  const [showOrigin, setShowOrigin] = useState(false);
  const load = useCallback(() => readManagedSystemTemplate(systemId), [systemId]);
  const { data, busy, loading, error, mutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  return <Modal open title="Templates e exportação" busy={busy} onClose={onClose}>
    <ManagementState loading={loading} error={error} onRetry={refresh} />
    {mutationError && <p role="alert">{mutationError}</p>}
    {data && !error && <TemplateForm key={data.template?.revision ?? 0} systemId={systemId} data={data} busy={busy || loading} mutate={mutate} />}
    <button className="button secondary" type="button" aria-expanded={showOrigin}
      onClick={() => setShowOrigin(value => !value)}>Atualizações do template de origem</button>
    {showOrigin && <SystemTemplateUpdate systemId={systemId} />}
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
