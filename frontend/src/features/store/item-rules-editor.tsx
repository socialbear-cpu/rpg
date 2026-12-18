'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import type { ItemConsumable, ItemProperties, ItemRules } from '@rpg/contracts/http/item-rules';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { getCharacterSheet } from '../../api/sheets';
import { SheetPrerequisiteEditor } from '../system-creation/sheet-prerequisite-editor';

const measures = [
  ['weight', 'Peso'], ['capacity', 'Capacidade'], ['durability', 'Durabilidade'], ['uses', 'Quantidade de usos'],
] as const;

export function ItemRulesEditor({ systemId, consumable, rules, onChange, onCustomValidity }: {
  systemId: string;
  consumable: boolean;
  rules?: ItemRules | null | undefined;
  onChange: (rules: ItemRules) => void;
  onCustomValidity: (valid: boolean) => void;
}) {
  const [definition, setDefinition] = useState<CharacterSheetDefinition | null>(null);
  const [failed, setFailed] = useState(false);
  const [customInput, setCustomInput] = useState(() => rules?.properties?.custom
    ? JSON.stringify(rules.properties.custom, null, 2) : '');
  useEffect(() => {
    if (!consumable) return;
    let cancelled = false;
    void getCharacterSheet(systemId).then(({ definition }) => {
      if (!cancelled) setDefinition(definition);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [consumable, systemId]);

  const recipe = rules?.consumable;
  const properties = rules?.properties;
  const updateRecipe = (changes: Partial<ItemConsumable>) => onChange({ ...rules, consumable: { ...recipe, ...changes } });
  const updateProperties = (changes: Partial<ItemProperties>) => onChange({ ...rules, properties: { ...properties, ...changes } });
  const options = (entries: readonly { key: string; label: string }[], selected?: string) => <>
    {selected && !entries.some(({ key }) => key === selected) && <option value={selected}>{selected} (indisponível)</option>}
    {entries.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
  </>;
  const customChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const text = event.target.value;
    setCustomInput(text);
    try {
      const custom: unknown = text.trim() ? JSON.parse(text) : {};
      if (!custom || typeof custom !== 'object' || Array.isArray(custom)) throw Error();
      const entries = Object.entries(custom);
      if (entries.length > 20 || entries.some(([key, value]) => !/^[a-z][a-z0-9_]{0,39}$/.test(key)
        || !(typeof value === 'boolean' || (typeof value === 'number' && Math.abs(value) <= 1_000_000)
          || (typeof value === 'string' && [...value].length <= 500)))) throw Error();
      const valid = Object.fromEntries(entries);
      onCustomValidity(true);
      updateProperties({ custom: entries.length ? valid : undefined });
    } catch {
      onCustomValidity(false);
    }
  };

  return <>
    <details>
      <summary>Propriedades do item</summary>
      {measures.map(([key, label]) => <label key={key}>{label}<input type="number" min={key === 'uses' ? 1 : 0}
        max={1_000_000} step={key === 'weight' || key === 'capacity' ? 'any' : 1} value={properties?.[key] ?? ''}
        onChange={(event) => updateProperties({ [key]: event.target.value === '' ? undefined : event.target.valueAsNumber })} /></label>)}
      <label>Dados personalizados (JSON)<textarea value={customInput} maxLength={12000} onChange={customChange} /></label>
      <small>Use chaves como material e valores de texto, número ou verdadeiro/falso.</small>
    </details>
    {consumable && <fieldset>
      <legend>Regra de consumo</legend>
      {!definition && <p role={failed ? 'alert' : 'status'}>{failed ? 'Ficha publicada indisponível.' : 'Carregando ficha publicada…'}</p>}
      {!recipe && definition && <button type="button" onClick={() => updateRecipe({})}>Configurar consumo</button>}
      {recipe && definition && <>
        <label>Recurso recuperado<select value={recipe.recover?.resource_key ?? ''} onChange={(event) => {
          const key = event.target.value;
          updateRecipe({ recover: key ? { resource_key: key, amount: recipe.recover?.amount ?? 1 } : undefined });
        }}><option value="">Sem recuperação</option>{options(definition.resources ?? [], recipe.recover?.resource_key)}</select></label>
        {recipe.recover && <label>Quantidade recuperada<input type="number" min={1} max={1_000_000}
          value={recipe.recover.amount || ''} onChange={(event) => {
            updateRecipe({ recover: { resource_key: recipe.recover!.resource_key, amount: event.target.valueAsNumber || 0 } });
          }} /></label>}
        {([['apply_conditions', 'Condições aplicadas'], ['remove_conditions', 'Condições removidas']] as const).map(([field, label]) =>
          <label key={field}>{label}<select multiple value={recipe[field] ?? []} onChange={(event) => {
            updateRecipe({ [field]: [...event.target.selectedOptions].map(({ value }) => value) });
          }}>
            {(definition.effects ?? []).map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            {recipe[field]?.filter((key) => !definition.effects?.some((effect) => effect.key === key))
              .map((key) => <option key={key} value={key}>{key} (indisponível)</option>)}
          </select></label>)}
        <label>Ação executada<select value={recipe.action_key ?? ''}
          onChange={(event) => updateRecipe({ action_key: event.target.value || undefined })}>
          <option value="">Sem ação</option>{options((definition.actions ?? []).filter(({ requires_target }) => !requires_target), recipe.action_key)}
        </select></label>
        <label>Habilidade temporária<select value={recipe.grant_ability?.key ?? ''} onChange={(event) => {
          const key = event.target.value;
          updateRecipe({ grant_ability: key ? { key, duration_minutes: recipe.grant_ability?.duration_minutes ?? 1 } : undefined });
        }}><option value="">Sem habilidade</option>{options(definition.abilities ?? [], recipe.grant_ability?.key)}</select></label>
        {recipe.grant_ability && <label>Duração em minutos<input type="number" min={1} max={1440}
          value={recipe.grant_ability.duration_minutes || ''} onChange={(event) => {
            updateRecipe({ grant_ability: { key: recipe.grant_ability!.key, duration_minutes: event.target.valueAsNumber || 0 } });
          }} /></label>}
        <SheetPrerequisiteEditor fields={definition.steps.flatMap(({ components }) => components)} rules={recipe.prerequisites}
          onChange={(prerequisites) => updateRecipe({ prerequisites })} />
      </>}
      {recipe && <button type="button" onClick={() => onChange({ ...rules, consumable: undefined })}>Remover regra de consumo</button>}
    </fieldset>}
  </>;
}
