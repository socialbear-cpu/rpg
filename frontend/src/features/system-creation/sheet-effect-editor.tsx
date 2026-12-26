'use client';

import type { SheetEquipmentSlot } from '@rpg/contracts/http/equipment';
import type { CharacterSheetComponent, SheetActionDefinition, SheetEffectDefinition, SheetResourceDefinition, SheetResourceThresholdTrigger, SheetRuleEventDefinition } from '@rpg/contracts/http/sheets';

export function SheetEffectEditor({ fields, resources, actions, effects, events, slots, onEventsChange, onChange }: {
  fields: readonly CharacterSheetComponent[];
  resources: readonly SheetResourceDefinition[];
  actions: readonly SheetActionDefinition[];
  events: SheetRuleEventDefinition[];
  slots: readonly SheetEquipmentSlot[];
  effects: SheetEffectDefinition[];
  onEventsChange: (events: SheetRuleEventDefinition[]) => void;
  onChange: (effects: SheetEffectDefinition[]) => void;
}) {
  const targets = fields.filter(({ type }) => type === 'number');
  const baseFields = fields.filter((field) => field.type === 'number' && !field.formula);
  const balances = resources.filter(({ minimum, maximum }) => minimum < maximum);

  function patch(key: string, changes: Partial<SheetEffectDefinition>) {
    onChange(effects.map((effect) => effect.key === key ? { ...effect, ...changes } : effect));
  }

  return <div className="card sheet-topic-editor">
    <fieldset>
      <legend>Eventos personalizados</legend>
      {events.map((event) => {
        const referenced = effects.some(({ activate_on, expires_on_event }) => expires_on_event === event.key
          || (typeof activate_on === 'object' && activate_on.event === 'custom_event' && activate_on.event_key === event.key));
        return <div key={event.key}>
          <label>Nome do evento<input maxLength={80} value={event.label} onChange={(change) => {
            onEventsChange(events.map((item) => item.key === event.key ? { ...item, label: change.target.value } : item));
          }} /></label>
          <button type="button" disabled={referenced} onClick={() => onEventsChange(events.filter(({ key }) => key !== event.key))}>
            Remover evento
          </button>
          {referenced && <small>Remova o vínculo com as condições antes de excluir o evento.</small>}
        </div>;
      })}
      <button type="button" disabled={events.length >= 20} onClick={() => onEventsChange([...events, {
        key: `evt_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Novo evento',
      }])}>Adicionar evento personalizado</button>
    </fieldset>
    {!!effects.length && (!actions.length || !events.length || !balances.length || !baseFields.length) &&
      <div>
        <strong>Como liberar outras ativações</strong>
        <ul>
          {!actions.length && <li>Para observar o uso de uma ação, cadastre-a em Ações da ficha.</li>}
          {!events.length && <li>Para ativar ou encerrar por evento, adicione um evento personalizado acima.</li>}
          {!balances.length && <li>Para observar um saldo, crie um recurso com máximo maior que o mínimo.</li>}
          {!baseFields.length && <li>Para observar um atributo, adicione um número sem fórmula em Estrutura.</li>}
        </ul>
      </div>}
    {effects.map((effect) => {
      const modifier = effect.modifier;
      const eventTrigger = typeof effect.activate_on === 'object' ? effect.activate_on : undefined;
      const resourceTrigger = eventTrigger?.event === 'resource_threshold' ? eventTrigger : undefined;
      const attributeTrigger = eventTrigger?.event === 'attribute_threshold' ? eventTrigger : undefined;
      const actionTrigger = eventTrigger?.event === 'action_used' ? eventTrigger : undefined;
      const customTrigger = eventTrigger?.event === 'custom_event' ? eventTrigger : undefined;
      const equipmentTrigger = eventTrigger?.event === 'equipment_changed' ? eventTrigger : undefined;
      const thresholdTrigger = resourceTrigger ?? attributeTrigger;
      const activationEvents = events.filter(({ key }) => key !== effect.expires_on_event);
      const expiryEvents = events.filter(({ key }) => key !== customTrigger?.event_key);
      const combatDuration = effect.combat_duration;
      const duration = combatDuration?.unit ?? (effect.expires_on_event ? 'event' : effect.duration_minutes !== undefined ? 'timed' : 'manual');
      const watched = balances.find(({ key }) => key === resourceTrigger?.resource_key);
      const limitMinimum = attributeTrigger ? -Number.MAX_SAFE_INTEGER : (watched?.minimum ?? 0) + Number(resourceTrigger?.direction === 'at_or_above');
      const limitMaximum = attributeTrigger ? Number.MAX_SAFE_INTEGER : (watched?.maximum ?? 1_000_000) - Number(resourceTrigger?.direction === 'at_or_below');
      return <fieldset key={effect.key}>
        <legend>{effect.label.trim() || 'Condição'}</legend>
        <label>Nome da condição<input maxLength={80} value={effect.label}
          onChange={(event) => patch(effect.key, { label: event.target.value })} /></label>
        <label>Descrição da condição<textarea maxLength={500} value={effect.description ?? ''}
          onChange={(event) => patch(effect.key, { description: event.target.value || undefined })} /></label>
        <label>Ativação da condição<select
          value={equipmentTrigger?.operation ?? (typeof effect.activate_on === 'object' ? effect.activate_on.event : effect.activate_on ?? 'manual')}
          onChange={(event) => {
            const activation = event.target.value;
            const first = balances[0];
            if (activation === 'resource_threshold' && first) {
              patch(effect.key, { activate_on: { event: 'resource_threshold', resource_key: first.key,
                direction: 'at_or_below', threshold: first.minimum } });
            } else if (activation === 'attribute_threshold' && baseFields[0]) {
              patch(effect.key, { activate_on: { event: 'attribute_threshold', attribute_key: baseFields[0].key,
                direction: 'at_or_below', threshold: 0 } });
            } else if (activation === 'action_used' && actions[0]) {
              patch(effect.key, { activate_on: { event: 'action_used', action_key: actions[0].key } });
            } else if (activation === 'custom_event' && activationEvents[0]) {
              patch(effect.key, { activate_on: { event: 'custom_event', event_key: activationEvents[0].key } });
            } else if (activation === 'equip' || activation === 'unequip') {
              patch(effect.key, { activate_on: { event: 'equipment_changed', operation: activation, slot_key: equipmentTrigger?.slot_key } });
            } else {
              patch(effect.key, { activate_on: activation === 'level_up' || activation === 'rest' ? activation : undefined });
            }
          }}>
          <option value="manual">Manual</option>
          <option value="level_up">Ao subir de nível</option>
          <option value="rest">Ao descansar</option>
          <option value="action_used" disabled={!actions.length}>Ao usar uma ação</option>
          <option value="custom_event" disabled={!activationEvents.length}>Ao registrar um evento personalizado</option>
          <option value="equip">Ao equipar</option>
          <option value="unequip">Ao desequipar</option>
          <option value="resource_threshold" disabled={!balances.length}>Ao cruzar um limite de recurso</option>
          <option value="attribute_threshold" disabled={!baseFields.length}>Ao cruzar um limite de atributo base</option>
        </select></label>
        {actionTrigger && <label>Ação observada<select
          value={actions.some(({ key }) => key === actionTrigger.action_key) ? actionTrigger.action_key : ''}
          onChange={(event) => patch(effect.key, { activate_on: { event: 'action_used', action_key: event.target.value } })}>
          <option value="" disabled>Selecione uma ação</option>
          {actions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        {customTrigger && <label>Evento de ativação<select value={customTrigger.event_key}
          onChange={(event) => patch(effect.key, { activate_on: { event: 'custom_event', event_key: event.target.value } })}>
          {activationEvents.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        {equipmentTrigger && <label>Slot observado<select value={equipmentTrigger.slot_key ?? ''}
          onChange={(event) => patch(effect.key, { activate_on: { ...equipmentTrigger, slot_key: event.target.value || undefined } })}>
          <option value="">Qualquer slot</option>
          {equipmentTrigger.slot_key && !slots.some(({ key }) => key === equipmentTrigger.slot_key)
            && <option value={equipmentTrigger.slot_key} disabled>Slot removido</option>}
          {slots.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        {resourceTrigger && <label>Recurso observado<select value={watched?.key ?? ''} onChange={(event) => {
            const resource = balances.find(({ key }) => key === event.target.value);
            if (resource) patch(effect.key, { activate_on: { ...resourceTrigger, resource_key: resource.key,
              threshold: resourceTrigger.direction === 'at_or_below' ? resource.minimum : resource.maximum } });
          }}>
            <option value="" disabled>Selecione um recurso</option>
            {balances.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select></label>}
        {attributeTrigger && <label>Atributo base observado<select
          value={baseFields.some(({ key }) => key === attributeTrigger.attribute_key) ? attributeTrigger.attribute_key : ''}
          onChange={(event) => patch(effect.key, { activate_on: { ...attributeTrigger, attribute_key: event.target.value } })}>
          <option value="" disabled>Selecione um atributo base</option>
          {baseFields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        {thresholdTrigger && <>
          <label>Sentido do cruzamento<select value={thresholdTrigger.direction} onChange={(event) => {
            const direction: SheetResourceThresholdTrigger['direction'] = event.target.value === 'at_or_above' ? 'at_or_above' : 'at_or_below';
            patch(effect.key, { activate_on: { ...thresholdTrigger, direction,
              threshold: (direction === 'at_or_below' ? watched?.minimum : watched?.maximum) ?? thresholdTrigger.threshold } });
          }}>
            <option value="at_or_below">Ao descer para o limite ou abaixo</option>
            <option value="at_or_above">Ao subir para o limite ou acima</option>
          </select></label>
          <label>{attributeTrigger ? 'Limite do atributo' : 'Limite de saldo'}<input type="number" step={attributeTrigger ? 'any' : 1}
            min={limitMinimum} max={limitMaximum}
            value={Number.isFinite(thresholdTrigger.threshold) ? thresholdTrigger.threshold : ''}
            onChange={(event) => patch(effect.key, { activate_on: { ...thresholdTrigger, threshold: event.target.valueAsNumber } })} /></label>
        </>}
        <label>Duração da condição<select value={duration}
          onChange={(event) => {
            const unit = event.target.value;
            patch(effect.key, {
              duration_minutes: unit === 'timed' ? 1 : undefined,
              expires_on_event: unit === 'event' ? expiryEvents[0]?.key : undefined,
              combat_duration: unit === 'turn' || unit === 'round' ? { unit, count: combatDuration?.count ?? 1 } : undefined,
            });
          }}>
          <option value="manual">Até remoção manual</option>
          <option value="timed">Por tempo</option>
          <option value="event" disabled={!expiryEvents.length}>Até um evento personalizado</option>
          <option value="turn">Por turnos do personagem</option>
          <option value="round">Por rodadas</option>
        </select></label>
        {combatDuration && <label>Quantidade de {combatDuration.unit === 'turn' ? 'turnos' : 'rodadas'}
          <input type="number" min={1} max={100} step={1}
            value={Number.isFinite(combatDuration.count) ? combatDuration.count : ''}
            onChange={(event) => patch(effect.key, { combat_duration: { ...combatDuration, count: event.target.valueAsNumber } })} />
        </label>}
        {effect.expires_on_event && <label>Evento de encerramento<select value={effect.expires_on_event}
          onChange={(event) => patch(effect.key, { expires_on_event: event.target.value })}>
          {expiryEvents.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        {effect.duration_minutes !== undefined && <label>Duração em minutos<input type="number" min={1} max={1440} step={1}
          value={Number.isFinite(effect.duration_minutes) ? effect.duration_minutes : ''}
          onChange={(event) => patch(effect.key, { duration_minutes: event.target.valueAsNumber })} /></label>}
        <label><input type="checkbox" checked={!!modifier} disabled={!modifier && !targets.length}
          onChange={(event) => patch(effect.key, {
            modifier: event.target.checked && targets[0] ? { target_key: targets[0].key, amount: 1 } : undefined,
          })} /> Ajustar atributo enquanto ativa</label>
        {modifier && <>
          <label>Atributo afetado pela condição<select
            value={targets.some(({ key }) => key === modifier.target_key) ? modifier.target_key : ''}
            onChange={(event) => patch(effect.key, { modifier: { ...modifier, target_key: event.target.value } })}>
            <option value="" disabled>Selecione um atributo numérico</option>
            {targets.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Ajuste da condição<input type="number" min={-1_000_000} max={1_000_000} step={1}
            value={Number.isFinite(modifier.amount) ? modifier.amount : ''}
            onChange={(event) => patch(effect.key, { modifier: { ...modifier, amount: event.target.valueAsNumber } })} /></label>
        </>}
        <p><code>condition_active({effect.key})</code></p>
        <button type="button" onClick={() => onChange(effects.filter(({ key }) => key !== effect.key))}>
          Remover condição
        </button>
      </fieldset>;
    })}
    <button type="button" disabled={effects.length >= 20} onClick={() => onChange([...effects, {
      key: `eff_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Nova condição',
    }])}>Adicionar condição</button>
  </div>;
}
