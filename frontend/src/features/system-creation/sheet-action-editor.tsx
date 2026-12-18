'use client';

import type { CharacterSheetComponent, SheetActionDefinition, SheetEffectDefinition, SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import { criticalThresholdsAreValid, diceFaces, maxActionRechargeMinutes } from '@rpg/contracts/sheet-expressions';
import { SheetPrerequisiteEditor } from './sheet-prerequisite-editor';

const criticalInputs = [
  ['success_at_or_above', 'Sucesso crítico a partir de'],
  ['failure_at_or_below', 'Falha crítica até'],
] as const;
const outcomeInputs = [['success', 'Condição em caso de sucesso'], ['failure', 'Condição em caso de falha']] as const;

export function SheetActionEditor({ actions, resources, effects, fields, onChange }: {
  actions: SheetActionDefinition[];
  resources: SheetResourceDefinition[];
  effects: SheetEffectDefinition[];
  fields: CharacterSheetComponent[];
  onChange: (actions: SheetActionDefinition[]) => void;
}) {
  const costs = resources.filter(({ edit_mode, spend_amount }) => edit_mode === 'player' && spend_amount !== undefined);
  const numericFields = fields.filter(({ type }) => type === 'number');
  const actionFields = fields.filter((field) => field.type === 'number' && !field.formula && field.access?.write === 'action');

  function patch(key: string, changes: Partial<SheetActionDefinition>) {
    onChange(actions.map((action) => action.key === key ? { ...action, ...changes } : action));
  }

  return <details className="card">
    <summary>Ações da ficha</summary>
    {actions.map((action) => {
      const invalidCost = action.resource_key && !costs.some(({ key }) => key === action.resource_key);
      const roll = action.roll;
      const keep = roll?.keep;
      const reroll = roll?.reroll;
      const critical = roll?.critical;
      const missingAttribute = roll?.attribute_key && !numericFields.some(({ key }) => key === roll.attribute_key);
      return <fieldset key={action.key}>
        <legend>{action.label.trim() || 'Ação'}</legend>
        <label>Nome da ação<input maxLength={80} value={action.label}
          onChange={(event) => patch(action.key, { label: event.target.value })} /></label>
        <label>Descrição da ação<textarea maxLength={500} value={action.description ?? ''}
          onChange={(event) => patch(action.key, { description: event.target.value || undefined })} /></label>
        <SheetPrerequisiteEditor fields={fields} rules={action.prerequisites}
          onChange={(prerequisites) => patch(action.key, { prerequisites })} />
        {(actionFields.length > 0 || action.field_change) && <label>Campo alterado pela ação<select
          value={action.field_change?.key ?? ''} onChange={(event) => patch(action.key, {
            field_change: event.target.value ? { key: event.target.value, delta: action.field_change?.delta ?? 1 } : undefined,
          })}>
          <option value="">Nenhum campo</option>
          {action.field_change && !actionFields.some(({ key }) => key === action.field_change?.key)
            && <option value={action.field_change.key}>Campo indisponível</option>}
          {actionFields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        {action.field_change && <label>Variação do campo<input type="number" step={1} min={-1_000_000} max={1_000_000}
          value={Number.isFinite(action.field_change.delta) ? action.field_change.delta : ''}
          onChange={(event) => patch(action.key, { field_change: { key: action.field_change!.key, delta: event.target.valueAsNumber } })} /></label>}
        <label><input type="checkbox" checked={!!action.requires_target} onChange={(event) => patch(action.key, {
          requires_target: event.target.checked || undefined,
        })} />Exigir outro personagem da mesa como alvo</label>
        <label>{action.recharge_minutes === undefined ? 'Usos por descanso' : 'Limite de usos'}
          <input type="number" min={1} max={100} step={1} placeholder="Sem limite"
          value={Number.isFinite(action.uses_per_rest) ? action.uses_per_rest : ''} onChange={(event) => patch(action.key, {
            uses_per_rest: event.target.value === '' ? undefined : event.target.valueAsNumber,
            ...(event.target.value === '' && { recharge_minutes: undefined }),
          })} /></label>
        {action.uses_per_rest !== undefined && (!Number.isInteger(action.uses_per_rest)
          || action.uses_per_rest < 1 || action.uses_per_rest > 100) && <p role="alert">Informe de 1 a 100 usos.</p>}
        {action.uses_per_rest !== undefined && <label>Recarga
          <select value={action.recharge_minutes === undefined ? 'rest' : 'timed'}
            onChange={(event) => patch(action.key, { recharge_minutes: event.target.value === 'timed' ? 1 : undefined })}>
            <option value="rest">Ao descansar</option>
            <option value="timed">Por tempo</option>
          </select>
        </label>}
        {action.recharge_minutes !== undefined && <label>Tempo de recarga em minutos
          <input type="number" min={1} max={maxActionRechargeMinutes} step={1}
            value={Number.isFinite(action.recharge_minutes) ? action.recharge_minutes : ''}
            onChange={(event) => patch(action.key, { recharge_minutes: event.target.valueAsNumber })} />
          <small>O prazo começa quando o último uso é gasto.</small>
        </label>}
        <label>Recurso consumido<select value={action.resource_key ?? ''} aria-invalid={!!invalidCost}
          onChange={(event) => patch(action.key, { resource_key: event.target.value || undefined })}>
          <option value="">Sem custo</option>
          {invalidCost && <option value={action.resource_key}>Custo indisponível</option>}
          {costs.map(({ key, label, spend_amount }) => <option key={key} value={key}>{label} ({spend_amount})</option>)}
        </select></label>
        {invalidCost && <p role="alert">Escolha um recurso com custo por uso ou selecione Sem custo.</p>}
        <label><input type="checkbox" checked={!!roll} onChange={(event) => patch(action.key, {
          roll: event.target.checked ? { faces: 20, quantity: 1, modifier: 0 } : undefined,
        })} />Rolar dados ao executar</label>
        {roll && <div>
          <label>Tipo de dado<select value={roll.faces}
            onChange={(event) => patch(action.key, { roll: { ...roll, faces: Number(event.target.value) } })}>
            {diceFaces.map((faces) => <option key={faces} value={faces}>d{faces}</option>)}
          </select></label>
          <label>Quantidade de dados<input type="number" min={1} max={20} step={1}
            value={Number.isFinite(roll.quantity) ? roll.quantity : ''}
            onChange={(event) => patch(action.key, { roll: { ...roll, quantity: event.target.valueAsNumber } })} /></label>
          <label>Modificador fixo<input type="number" min={-100} max={100} step={1}
            value={Number.isFinite(roll.modifier) ? roll.modifier : ''}
            onChange={(event) => patch(action.key, { roll: { ...roll, modifier: event.target.valueAsNumber } })} /></label>
          <label>Atributo da rolagem<select value={roll.attribute_key ?? ''} aria-invalid={!!missingAttribute}
            onChange={(event) => patch(action.key, { roll: { ...roll, attribute_key: event.target.value || undefined } })}>
            <option value="">Sem atributo</option>
            {missingAttribute && <option value={roll.attribute_key}>Atributo indisponível</option>}
            {numericFields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          {missingAttribute && <p role="alert">Escolha um campo numérico ou retire o atributo da rolagem.</p>}
          <label>Dados que entram no total<select value={keep?.mode ?? 'all'} onChange={(event) => {
            const mode = event.target.value;
            patch(action.key, { roll: {
              ...roll, keep: mode === 'highest' || mode === 'lowest' ? { mode, count: keep?.count ?? 1 } : undefined,
            } });
          }}>
            <option value="all">Todos os dados</option>
            <option value="highest">Maiores resultados</option>
            <option value="lowest">Menores resultados</option>
          </select></label>
          {keep && <label>Quantidade de dados mantidos<input type="number" min={1} max={roll.quantity || 20} step={1}
            value={Number.isFinite(keep.count) ? keep.count : ''}
            onChange={(event) => patch(action.key, { roll: {
              ...roll, keep: { mode: keep.mode, count: event.target.valueAsNumber },
            } })} /></label>}
          {keep && keep.count > roll.quantity && <p role="alert">
            Mantenha no máximo a quantidade de dados rolados.
          </p>}
          <label>Repetição de dados<select value={reroll?.direction ?? ''} onChange={(event) => {
            const direction = event.target.value;
            patch(action.key, { roll: {
              ...roll, reroll: direction === 'at_or_below' || direction === 'at_or_above'
                ? { direction, threshold: reroll?.threshold ?? (direction === 'at_or_below' ? 1 : roll.faces) } : undefined,
            } });
          }}>
            <option value="">Sem repetição</option>
            <option value="at_or_below">Repetir valores até o limite</option>
            <option value="at_or_above">Repetir valores a partir do limite</option>
          </select></label>
          {reroll && <label>Limite para repetir<input type="number" min={1} max={roll.faces} step={1}
            value={Number.isFinite(reroll.threshold) ? reroll.threshold : ''}
            onChange={(event) => patch(action.key, { roll: {
              ...roll, reroll: { ...reroll, threshold: event.target.valueAsNumber },
            } })} /></label>}
          {reroll && reroll.threshold > roll.faces && <p role="alert">O limite deve caber nas faces do dado.</p>}
          {criticalInputs.map(([key, label]) => <label key={key}>{label}
            <input type="number" min={1} max={roll.faces} step={1} placeholder="Sem limite"
              value={critical?.[key] ?? ''} onChange={(event) => {
                const next = { ...critical, [key]: event.target.value === '' ? undefined : event.target.valueAsNumber };
                patch(action.key, { roll: {
                  ...roll, critical: next.success_at_or_above === undefined && next.failure_at_or_below === undefined ? undefined : next,
                } });
              }} />
          </label>)}
          {critical && !criticalThresholdsAreValid(roll.faces, critical) && <p role="alert">
            Use valores inteiros nas faces do dado e mantenha o limite de sucesso acima do limite de falha.
          </p>}
          <label>Dificuldade da ação<input type="number" step={1} min={-Number.MAX_SAFE_INTEGER} max={Number.MAX_SAFE_INTEGER}
            placeholder="Sem dificuldade" value={roll.difficulty ?? ''} onChange={(event) => patch(action.key, { roll: {
              ...roll, difficulty: event.target.value === '' ? undefined : event.target.valueAsNumber,
            } })} /></label>
          {roll.difficulty !== undefined && !Number.isSafeInteger(roll.difficulty) && <p role="alert">
            Use um número inteiro entre −9.007.199.254.740.991 e 9.007.199.254.740.991.
          </p>}
          {(roll.difficulty !== undefined || roll.outcome_effects) && (effects.length > 0 || roll.outcome_effects)
            && outcomeInputs.map(([key, label]) => {
              const selected = roll.outcome_effects?.[key];
              const missing = selected !== undefined && !effects.some((effect) => effect.key === selected);
              return <label key={key}>{label}<select value={selected ?? ''} aria-invalid={missing}
                onChange={(event) => {
                  const next = { ...roll.outcome_effects, [key]: event.target.value || undefined };
                  patch(action.key, { roll: { ...roll, outcome_effects: next.success || next.failure ? next : undefined } });
                }}>
                <option value="">Sem condição</option>
                {missing && <option value={selected}>Condição indisponível</option>}
                {effects.map((effect) => <option key={effect.key} value={effect.key}>{effect.label}</option>)}
              </select></label>;
            })}
          {roll.outcome_effects && roll.difficulty === undefined && <p role="alert">
            Preencha a dificuldade para aplicar uma condição pelo resultado.
          </p>}
        </div>}
        <button type="button" onClick={() => onChange(actions.filter(({ key }) => key !== action.key))}>Remover ação</button>
      </fieldset>;
    })}
    <button type="button" disabled={actions.length >= 20} onClick={() => onChange([...actions, {
      key: `act_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Nova ação',
    }])}>Adicionar ação</button>
  </details>;
}
