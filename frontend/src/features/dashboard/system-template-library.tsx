'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { SystemTemplateComparison, SystemTemplateSummary } from '@rpg/contracts/http/system-templates';
import { cloneSystemTemplate, compareSystemTemplateVersions, downloadSystemTemplate, listSystemTemplates, readSystemTemplateVersion } from '../../api/system-templates';
import { Modal } from '../shell/modal';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { TemplateVersionChanges } from '../system-management/template-version-changes';
import { SystemTemplateImport } from './system-template-import';

type Actions = {
  busy: boolean;
  run: (operation: () => Promise<void>) => void;
  onCloned: (id: string) => void;
};

function TemplateActions({ template, busy, run, onCloned }: Actions & { template: SystemTemplateSummary }) {
  const [version, selectVersion] = useState(template.version);
  const [against, setAgainst] = useState(Math.max(1, template.version - 1));
  const [name, setName] = useState(template.title);
  const [comparison, setComparison] = useState<SystemTemplateComparison>();
  const retry = useRef<{ key: string; request_id: string }>(null);
  const isVersion = (value: number) => Number.isInteger(value) && value >= 1 && value <= template.version;
  const canClone = isVersion(version) && !!name.trim();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canClone) return;
    run(async () => {
      const key = JSON.stringify([version, name.trim()]);
      if (retry.current?.key !== key) retry.current = { key, request_id: crypto.randomUUID() };
      const result = await cloneSystemTemplate(template.id, version, { name: name.trim(), request_id: retry.current.request_id });
      onCloned(result.system_id);
    });
  }

  return <fieldset className="admin-form" disabled={busy}>
    <legend>{template.visibility === 'public' ? 'Template público' : 'Template privado'}</legend>
    {template.description && <p>{template.description}</p>}
    <label>Versão<input type="number" required min={1} max={template.version} value={version || ''}
      onChange={event => { selectVersion(event.target.valueAsNumber); setComparison(undefined); }} /></label>
    <button type="button" className="button secondary" disabled={!isVersion(version)}
      onClick={() => run(async () => {
        const { bundle } = await readSystemTemplateVersion(template.id, version);
        downloadSystemTemplate(bundle, version);
      })}>Baixar versão JSON</button>
    {template.version > 1 && <>
      <label>Comparar com a versão<input type="number" min={1} max={template.version} value={against || ''}
        onChange={event => { setAgainst(event.target.valueAsNumber); setComparison(undefined); }} /></label>
      <button type="button" className="button secondary" disabled={!isVersion(version) || !isVersion(against) || against === version}
        onClick={() => run(async () => {
          setComparison(undefined);
          const result = await compareSystemTemplateVersions(template.id, against, version);
          setComparison(result.comparison);
        })}>Comparar versões</button>
      {comparison && <TemplateVersionChanges comparison={comparison} />}
    </>}
    <form className="admin-form" onSubmit={submit}>
      <label>Nome do novo sistema<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
      <button type="submit" className="button primary" disabled={!canClone}>Criar cópia privada</button>
    </form>
  </fieldset>;
}

export function SystemTemplateLibrary({ onClose, onCloned }: { onClose: () => void; onCloned: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const [selection, select] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const load = useCallback(() => listSystemTemplates(page), [page]);
  const { data, loading, error, refresh } = useAdministrativeResource(load, String(page));
  const template = data?.templates.find(entry => entry.id === selection) ?? data?.templates[0];

  async function run(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    try {
      await operation();
    } catch (reason) {
      setFailure(reason instanceof SyntaxError ? 'O arquivo não contém JSON válido.'
        : reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.');
    } finally { setBusy(false); }
  }

  function go(next: number) {
    select('');
    setFailure('');
    setPage(next);
  }

  return <Modal open title="Biblioteca de templates" busy={busy} onClose={onClose}>
    <div className="admin-form" onChange={() => setFailure('')}>
      <button type="button" className="button secondary" disabled={busy} aria-expanded={showImport}
        onClick={() => { setFailure(''); setShowImport(!showImport); }}>Importar arquivo JSON</button>
      {showImport && <SystemTemplateImport busy={busy} run={run} onImported={onCloned} />}
      <ManagementState error={failure} focusError />
      <ManagementState loading={loading} error={error} onRetry={refresh} empty={data && !data.templates.length ? 'Nenhum template disponível.' : undefined} />
      {data && !error && <>
        {template && <>
          <label>Template<select value={template.id} disabled={busy || loading} onChange={event => select(event.target.value)}>
            {data.templates.map(entry => <option value={entry.id} key={entry.id}>{entry.title}</option>)}
          </select></label>
          <TemplateActions key={template.id + ':' + template.version} template={template} busy={busy || loading} run={run} onCloned={onCloned} />
        </>}
        {(page > 1 || data.has_more) && <div className="admin-actions">
          <button className="button secondary" type="button" disabled={page === 1 || busy || loading} onClick={() => go(page - 1)}>Página anterior</button>
          <button className="button secondary" type="button" disabled={!data.has_more || busy || loading} onClick={() => go(page + 1)}>Próxima página</button>
        </div>}
      </>}
    </div>
  </Modal>;
}
