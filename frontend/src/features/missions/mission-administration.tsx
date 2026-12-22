'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { Mission, MissionKind, MissionObjective, MissionOption, MissionPage, MissionRun } from '@rpg/contracts/http/missions';
import { readManagedMissions, saveMission, transitionMission } from '../../api/missions';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { missionKinds, MissionRunProgress } from './mission-progress';
import { MissionRewardsButton } from './mission-rewards';

type Mutate = ReturnType<typeof useAdministrativeResource<MissionPage>>['mutate'];
const text = (form: FormData, key: string) => String(form.get(key) ?? '');
const emptyObjective = (): MissionObjective => ({ title: '', source: 'action', key: '', required: 1, targeted: false });

function localDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

function Reference({ name, label, choices, selected, currentName }: {
  name: string; label: string; choices?: MissionOption[]; selected?: string | null; currentName?: string | null;
}) {
  return <label>{label}<select name={name} defaultValue={selected ?? ''}>
    <option value="">Sem vínculo</option>
    {selected && !choices?.some(item => item.id === selected) && <option value={selected}>{currentName ?? 'Referência indisponível'}</option>}
    {choices?.map(option => <option value={option.id} key={option.id}>{option.name}</option>)}
  </select></label>;
}

function ObjectiveFields({ objective, index, options, last, onChange, onMove, onRemove }: {
  objective: MissionObjective; index: number; options: MissionPage['options']; last: boolean;
  onChange: (patch: Partial<MissionObjective>) => void; onMove: (direction: number) => void; onRemove: () => void;
}) {
  const choices = objective.source === 'attendance' ? options.events?.map(event => ({ key: event.id, label: event.name }))
    : objective.source === 'action' ? options.actions : options.rule_events;
  const action = options.actions?.find(item => item.key === objective.key);
  return <fieldset>
    <legend>Etapa {index + 1}</legend>
    <label>Objetivo<input required maxLength={120} value={objective.title} onChange={event => onChange({ title: event.target.value })} /></label>
    <label>Fonte do progresso<select value={objective.source} onChange={event =>
      onChange({ source: event.target.value as MissionObjective['source'], key: '', targeted: false })}>
      <option value="action">Ação da ficha</option><option value="rule_event">Evento de regra</option><option value="attendance">Presença validada</option>
    </select></label>
    <label>Gatilho<select value={objective.key} required onChange={event => onChange({ key: event.target.value, targeted: false })}>
      <option value="">Selecione</option>
      {objective.key && !choices?.some(item => item.key === objective.key) && <option value={objective.key}>{objective.key}</option>}
      {choices?.map(item => <option value={item.key} key={item.key}>{item.label ?? item.key}</option>)}
    </select></label>
    <label>Ocorrências necessárias<input type="number" value={objective.required || ''} required min={1} max={999}
      onChange={event => onChange({ required: event.target.valueAsNumber })} /></label>
    {objective.source === 'action' && (action?.targeted || objective.targeted) && <label>
      <input type="checkbox" checked={objective.targeted} onChange={event => onChange({ targeted: event.target.checked })} /> Exigir alvo validado
    </label>}
    <div className="admin-actions">
      <button type="button" disabled={index === 0} onClick={() => onMove(-1)}>Subir etapa</button>
      <button type="button" disabled={last} onClick={() => onMove(1)}>Descer etapa</button>
      <button type="button" onClick={onRemove}>Remover etapa</button>
    </div>
  </fieldset>;
}

