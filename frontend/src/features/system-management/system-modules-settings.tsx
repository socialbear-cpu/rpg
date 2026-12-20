'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { SystemModuleFlags, SystemModuleKey, SystemModulePreview, SystemModules } from '@rpg/contracts/http/system-modules';
import { ApiError } from '../../api/client';
import { getSystemModules, previewSystemModules, saveSystemModules } from '../../api/system-modules';
import { useAdministrativeResource } from './use-administrative-resource';
import { useManagementDraft } from './management-drafts-provider';
import { ManagementState } from './management-state';

const labels: Record<SystemModuleKey, string> = {
  inventory: 'Inventário', economy: 'Economia', store: 'Loja', trading: 'Trocas',
  experience: 'Experiência e progressão', daily_rewards: 'Recompensas diárias', events: 'Eventos', community: 'Comunidade',
  resources: 'Recursos', abilities: 'Habilidades', effects: 'Efeitos', combat: 'Combate', npcs: 'NPCs e criaturas', missions: 'Missões',
};

export function SystemModulesSettings({ systemId, onSaved }: { systemId: string; onSaved?: (settings: SystemModules) => void }) {
  const load = useCallback(() => getSystemModules(systemId), [systemId]);
  const resource = useAdministrativeResource(load, systemId);
  return <section className="admin-form" aria-label="Módulos do sistema">
    <h3>Módulos</h3>
    <p>A desativação preserva os dados. A prévia mostra quais dependências e operações precisam ser resolvidas.</p>
    <ManagementState loading={resource.loading} error={resource.error} onRetry={resource.refresh} />
    {resource.data && <ModulesEditor key={systemId + ':' + resource.data.revision} systemId={systemId}
      initial={resource.data} onSaved={settings => { onSaved?.(settings); resource.refresh(); }} />}
  </section>;
}

function ModulesEditor({ systemId, initial, onSaved }: { systemId: string; initial: SystemModules; onSaved: (settings: SystemModules) => void }) {
  const [flags, setFlags] = useState<SystemModuleFlags>(initial.modules);
  const [preview, setPreview] = useState<{ fingerprint: string; value: SystemModulePreview } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const dirty = JSON.stringify(flags) !== JSON.stringify(initial.modules);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    const input = { modules: flags, expected_revision: initial.revision };
    const fingerprint = JSON.stringify(input);
    try {
      if (preview?.fingerprint !== fingerprint || preview.value.blocked) {
        setPreview({ fingerprint, value: await previewSystemModules(systemId, input) });
        return false;
      }
      onSaved(await saveSystemModules(systemId, input));
      return true;
    } catch (reason) {
      const conflict = reason instanceof ApiError && reason.status === 409
        ? reason.details as { preview?: SystemModulePreview } | undefined : undefined;
      if (conflict?.preview) setPreview({ fingerprint, value: conflict.preview });
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar os módulos.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  useManagementDraft('system-modules', {
    dirty, saving: busy, save: () => save(),
    discard: () => { setFlags(initial.modules); setPreview(null); setError(''); },
  });
  const counts = preview?.value.counts;
  return <form className="admin-form" onSubmit={event => void save(event)}>
    <fieldset disabled={busy}>
      <label><input type="checkbox" aria-label="Localidades" checked disabled />Localidades — essencial para jogar em texto e voz</label>
      {(Object.entries(labels) as Array<[SystemModuleKey, string]>).map(([key, label]) =>
        <label key={key}><input type="checkbox" aria-label={label} checked={flags[key] !== false} onChange={event => {
          setFlags({ ...flags, [key]: event.target.checked });
          setPreview(null);
          setError('');
        }} />{label}</label>)}
    </fieldset>
    {preview && counts && <section aria-label="Prévia dos módulos">
      <p>{counts.pending_trades} trocas pendentes · {counts.active_events} eventos em andamento
        {counts.active_encounters !== undefined && <> · {counts.active_encounters} encontros abertos</>}
        {counts.active_missions !== undefined && <> · {counts.active_missions} missões abertas</>}
        {!!counts.open_polls && <> · {counts.open_polls} votações abertas</>}
        {!!counts.pending_milestones && <> · {counts.pending_milestones} revisões de marcos</>}</p>
      {preview.value.reasons.length ? <ul>{preview.value.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
        : <p>Combinação válida. Confirme para aplicar.</p>}
    </section>}
    <ManagementState error={error} />
    <button className="button primary" type="submit" disabled={busy}>
      {busy ? 'Verificando…' : preview && !preview.value.blocked ? 'Confirmar módulos' : 'Gerar prévia dos módulos'}
    </button>
  </form>;
}
