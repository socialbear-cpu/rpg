'use client';

import type { CreationRoll } from '@rpg/contracts/http/creation';
import type { CharacterSheetComponent } from '@rpg/contracts/http/sheets';
import { diceFaces } from '@rpg/contracts/sheet-expressions';

export function CreationRollEditor({ fieldKey, fields, rule, onChange }: {
  fieldKey: string;
  fields: CharacterSheetComponent[];
  rule?: CreationRoll | undefined;
  onChange: (rule: CreationRoll | undefined) => void;
}) {
  function update(patch: Partial<CreationRoll>) {
    if (rule) onChange({ ...rule, ...patch });
  }
  const calculated = fields.filter((field) => field.type === 'number' && !!field.formula && field.access?.read !== 'master');
  return <fieldset>
    <legend>Rolagem na criação</legend>
    <label><input type="checkbox" checked={!!rule} onChange={(event) => onChange(event.target.checked
      ? { field_key: fieldKey, quantity: 1, faces: 6, modifier: 0, attempts: 1 } : undefined)} /> Rolar este atributo na criação</label>
    {rule && <>
      <label>Tipo de dado da criação<select value={rule.faces} onChange={(event) => update({ faces: Number(event.target.value) })}>
        {diceFaces.map((faces) => <option key={faces} value={faces}>d{faces}</option>)}
      </select></label>
      <label>Quantidade de dados da criação<input type="number" min={1} max={20} value={rule.quantity}
        onChange={(event) => update({ quantity: Number(event.target.value) })} /></label>
      <label>Modificador fixo da criação<input type="number" min={-100} max={100} value={rule.modifier}
        onChange={(event) => update({ modifier: Number(event.target.value) })} /></label>
      <label>Dados da criação que entram no total<select value={rule.keep?.mode ?? 'all'} onChange={(event) => {
        const mode = event.target.value;
        update({ keep: mode === 'highest' || mode === 'lowest' ? { mode, count: rule.keep?.count ?? 1 } : undefined });
      }}>
        <option value="all">Todos</option><option value="highest">Maiores</option><option value="lowest">Menores</option>
      </select></label>
      {rule.keep && <label>Dados mantidos na criação<input type="number" min={1} max={rule.quantity} value={rule.keep.count}
        onChange={(event) => update({ keep: { mode: rule.keep!.mode, count: Number(event.target.value) } })} /></label>}
      <label>Limite de tentativas<input type="number" min={1} max={100} value={rule.attempts}
        onChange={(event) => update({ attempts: Number(event.target.value) })} /></label>
      <label>Atributo final da rolagem<select value={rule.result_key ?? ''} onChange={(event) => update({ result_key: event.target.value || undefined })}>
        <option value="">Este campo</option>
        {calculated.map(({ key, label }) => <option key={key} value={key}>{label} ({key})</option>)}
      </select></label>
      <p>Para aplicar bônus ou penalidades, escolha um atributo calculado cuja fórmula use a chave deste campo.</p>
      <label>Resultado mínimo<input type="number" step="any" value={rule.minimum ?? ''}
        onChange={(event) => update({ minimum: event.target.value === '' ? undefined : event.target.valueAsNumber })} /></label>
      <label>Resultado máximo<input type="number" step="any" value={rule.maximum ?? ''}
        onChange={(event) => update({ maximum: event.target.value === '' ? undefined : event.target.valueAsNumber })} /></label>
    </>}
  </fieldset>;
}
