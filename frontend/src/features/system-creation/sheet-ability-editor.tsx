'use client';

import type { CharacterSheetComponent, SheetAbilityDefinition, SheetActionDefinition } from '@rpg/contracts/http/sheets';
import { SheetPrerequisiteEditor } from './sheet-prerequisite-editor';

export function SheetAbilityEditor({ abilities, actions, fields, onChange }: {
  abilities: SheetAbilityDefinition[];
  actions: SheetActionDefinition[];
  fields: CharacterSheetComponent[];
  onChange: (abilities: SheetAbilityDefinition[]) => void;
}) {
  const available = new Set(actions.map(({ key }) => key));
  function patch(key: string, changes: Partial<SheetAbilityDefinition>) {
    onChange(abilities.map((ability) => ability.key === key ? { ...ability, ...changes } : ability));
  }

  return <details className="card">
    <summary>Habilidades da ficha</summary>
    <p>Uma ação vinculada exige pelo menos uma das habilidades que a incluem.</p>
    {abilities.map((ability) => <fieldset key={ability.key}>
      <legend>{ability.label.trim() || 'Habilidade'}</legend>
      <label>Nome da habilidade<input maxLength={80} value={ability.label}
        onChange={(event) => patch(ability.key, { label: event.target.value })} /></label>
      <label>Descrição da habilidade<textarea maxLength={500} value={ability.description ?? ''}
        onChange={(event) => patch(ability.key, { description: event.target.value || undefined })} /></label>
      <SheetPrerequisiteEditor fields={fields} rules={ability.prerequisites}
        onChange={(prerequisites) => patch(ability.key, { prerequisites })} />
      <label>Ações vinculadas<select multiple value={ability.action_keys}
        onChange={(event) => patch(ability.key, { action_keys: [...event.target.selectedOptions].map(({ value }) => value) })}>
        {actions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {(!ability.action_keys.length || ability.action_keys.some((key) => !available.has(key)))
        && <p role="alert">Vincule a habilidade a pelo menos uma ação da ficha e substitua ações removidas.</p>}
      <label><input type="checkbox" checked={!!ability.grant_on_creation}
        onChange={(event) => patch(ability.key, { grant_on_creation: event.target.checked })} />Conceder na criação</label>
      <button type="button" onClick={() => onChange(abilities.filter(({ key }) => key !== ability.key))}>Remover habilidade</button>
    </fieldset>)}
    {!actions.length && <p>Cadastre uma ação para criar uma habilidade.</p>}
    <button type="button" disabled={!actions.length || abilities.length >= 20} onClick={() => onChange([
      ...abilities,
      { key: `ability_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Nova habilidade', action_keys: [actions[0]!.key] },
    ])}>Adicionar habilidade</button>
  </details>;
}
