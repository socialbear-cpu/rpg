'use client';

import type { CreationRoll } from '@rpg/contracts/http/creation';
import type { CharacterSheetComponent } from '@rpg/contracts/http/sheets';
import { creationReferencesAreValid, isCreationField } from '@rpg/contracts/sheet-creation';
import { SheetDiceEditor } from './sheet-dice-editor';

export function CreationRollEditor({ fieldKey, fields, conflict, rule, onChange }: {
  fieldKey: string;
  conflict?: string | undefined;
  fields: CharacterSheetComponent[];
  rule?: CreationRoll | undefined;
  onChange: (rule: CreationRoll | undefined) => void;
}) {
  function update(patch: Partial<CreationRoll>) {
    if (rule) onChange({ ...rule, ...patch });
  }
  const base = fields.find(field => field.key === fieldKey)!;
  const blocked = !isCreationField(base) ? 'Use um número sem fórmula, visível e editável pelo jogador na criação.' : conflict;
  const calculated = rule && !blocked ? fields.filter(field => field.type === 'number' && field.formula &&
    creationReferencesAreValid({ steps: [{ components: fields }], creation: { rolls: [{ ...rule, result_key: field.key }] } })) : [];
  const missing = rule?.result_key && !calculated.some(field => field.key === rule.result_key);
  return <fieldset className="sheet-rules">
    <legend>Rolagem na criação</legend>
    <label><input type="checkbox" disabled={!!blocked && !rule} checked={!!rule} onChange={(event) => onChange(event.target.checked
      ? { field_key: fieldKey, quantity: 1, faces: 6, modifier: 0, attempts: 1 } : undefined)} /> Rolar este atributo na criação</label>
    {blocked && <p>{blocked}</p>}
    {!blocked && !rule && base.default_value !== undefined && <small>A rolagem substitui o valor inicial.</small>}
    {rule && <>
      <SheetDiceEditor roll={rule} onChange={update} />
      <label>Rerolagens permitidas<input type="number" min={0} max={99} value={Number.isFinite(rule.attempts) ? rule.attempts - 1 : ''}
        onChange={(event) => update({ attempts: event.target.valueAsNumber + 1 })} /></label>
      <small>Use 0 para permitir apenas a rolagem inicial.</small>
      {(calculated.length > 0 || missing) && <label>Atributo final da rolagem<select value={rule.result_key ?? ''} onChange={(event) => update({ result_key: event.target.value || undefined })}>
        <option value="">{base.label}</option>
        {missing && <option value={rule.result_key}>Fórmula indisponível</option>}
        {calculated.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select></label>}
      {missing && <p role="alert">Escolha o próprio atributo ou uma fórmula que use este valor na criação.</p>}
      <label>Resultado mínimo<input type="number" step="any" value={rule.minimum ?? ''}
        onChange={(event) => update({ minimum: event.target.value === '' ? undefined : event.target.valueAsNumber })} /></label>
      <label>Resultado máximo<input type="number" step="any" value={rule.maximum ?? ''}
        onChange={(event) => update({ maximum: event.target.value === '' ? undefined : event.target.valueAsNumber })} /></label>
    </>}
  </fieldset>;
}
