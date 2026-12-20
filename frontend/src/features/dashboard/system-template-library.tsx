'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { SystemTemplateComparison, SystemTemplateSummary } from '@rpg/contracts/http/system-templates';
import { cloneSystemTemplate, compareSystemTemplateVersions, downloadSystemTemplate, listSystemTemplates, readSystemTemplateVersion } from '../../api/system-templates';
import { Modal } from '../shell/modal';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { TemplateVersionChanges } from '../system-management/template-version-changes';
import { SystemTemplateImport } from './system-template-import';

function TemplateActions({ template, busy, download, clone, compare }: {
  template: SystemTemplateSummary;
  busy: boolean;
  download: (version: number) => void;
  clone: (version: number, name: string) => void;
  compare: (from: number, to: number) => void;
}) {
  const [version, selectVersion] = useState(template.version);
  const [against, setAgainst] = useState(Math.max(1, template.version-1));
  const [name, setName] = useState(template.title);
  const isVersion = (value: number) => Number.isInteger(value) && value>=1 && value<=template.version;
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
      <button type="button" className="button secondary" disabled={!isVersion(version)}
        onClick={() => download(version)}>Baixar versão JSON</button>
      {template.version>1 && <>
        <label>Comparar com a versão<input type="number" min={1} max={template.version} value={against}
          onChange={event => setAgainst(event.target.valueAsNumber || 0)} /></label>
        <button type="button" className="button secondary" disabled={!isVersion(version) || !isVersion(against) || against===version}
          onClick={() => compare(against, version)}>Comparar versões</button>
      </>}
      <label>Nome do novo sistema<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
      <button type="submit" className="button primary" disabled={!name.trim() || !isVersion(version)}>Criar cópia privada</button>
    </fieldset>
  </form>;
}

export function SystemTemplateLibrary({ onClose, onCloned }: { onClose: () => void; onCloned: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const [selection, select] = useState('');
  const [comparison, setComparison] = useState<{ id: string; result: SystemTemplateComparison }>();
  const [showImport, setShowImport] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const retry = useRef<{ key: string; request_id: string }>(null);
  const load = useCallback(() => listSystemTemplates(page), [page]);
  const { data, busy, loading, error, mutationError, refresh, mutate } = useAdministrativeResource(load, String(page));
  const template = data?.templates.find(entry => entry.id === selection) ?? data?.templates[0];
  return <Modal open title="Biblioteca de templates" busy={busy || importBusy} onClose={onClose}>
    <button type="button" className="button secondary" disabled={busy || importBusy} aria-expanded={showImport}
      onClick={() => setShowImport(value => !value)}>Importar arquivo JSON</button>
    {showImport && <SystemTemplateImport busy={busy || importBusy} onBusy={setImportBusy} onImported={onCloned} />}
    <ManagementState loading={loading} error={error} onRetry={refresh} empty={data && !data.templates.length ? 'Nenhum template disponível.' : undefined} />
    {mutationError && <p role="alert">{mutationError}</p>}
    {data && !error && <>
      {template && <>
        <label>Template<select value={template.id} disabled={busy || importBusy || loading} onChange={event => {
          setComparison(undefined); select(event.target.value);
        }}>
          {data.templates.map(entry => <option value={entry.id} key={entry.id}>{entry.title}</option>)}
        </select></label>
        <TemplateActions key={template.id + ':' + template.version} template={template} busy={busy || importBusy || loading}
          download={version => void mutate(async () => {
            const { bundle } = await readSystemTemplateVersion(template.id, version);
            downloadSystemTemplate(bundle, version);
          })}
          compare={(from, to) => void mutate(async () => {
            setComparison(undefined);
            const { comparison: result } = await compareSystemTemplateVersions(template.id, from, to);
            setComparison({ id: template.id, result });
          })}
          clone={(version, name) => void mutate(async () => {
            const key = JSON.stringify([template.id, version, name]);
            if (retry.current?.key !== key) retry.current = { key, request_id: crypto.randomUUID() };
            const result = await cloneSystemTemplate(template.id, version, { name, request_id: retry.current.request_id });
            onCloned(result.system_id);
          })} />
        {comparison?.id === template.id && <TemplateVersionChanges comparison={comparison.result} />}
      </>}
      {(page > 1 || data.has_more) && <div className="admin-actions">
        <button className="button secondary" type="button" disabled={page === 1 || busy || importBusy || loading}
          onClick={() => { select(''); setComparison(undefined); setPage(page - 1); }}>Página anterior</button>
        <button className="button secondary" type="button" disabled={!data.has_more || busy || importBusy || loading}
          onClick={() => { select(''); setComparison(undefined); setPage(page + 1); }}>Próxima página</button>
      </div>}
    </>}
  </Modal>;
}
