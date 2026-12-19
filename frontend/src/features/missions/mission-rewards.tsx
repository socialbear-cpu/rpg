'use client';

import { useCallback, useRef, useState } from 'react';
import type { Mission, MissionCompletionMode, MissionPage, MissionRewardPlan } from '@rpg/contracts/http/missions';
import { getOwnerExperienceSettings } from '../../api/experience';
import { saveMissionRewards } from '../../api/missions';
import { Modal } from '../shell/modal';
import { RewardItemPicker } from '../system-events/event-rewards';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';

const emptyPlan: MissionRewardPlan = { item_id: null, quantity: 0, currency_amount: 0, xp_source_id: null, ability_key: null };

export function MissionRewardsButton({ mission, systemId, abilities, disabled, onSaved }: {
  mission: Mission; systemId: string; abilities: MissionPage['options']['reward_abilities'];
  disabled: boolean; onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const drafts = useManagementDrafts();
  function show() {
    if (drafts) drafts.requestNavigation(() => setOpen(true), ['mission-definition']);
    else setOpen(true);
  }
  return <>
    <button type="button" disabled={disabled} onClick={show}>Configurar recompensas</button>
    {open && <MissionRewardsDialog key={mission.id + ':' + mission.revision} mission={mission} systemId={systemId}
      abilities={abilities} onClose={() => setOpen(false)} onSaved={onSaved} />}
  </>;
}

function MissionRewardsDialog({ mission, systemId, abilities, onClose, onSaved }: {
  mission: Mission; systemId: string; abilities: MissionPage['options']['reward_abilities'];
  onClose: () => void; onSaved: () => void;
}) {
  const initial = mission.reward_plan ?? emptyPlan;
  const [plan, setPlan] = useState(initial);
  const [mode, setMode] = useState<MissionCompletionMode>(mission.completion_mode);
  const [itemName, setItemName] = useState(initial.item_id ? 'Item selecionado' : '');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const pending = useRef(false);
  const drafts = useManagementDrafts();
  const load = useCallback(() => getOwnerExperienceSettings(systemId), [systemId]);
  const sources = useAdministrativeResource(load, systemId);

  function close() {
    if (drafts) drafts.requestNavigation(onClose, ['mission-rewards']);
    else onClose();
  }
  async function save() {
    if (pending.current || !form.current?.reportValidity()) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await saveMissionRewards(systemId, mission.id, { completion_mode: mode, expected_revision: mission.revision, plan });
      onClose();
      onSaved();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a recompensa.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  useManagementDraft('mission-rewards', {
    dirty: mode !== mission.completion_mode || JSON.stringify(plan) !== JSON.stringify(initial),
    saving: busy, save, discard: onClose,
  });

  return <Modal open title="Recompensas da missão" onClose={close} busy={busy}>
    <form className="admin-form" ref={form} onSubmit={event => { event.preventDefault(); void save(); }}>
      <fieldset disabled={busy || picker}>
        <legend>Plano por participante</legend>
        <p>Novas participações usam este plano. As atuais conservam a recompensa da aceitação.</p>
        <label>Conclusão<select value={mode} onChange={event => setMode(event.target.value === 'automatic' ? 'automatic' : 'approval')}>
          <option value="approval">Aprovação do mestre</option><option value="automatic">Automática ao cumprir as etapas</option>
        </select></label>
        <label>Moeda principal<input type="number" min={0} max={9999999999.99} step="0.01" required
          value={Number.isNaN(plan.currency_amount) ? '' : plan.currency_amount}
          onChange={event => setPlan({ ...plan, currency_amount: event.target.valueAsNumber })} /></label>
        <div className="admin-actions">
          <button type="button" onClick={() => setPicker(true)}>Escolher item</button>
          {plan.item_id && <><span>{itemName}</span><button type="button" onClick={() => {
            setPlan({ ...plan, item_id: null, quantity: 0 });
            setItemName('');
          }}>Remover item</button></>}
        </div>
        {plan.item_id && <label>Quantidade do item<input type="number" min={1} max={1000000} required
          value={plan.quantity || ''} onChange={event => setPlan({ ...plan, quantity: event.target.valueAsNumber })} /></label>}
        <ManagementState loading={sources.loading} error={sources.error} onRetry={sources.refresh} />
        <label>Fonte de XP<select value={plan.xp_source_id ?? ''} onChange={event => setPlan({ ...plan, xp_source_id: event.target.value || null })}>
          <option value="">Sem XP</option>
          {plan.xp_source_id && !sources.data?.sources.some(source => source.id === plan.xp_source_id)
            && <option value={plan.xp_source_id}>Fonte selecionada</option>}
          {sources.data?.sources.filter(source => source.is_enabled || source.id === plan.xp_source_id).map(source =>
            <option value={source.id} key={source.id}>{source.name} · {source.award_amount} XP{source.is_enabled ? '' : ' (desabilitada)'}</option>)}
        </select></label>
        <label>Habilidade<select value={plan.ability_key ?? ''} onChange={event => setPlan({ ...plan, ability_key: event.target.value || null })}>
          <option value="">Sem habilidade</option>
          {abilities?.map(ability => <option value={ability.key} key={ability.key}>{ability.label}</option>)}
        </select></label>
      </fieldset>
      <ManagementState error={error} />
      <div className="admin-actions">
        <button disabled={busy || picker}>Salvar recompensas</button>
        <button type="button" disabled={busy || picker} onClick={close}>Cancelar edição</button>
      </div>
    </form>
    {picker && <RewardItemPicker systemId={systemId} onClose={() => setPicker(false)} onSelect={(id, name) => {
      setPlan({ ...plan, item_id: id, quantity: plan.quantity || 1 });
      setItemName(name);
      setPicker(false);
    }} />}
  </Modal>;
}
