'use client';

import type { EquipmentBonuses } from '@rpg/contracts/http/equipment';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';

export function EquipmentBonusesEditor({ definition, bonuses, onChange }: {
  definition: CharacterSheetDefinition;
  bonuses: EquipmentBonuses;
  onChange: (changes: Partial<EquipmentBonuses>) => void;
}) {
  const modifiers = bonuses.modifiers ?? [];
  const fields = definition.steps.flatMap(({ components }) => components).filter((field) =>
    field.type === 'number' && !field.formula && field.access?.read !== 'master');
  const available = fields.find(({ key }) => !modifiers.some(({ target_key }) => target_key === key));
  return <details>
    <summary>Bônus do equipamento</summary>
    {modifiers.map(({ target_key, amount }, index) => <fieldset key={index}>
      <legend>Modificador</legend>
      <label>Atributo modificado<select value={target_key} onChange={(event) =>
        onChange({ modifiers: modifiers.map((entry, position) => position === index ? { ...entry, target_key: event.target.value } : entry) })}>
        {!fields.some(({ key }) => key === target_key) && <option value={target_key}>Atributo indisponível</option>}
        {fields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Valor do modificador<input type="number" min={-1_000_000} max={1_000_000} value={Number.isFinite(amount) ? amount : ''}
        onChange={(event) => onChange({ modifiers: modifiers.map((entry, position) =>
          position === index ? { ...entry, amount: event.target.valueAsNumber } : entry) })} /></label>
      <button type="button" onClick={() => {
        const next = modifiers.filter((_, position) => position !== index);
        onChange({ modifiers: next.length ? next : undefined });
      }}>Remover modificador</button>
    </fieldset>)}
    <button type="button" disabled={!available || modifiers.length >= 20}
      onClick={() => available && onChange({ modifiers: [...modifiers, { target_key: available.key, amount: 1 }] })}>
      Adicionar modificador
    </button>
    {([['ability_keys', 'Habilidades concedidas', definition.abilities], ['effect_keys', 'Efeitos enquanto equipado', definition.effects]] as const)
      .map(([key, label, options]) => <label key={key}>{label}
        <select multiple value={bonuses[key] ?? []} onChange={(event) => {
          const selected = [...event.target.selectedOptions].map(({ value }) => value);
          onChange({ [key]: selected.length ? selected : undefined });
        }}>
          {options?.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          {bonuses[key]?.filter((id) => !options?.some(({ key }) => key === id)).map((id) =>
            <option key={id} value={id}>Indisponível</option>)}
        </select>
      </label>)}
  </details>;
}
