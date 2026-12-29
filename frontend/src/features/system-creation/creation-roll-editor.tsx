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
    creationReferencesAreValid({ steps: [{ components: fields }], creation: { rolls: [{ ...rule, dice_by_choice: undefined, result_key: field.key }] } })) : [];
  const missing = rule?.result_key && !calculated.some(field => field.key === rule.result_key);
  const bonuses = rule?.bonuses ?? [];
  const choices = fields.flatMap(field => field.type === 'single_select' && isCreationField(field)
    ? field.options.map(option => ({ field_key: field.key, option: option.value ?? option.label,
      label: field.label + ' · ' + option.label })) : []);
  const available = choices.filter(choice => !bonuses.some(b => b.field_key === choice.field_key && b.option === choice.option));
  return <fieldset className="sheet-rules" style={{ border: 0, padding: 0, margin: '1rem 0' }}>
    <legend>Rolagem na criação</legend>
    <label><input type="checkbox" style={{ width: 'auto', accentColor: '#ceb4ff' }} disabled={!!blocked && !rule} checked={!!rule} onChange={(event) => onChange(event.target.checked
      ? { field_key: fieldKey, quantity: 1, faces: 6, modifier: 0, attempts: 1 } : undefined)} /> Rolar este atributo na criação</label>
    {blocked && <p>{blocked}</p>}
    {!blocked && !rule && base.default_value !== undefined && <small>A rolagem substitui o valor inicial.</small>}
    {rule && <>
      {rule.dice_by_choice ? <>
        <p>O dado varia conforme {fields.find(f => f.key === rule.dice_by_choice?.field_key)?.label ?? 'a escolha'}. Configure os dados em Recursos da ficha.</p>
        <button type="button" onClick={() => update({ dice_by_choice: undefined })}>Usar um único dado</button>
      </> : <SheetDiceEditor roll={rule} onChange={update} />}
      <label>Rerolagens permitidas<input type="number" min={0} max={99} value={Number.isFinite(rule.attempts) ? rule.attempts - 1 : ''}
        onChange={(event) => update({ attempts: event.target.valueAsNumber + 1 })} /></label>
      <small>Use 0 para permitir apenas a rolagem inicial.</small>
      <fieldset>
        <legend>Bônus por escolha</legend>
        <small>O ajuste é somado ao próprio atributo. Use valores negativos para penalidades.</small>
        {bonuses.map((bonus, i) => {
          const choice = choices.find(item => item.field_key === bonus.field_key && item.option === bonus.option);
          return <div className="sheet-field-tools" key={JSON.stringify([bonus.field_key, bonus.option])}>
            <label>{choice?.label ?? 'Opção indisponível'}
              <input type="number" min={-100} max={100} step={1} value={Number.isFinite(bonus.amount) ? bonus.amount : ''}
                onChange={event => update({ bonuses: bonuses.map((b, j) => i === j ? { ...b, amount: event.target.valueAsNumber } : b) })} />
            </label>
            <button type="button" onClick={() => update({ bonuses: bonuses.length > 1 ? bonuses.filter((_, j) => j !== i) : undefined })}>Remover ajuste</button>
            {!choice && <p role="alert">Remova o ajuste ou restaure a opção.</p>}
          </div>;
        })}
        {!choices.length && <p>Adicione uma lista de opções editável na criação, como Origem.</p>}
        {available.length > 0 && bonuses.length < 20 && <label>Adicionar bônus por escolha
          <select value="" onChange={event => {
            if (!event.target.value) return;
            const { field_key, option } = available[Number(event.target.value)]!;
            update({ bonuses: [...bonuses, { field_key, option, amount: 1 }] });
          }}>
            <option value="">Escolha uma opção</option>
            {available.map((item, index) => <option key={index} value={index}>{item.label}</option>)}
          </select>
        </label>}
      </fieldset>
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
