'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { SystemTemplateSummary } from '@rpg/contracts/http/system-templates';
import { cloneSystemTemplate, downloadSystemTemplate, listSystemTemplates, readSystemTemplateVersion } from '../../api/system-templates';
import { Modal } from '../shell/modal';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';

function TemplateActions({ template, busy, download, clone }: {
  template: SystemTemplateSummary;
  busy: boolean;
  download: (version: number) => void;
  clone: (version: number, name: string) => void;
}) {
  const [version, selectVersion] = useState(template.version);
  const [name, setName] = useState(template.title);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clone(version, name.trim());
  }
  return <form className="admin-form" onSubmit={submit}>
    {template.description && <p>{template.description}</p>}
    <fieldset disabled={busy}>
      <legend>{template.visibility === 'public' ? 'Template público' : 'Template privado'}</legend>
      <label>Versão<input type="number" required min={1} max={template.version} value={version}
        onChange={event => selectVersion(event.target.valueAsNumber || 0)} /></label>
      <button type="button" className="button secondary" disabled={version<1 || version>template.version || !Number.isInteger(version)}
        onClick={() => download(version)}>Baixar versão JSON</button>
      <label>Nome do novo sistema<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
      <button type="submit" className="button primary" disabled={!name.trim()}>Criar cópia privada</button>
    </fieldset>
  </form>;
}

export function SystemTemplateLibrary({ onClose, onCloned }: { onClose: () => void; onCloned: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const [selection, select] = useState('');
  const retry = useRef<{ key: string; request_id: string }>(null);
  const load = useCallback(() => listSystemTemplates(page), [page]);
  const { data, busy, loading, error, mutationError, refresh, mutate } = useAdministrativeResource(load, String(page));
  const template = data?.templates.find(entry => entry.id === selection) ?? data?.templates[0];
  return <Modal open title="Biblioteca de templates" busy={busy} onClose={onClose}>
    <ManagementState loading={loading} error={error} onRetry={refresh} empty={data && !data.templates.length ? 'Nenhum template disponível.' : undefined} />
    {mutationError && <p role="alert">{mutationError}</p>}
    {data && !error && <>
      {template && <>
        <label>Template<select value={template.id} disabled={busy || loading} onChange={event => select(event.target.value)}>
          {data.templates.map(entry => <option value={entry.id} key={entry.id}>{entry.title}</option>)}
        </select></label>
        <TemplateActions key={template.id + ':' + template.version} template={template} busy={busy || loading}
          download={version => void mutate(async () => {
            const { bundle } = await readSystemTemplateVersion(template.id, version);
            downloadSystemTemplate(bundle, version);
          })}
          clone={(version, name) => void mutate(async () => {
            const key = JSON.stringify([template.id, version, name]);
            if (retry.current?.key !== key) retry.current = { key, request_id: crypto.randomUUID() };
            const result = await cloneSystemTemplate(template.id, version, { name, request_id: retry.current.request_id });
            onCloned(result.system_id);
          })} />
      </>}
      {(page > 1 || data.has_more) && <div className="admin-actions">
        <button className="button secondary" type="button" disabled={page === 1 || busy || loading}
          onClick={() => { select(''); setPage(page - 1); }}>Página anterior</button>
        <button className="button secondary" type="button" disabled={!data.has_more || busy || loading}
          onClick={() => { select(''); setPage(page + 1); }}>Próxima página</button>
      </div>}
    </>}
  </Modal>;
}
