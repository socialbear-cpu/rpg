'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { SystemModuleFlags, SystemModuleKey, SystemModulePreview, SystemModules } from '@rpg/contracts/http/system-modules';
import { ApiError } from '../../api/client';
import { getSystemModules, previewSystemModules, saveSystemModules } from '../../api/system-modules';
import { useAdministrativeResource } from './use-administrative-resource';
import { useManagementDraft } from './management-drafts-provider';
import { ManagementState } from './management-state';

const groups = {
  Personagem: { experience: 'Experiência e progressão', resources: 'Recursos', abilities: 'Habilidades', effects: 'Efeitos' },
  'Inventário e comércio': { inventory: 'Inventário', economy: 'Economia', store: 'Loja', trading: 'Trocas' },
  Aventuras: { combat: 'Combate', npcs: 'NPCs e criaturas', missions: 'Missões', events: 'Eventos' },
  'Comunidade e recompensas': { community: 'Comunidade', daily_rewards: 'Recompensas diárias' },
};
const labels: Record<SystemModuleKey, string> = {
  ...groups.Personagem, ...groups['Inventário e comércio'], ...groups.Aventuras, ...groups['Comunidade e recompensas'],
};

const operations = {
  pending_trades: 'trocas pendentes', active_events: 'eventos em andamento',
  active_encounters: 'encontros abertos', active_npcs: 'NPCs ativos', active_missions: 'missões abertas',
  open_polls: 'votações abertas', pending_milestones: 'revisões de marcos',
};

export function SystemModulesSettings({ systemId, onSaved }: { systemId: string; onSaved?: (settings: SystemModules) => void }) {
  const load = useCallback(() => getSystemModules(systemId), [systemId]);
  const resource = useAdministrativeResource(load, systemId);
  return <section className="admin-form" aria-label="Módulos do sistema">
    <h3>Módulos</h3>
    <p>Desativar preserva os dados. Confira as dependências na prévia.</p>
    <ManagementState loading={resource.loading} error={resource.error} onRetry={resource.refresh} />
    {resource.data && <ModulesEditor key={systemId + ':' + resource.data.revision} systemId={systemId}
      initial={resource.data} onSaved={settings => { onSaved?.(settings); resource.refresh(); }} />}
  </section>;
}

function ModulesEditor({ systemId, initial, onSaved }: { systemId: string; initial: SystemModules; onSaved: (settings: SystemModules) => void }) {
  const [flags, setFlags] = useState<SystemModuleFlags>(initial.modules);
  const [preview, setPreview] = useState<SystemModulePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const changes = (Object.keys(labels) as SystemModuleKey[]).filter(key => (flags[key] ?? true) !== (initial.modules[key] ?? true));

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    const input = { modules: flags, expected_revision: initial.revision };
    try {
      if (!preview || preview.blocked) {
        setPreview(await previewSystemModules(systemId, input));
        return false;
      }
      onSaved(await saveSystemModules(systemId, input));
      return true;
    } catch (reason) {
      const conflict = reason instanceof ApiError && reason.status === 409
        ? reason.details as { preview?: SystemModulePreview } | undefined : undefined;
      setPreview(conflict?.preview?.blocked ? conflict.preview : null);
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar os módulos.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  useManagementDraft('system-modules', {
    dirty: changes.length > 0, saving: busy, save,
    discard: () => { setFlags(initial.modules); setPreview(null); setError(''); },
  });
  const warnings = [
    flags.store && (!flags.inventory || !flags.economy) && 'A Loja exige Inventário e Economia.',
    flags.trading && !flags.inventory && 'Trocas exigem Inventário.',
  ];
  return <form className="admin-form" onSubmit={save}>
    <label><input type="checkbox" aria-label="Chat" checked disabled />Chat — essencial para o sistema</label>
    {Object.entries(groups).map(([title, group]) => <fieldset key={title} disabled={busy}>
      <legend>{title}</legend>
      {(Object.keys(group) as SystemModuleKey[]).map(key => <label key={key}>
        <input type="checkbox" aria-label={labels[key]} checked={flags[key] !== false} onChange={event => {
          setFlags({ ...flags, [key]: event.target.checked });
          setPreview(null);
          setError('');
        }} />{labels[key]}
      </label>)}
      {'store' in group && !preview && <div role="status">{warnings.filter(Boolean).join(' ')}</div>}
    </fieldset>)}
    <div role="status">{changes.map(key => (flags[key] ? 'Ativar ' : 'Desativar ') + labels[key]).join(' · ')}</div>
    {preview && <section aria-label="Prévia dos módulos">
      <p>{(Object.keys(operations) as Array<keyof typeof operations>).filter(key => preview.counts[key])
        .map(key => preview.counts[key] + ' ' + operations[key]).join(' · ')}</p>
      {preview.blocked ? <div role="alert">
        <strong>Resolva as pendências e gere outra prévia.</strong>
        <ul>{preview.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
      </div> : <p role="status">Combinação válida. Confirme para aplicar.</p>}
    </section>}
    <ManagementState error={error} />
    <button className="button primary" type="submit" disabled={busy}>
      {busy ? 'Verificando…' : preview && !preview.blocked ? 'Confirmar módulos' : 'Gerar prévia dos módulos'}
    </button>
  </form>;
}
