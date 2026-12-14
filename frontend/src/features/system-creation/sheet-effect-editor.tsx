'use client';

import type { CharacterSheetComponent, SheetEffectDefinition, SheetResourceDefinition, SheetResourceThresholdTrigger } from '@rpg/contracts/http/sheets';

export function SheetEffectEditor({ fields, resources, effects, onChange }: {
  fields: readonly CharacterSheetComponent[];
  resources: readonly SheetResourceDefinition[];
  effects: SheetEffectDefinition[];
  onChange: (effects: SheetEffectDefinition[]) => void;
}) {
  const targets = fields.filter(({ type }) => type === 'number');
  const balances = resources.filter(({ minimum, maximum }) => minimum < maximum);

  function patch(key: string, changes: Partial<SheetEffectDefinition>) {
    onChange(effects.map((effect) => effect.key === key ? { ...effect, ...changes } : effect));
  }

  return <details className="card">
    <summary>Efeitos e condições da ficha</summary>
    {effects.map((effect) => {
      const modifier = effect.modifier;
      const resourceTrigger = typeof effect.activate_on === 'object' ? effect.activate_on : undefined;
      const watched = balances.find(({ key }) => key === resourceTrigger?.resource_key);
      return <fieldset key={effect.key}>
        <legend>{effect.label.trim() || 'Condição'}</legend>
        <label>Nome da condição<input maxLength={80} value={effect.label}
          onChange={(event) => patch(effect.key, { label: event.target.value })} /></label>
        <label>Descrição da condição<textarea maxLength={500} value={effect.description ?? ''}
          onChange={(event) => patch(effect.key, { description: event.target.value || undefined })} /></label>
        <label>Ativação da condição<select
          value={typeof effect.activate_on === 'object' ? effect.activate_on.event : effect.activate_on ?? 'manual'}
          onChange={(event) => {
            const first = balances[0];
            if (event.target.value === 'resource_threshold' && first) {
              patch(effect.key, { activate_on: { event: 'resource_threshold', resource_key: first.key,
                direction: 'at_or_below', threshold: first.minimum } });
            } else {
              patch(effect.key, { activate_on: event.target.value === 'level_up' ? 'level_up' : undefined });
            }
          }}>
          <option value="manual">Manual</option>
          <option value="level_up">Ao subir de nível</option>
          <option value="resource_threshold" disabled={!balances.length}>Ao cruzar um limite de recurso</option>
        </select></label>
        {resourceTrigger && <>
          <label>Recurso observado<select value={watched?.key ?? ''} onChange={(event) => {
            const resource = balances.find(({ key }) => key === event.target.value);
            if (resource) patch(effect.key, { activate_on: { ...resourceTrigger, resource_key: resource.key,
              threshold: resourceTrigger.direction === 'at_or_below' ? resource.minimum : resource.maximum } });
          }}>
            <option value="" disabled>Selecione um recurso</option>
            {balances.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Sentido do cruzamento<select value={resourceTrigger.direction} onChange={(event) => {
            const direction: SheetResourceThresholdTrigger['direction'] = event.target.value === 'at_or_above' ? 'at_or_above' : 'at_or_below';
            patch(effect.key, { activate_on: { ...resourceTrigger, direction,
              threshold: (direction === 'at_or_below' ? watched?.minimum : watched?.maximum) ?? resourceTrigger.threshold } });
          }}>
            <option value="at_or_below">Ao descer para o limite ou abaixo</option>
            <option value="at_or_above">Ao subir para o limite ou acima</option>
          </select></label>
          <label>Limite de saldo<input type="number" step={1}
            min={watched ? watched.minimum + Number(resourceTrigger.direction === 'at_or_above') : 0}
            max={watched ? watched.maximum - Number(resourceTrigger.direction === 'at_or_below') : 1_000_000}
            value={Number.isFinite(resourceTrigger.threshold) ? resourceTrigger.threshold : ''}
            onChange={(event) => patch(effect.key, { activate_on: { ...resourceTrigger, threshold: event.target.valueAsNumber } })} /></label>
        </>}
        <label>Duração da condição<select value={effect.duration_minutes === undefined ? 'manual' : 'timed'}
          onChange={(event) => patch(effect.key, { duration_minutes: event.target.value === 'timed' ? 1 : undefined })}>
          <option value="manual">Até remoção manual</option>
          <option value="timed">Por tempo</option>
        </select></label>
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
  </details>;
}
