'use client';

import { useCallback, useState } from 'react';
import type { SystemTemplateOrigin, SystemTemplateUpdateImpact, TemplateUpdateBlocker } from '@rpg/contracts/http/system-templates';
import { readSystemTemplateOrigin, updateSystemFromTemplate } from '../../api/system-templates';
import { ManagementState } from './management-state';
import { TemplateVersionChanges } from './template-version-changes';
import { useAdministrativeResource } from './use-administrative-resource';

const blockers = {
  package_changed: 'Catálogo, configurações ou dependências mudaram. Crie outra cópia.',
  schema_changed: 'Definições incompatíveis.',
  local_sheet_changed: 'Ficha ou rascunho com edições locais.',
  missing_local_references: 'Faltam referências a itens ou categorias locais.',
  local_catalog_incompatible: 'Ficha incompatível com o catálogo local.',
  incompatible_characters: 'Ficha incompatível com personagens existentes.',
  local_progression_changed: 'Progressão com edições locais.',
} satisfies Record<TemplateUpdateBlocker, string>;

function UpdateForm({ origin, systemId, busy, mutate, onApplied }: {
  origin: SystemTemplateOrigin;
  systemId: string;
  busy: boolean;
  mutate: ReturnType<typeof useAdministrativeResource>['mutate'];
  onApplied: (version: number) => void;
}) {
  const [version, setVersion] = useState(origin.latest_version);
  const [impact, setImpact] = useState<SystemTemplateUpdateImpact>();
  const validVersion = Number.isInteger(version) && version>origin.current_version && version<=origin.latest_version;

  async function update(action: 'preview' | 'apply') {
    setImpact(undefined);
    await mutate(async () => {
      const result = await updateSystemFromTemplate(systemId, { action, version, expected_version: origin.current_version });
      if (action==='apply') onApplied(version);
      else setImpact(result.impact);
    });
  }

  return <div className="admin-form">
    <p>{origin.title} · Versão aplicada {origin.current_version}</p>
    {origin.latest_version>origin.current_version ? <>
      <label>Versão de destino<input type="number" min={origin.current_version+1} max={origin.latest_version}
        disabled={busy} value={version} onChange={event => { setImpact(undefined); setVersion(event.target.valueAsNumber || 0); }} /></label>
      <button type="button" className="button secondary" disabled={busy || !validVersion}
        onClick={() => void update('preview')}>Analisar impacto</button>
      {impact && <>
        <TemplateVersionChanges comparison={impact} />
        <p>Personagens · {impact.existing_characters}</p>
        {impact.compatible ? <>
          <p>Personagens existentes mantêm as versões atuais de ficha e progressão.</p>
          <button type="button" className="button primary" disabled={busy} onClick={() => void update('apply')}>Aplicar versão compatível</button>
        </> : <ul>{impact.reasons.map(reason => <li key={reason}>{blockers[reason]}</li>)}</ul>}
      </>}
    </> : <p>Cópia atualizada.</p>}
  </div>;
}

export function SystemTemplateUpdate({ systemId, disabled, onBusy, onApplied }: {
  systemId: string;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onApplied: () => void;
}) {
  const [applied, setApplied] = useState<number>();
  const load = useCallback(() => readSystemTemplateOrigin(systemId), [systemId]);
  const { data, loading, busy, error, mutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  return <section aria-label="Atualizações do template">
    <ManagementState loading={loading} error={error} onRetry={refresh}
      empty={data && !data.origin ? 'Nenhum template de origem acessível para este sistema.' : undefined} />
    {applied && <p role="status">Versão {applied} aplicada.</p>}
    {mutationError && <p role="alert">{mutationError}</p>}
    {data?.origin && !error && <UpdateForm key={data.origin.current_version + ':' + data.origin.latest_version}
      systemId={systemId} origin={data.origin} busy={disabled || busy || loading}
      mutate={operation => {
        onBusy(true);
        return mutate(operation).finally(() => onBusy(false));
      }}
      onApplied={version => { setApplied(version); onApplied(); }} />}
  </section>;
}
