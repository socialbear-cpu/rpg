'use client';

import type { CharacterSheetComponent, SheetModifierDefinition } from '@rpg/contracts/http/sheets';
import { sheetModifiersAreValid } from '@rpg/contracts/sheet-expressions';
import { SheetFormulaInput } from './sheet-formula-input';

export function SheetModifierEditor({ fields, modifiers, onChange, onFormulaValidity }: {
  onFormulaValidity: (key: string, valid: boolean) => void;
  fields: readonly CharacterSheetComponent[];
  modifiers: SheetModifierDefinition[];
  onChange: (modifiers: SheetModifierDefinition[]) => void;
}) {
  const targets = fields.filter(field => field.type === 'number');
  const inputs = targets.filter(field => !field.formula);

  function patch(key: string, changes: Partial<SheetModifierDefinition>) {
    onChange(modifiers.map((modifier) => modifier.key === key ? { ...modifier, ...changes } : modifier));
  }

  return <div className="card sheet-topic-editor">
    {modifiers.map((modifier) => <fieldset key={modifier.key}>
      <legend>{modifier.label.trim() || 'Modificador'}</legend>
      <label>Nome do modificador<input maxLength={80} value={modifier.label}
        onChange={(event) => patch(modifier.key, { label: event.target.value })} /></label>
      <label>Atributo afetado<select
        value={targets.some(({ key }) => key === modifier.target_key) ? modifier.target_key : ''}
        onChange={(event) => patch(modifier.key, { target_key: event.target.value })}>
        <option value="" disabled>Selecione um atributo numérico</option>
        {targets.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {!modifier.formula && <label>Ajuste<input type="number" min={-1_000_000} max={1_000_000} step={1}
        value={Number.isFinite(modifier.amount) ? modifier.amount : ''}
        onChange={(event) => patch(modifier.key, { amount: event.target.valueAsNumber })} /></label>}
      <details open={!!modifier.formula}>
        <summary>Calcular ajuste por fórmula</summary>
        <p>A fórmula substitui o ajuste fixo. Para obter atributo + x/y, selecione o atributo acima e digite x/y.</p>
        <SheetFormulaInput baseOnly fields={inputs} value={modifier.formula} label="Fórmula do ajuste" placeholder="x / y"
          onChange={formula => patch(modifier.key, { formula, amount: formula ? 0 : modifier.amount })}
          onValidityChange={valid => onFormulaValidity(modifier.key, valid)}>
          {inputs.map(field => <p key={field.key}>{field.label} · <code>{field.key}</code></p>)}
        </SheetFormulaInput>
        {modifier.formula && !sheetModifiersAreValid(fields, [modifier]) &&
          <p role="alert">Confira o nome, o atributo e a fórmula. Use atributos numéricos de base e evite divisão por zero.</p>}
      </details>
      <p><code>modifier({modifier.key})</code></p>
      <button type="button" onClick={() => onChange(modifiers.filter(({ key }) => key !== modifier.key))}>
        Remover modificador
      </button>
    </fieldset>)}
    {!targets.length && <p>Adicione um atributo numérico para configurar modificadores.</p>}
    <button type="button" disabled={!targets.length || modifiers.length >= 20} onClick={() => onChange([...modifiers, {
      key: `mod_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Novo modificador', target_key: targets[0]!.key, amount: 1,
    }])}>Adicionar modificador</button>
  </div>;
}