function MissionForm({ mission, data, systemId, disabled, busy, mutate, select }: {
  mission?: Mission | undefined; data: MissionPage; systemId: string; disabled: boolean; busy: boolean; mutate: Mutate;
  select: (id: string) => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const initial = mission?.objectives ?? [emptyObjective()];
  const [objectives, setObjectives] = useState(initial);
  const [dirty, setDirty] = useState(false);
  function update(stages: MissionObjective[]) { setObjectives(stages); setDirty(true); }
  function move(index: number, direction: number) {
    const next = [...objectives];
    const target = index + direction;
    [next[index], next[target]] = [next[target]!, next[index]!];
    update(next);
  }
  async function save() {
    if (!form.current?.reportValidity()) return false;
    const fields = new FormData(form.current);
    const deadline = text(fields, 'deadline');
    const level = text(fields, 'minimum_level');
    const saved = await mutate(async () => {
      const response = await saveMission(systemId, {
        id: mission?.id ?? null, expected_revision: mission?.revision ?? 0, title: text(fields, 'title'),
        description: text(fields, 'description'), kind: text(fields,'kind') as MissionKind,
        participation: text(fields,'participation') === 'collective' ? 'collective' : 'individual',
        visibility: text(fields,'visibility') === 'assigned' ? 'assigned' : 'members', active: fields.has('active'),
        deadline: deadline ? new Date(deadline).toISOString() : null,
        image_url: text(fields,'image_url').trim() || null,
        location_id: text(fields,'location_id') || null, npc_id: text(fields,'npc_id') || null,
        require_locality: fields.has('require_locality'), session_id: text(fields,'session_id') || null,
        minimum_level: level ? Number(level) : null, dependencies: fields.getAll('dependencies').map(String), objectives,
      });
      select(response.id);
    });
    if (saved) setDirty(false);
    return saved;
  }
  useManagementDraft('mission-definition', {
    dirty, saving: dirty && busy, save,
    discard: () => { form.current?.reset(); setObjectives(initial); setDirty(false); },
  });

  return <form className="admin-form" ref={form} onChange={() => setDirty(true)} onSubmit={event => { event.preventDefault(); void save(); }}>
    <fieldset disabled={disabled}>
      <legend>{mission ? 'Editar missão' : 'Criar missão'}</legend>
      <label>Nome da missão<input name="title" required maxLength={80} defaultValue={mission?.title} /></label>
      <label>Descrição da missão<textarea name="description" maxLength={2000} defaultValue={mission?.description} /></label>
      <label>Tipo de missão<select name="kind" defaultValue={mission?.kind ?? 'side'}>
        {Object.entries(missionKinds).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>
      <label>Participação<select name="participation" defaultValue={mission?.participation ?? 'individual'}>
        <option value="individual">Individual</option><option value="collective">Coletiva</option>
      </select></label>
      <label>Visibilidade<select name="visibility" defaultValue={mission?.visibility ?? 'members'}>
        <option value="members">Membros ativos</option><option value="assigned">Personagens atribuídos</option>
      </select></label>
      <label>Prazo<input name="deadline" type="datetime-local" step={1} defaultValue={localDate(mission?.deadline)} /></label>
      <label>Imagem (URL HTTPS)<input name="image_url" type="url" maxLength={2048} defaultValue={mission?.image_url ?? ''} /></label>
      <Reference name="location_id" label="Localidade" choices={data.options.locations} selected={mission?.location_id} currentName={mission?.location_name} />
      <label><input name="require_locality" type="checkbox" defaultChecked={mission?.require_locality} /> Exigir a localidade para o progresso</label>
      <Reference name="session_id" label="Sessão da missão" choices={data.options.sessions} selected={mission?.session_id} currentName={mission?.session_name} />
      <Reference name="npc_id" label="NPC associado" choices={data.options.npcs} selected={mission?.npc_id} currentName={mission?.npc_name} />
      <label>Nível mínimo<input name="minimum_level" type="number" min={1} max={2147483647} defaultValue={mission?.minimum_level ?? ''} /></label>
      <label>Missões exigidas<select multiple name="dependencies" defaultValue={mission?.dependencies}>
        {data.missions.filter(item => item.id !== mission?.id).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <label><input name="active" type="checkbox" defaultChecked={mission?.active ?? true} /> Missão ativa</label>
      {objectives.map((objective, index) => <ObjectiveFields key={index} objective={objective} index={index}
        options={data.options} last={index === objectives.length - 1}
        onChange={patch => update(objectives.map((item, i) => i === index ? { ...item, ...patch } : item))}
        onMove={direction => move(index, direction)}
        onRemove={() => update(objectives.length > 1 ? objectives.filter((_, i) => i !== index) : [emptyObjective()])} />)}
      <div className="admin-actions">
        <button type="button" disabled={objectives.length >= 20} onClick={() => update([...objectives, emptyObjective()])}>Adicionar etapa</button>
        <button type="submit" className="button primary">Salvar missão</button>
      </div>
    </fieldset>
  </form>;
}

function RunControls({ run, disabled, resolve }: {
  run: MissionRun; disabled: boolean; resolve: (action: 'complete' | 'fail' | 'cancel') => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const action = text(new FormData(event.currentTarget), 'action');
    if (action === 'complete' || action === 'fail' || action === 'cancel') resolve(action);
  }
  return <article>
    <MissionRunProgress run={run} />
    {['accepted','in_progress','awaiting_review'].includes(run.state) && <form className="admin-actions" onSubmit={submit}>
      <label>Resultado<select name="action" required disabled={disabled}>
        <option value="">Selecione</option>
        {run.state === 'awaiting_review' && <option value="complete">{run.reward_blocked ? 'Tentar entregar recompensa' : 'Aprovar conclusão'}</option>}
        <option value="fail">Marcar como falha</option><option value="cancel">Cancelar missão</option>
      </select></label>
      <button disabled={disabled}>Registrar resultado</button>
    </form>}
  </article>;
}

export function MissionAdministration({ systemId }: { systemId: string }) {
  const [selected, setSelected] = useState('');
  const drafts = useManagementDrafts();
  const load = useCallback(() => readManagedMissions(systemId), [systemId]);
  const { data, busy, loading, error, mutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  const mission = data?.missions.find(item => item.id === selected);
  const disabled = loading || busy;
  return <section className="admin-form mission-workspace" aria-label="Missões da campanha">
    <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
    {data && !error && <>
      <section className="admin-panel mission-register" aria-labelledby="mission-register-title">
        <h3 id="mission-register-title">Missões cadastradas</h3>
        <label>Missão para editar<select value={selected} disabled={disabled} onChange={event => {
        const next = event.target.value;
        if (drafts) drafts.requestNavigation(() => setSelected(next), ['mission-definition']);
        else setSelected(next);
      }}>
        <option value="">Nova missão</option>
        {data.missions.map(item => <option key={item.id} value={item.id}>{item.title}{item.active ? '' : ' (inativa)'}</option>)}
        </select></label>
        {!data.missions.length && <ManagementState empty="Nenhuma missão cadastrada." />}
        {data.missions.length > 0 && <ul className="admin-list">
          {data.missions.map(item => <li key={item.id}>
            <div className="admin-list-identity">
              <strong>{item.title}</strong>
              <span className="admin-badge">{item.active ? 'Ativa' : 'Inativa'}</span>
              {item.minimum_level !== null && <small>Nível mínimo {item.minimum_level}</small>}
              {item.reward_plan && <small className="mission-reward-label">Recompensa configurada</small>}
            </div>
          </li>)}
        </ul>}
      </section>
      <MissionForm key={selected + mission?.revision} mission={mission} data={data} systemId={systemId}
        disabled={disabled} busy={busy} mutate={mutate} select={setSelected} />
      {mission && <section className="admin-form" aria-label="Participantes da missão">
        <MissionRewardsButton mission={mission} systemId={systemId} abilities={data.options.reward_abilities}
          disabled={disabled} onSaved={refresh} />
        <h4>Participantes da missão</h4>
        <form className="admin-actions" onSubmit={event => {
          event.preventDefault();
          const id = text(new FormData(event.currentTarget), 'character_id');
          void mutate(() => transitionMission(systemId, mission.id, { action: 'assign', character_id: id }));
        }}>
          <label>Personagem<select name="character_id" required disabled={disabled}>
            <option value="">Selecione</option>
            {data.options.characters?.map(character => <option key={character.id} value={character.id}>{character.name}</option>)}
          </select></label>
          <button disabled={disabled}>Atribuir missão</button>
        </form>
        {data.runs.filter(run => run.mission_id === mission.id).map(run => <RunControls key={run.id} run={run} disabled={disabled}
          resolve={action => void mutate(() => transitionMission(systemId, mission.id, {
            action, run_id: run.id, expected_revision: run.revision,
          }))} />)}
      </section>}
    </>}
  </section>;
}
