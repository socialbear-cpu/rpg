import { useEffect, useState } from 'react';
import type { CreationGrant } from '@rpg/contracts/http/creation';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { getCatalogItem } from '../../api/store-administration';
import { RewardItemPicker } from '../system-events/event-rewards';
import { NamedChoices, NumberInput, replaceAt } from './sheet-rule-fields';

function ItemName({ systemId, id }: {systemId: string; id: string}) {
  const [name, setName] = useState('Carregando item…');
  useEffect(() => {
    let current = true;
    getCatalogItem(systemId, id).then(item => { if (current) setName(item.name); },
      () => { if (current) setName('Item indisponível'); });
    return () => { current = false; };
  }, [systemId, id]);
  return <strong>{name}</strong>;
}

export function CreationGrants({ definition, systemId, grants, onChange }: {
  definition: CharacterSheetDefinition; systemId: string; grants: CreationGrant | undefined;
  onChange: (value: CreationGrant | undefined) => void;
}) {
  const [picking, setPicking] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const items = grants?.items ?? [];
  function patch(changes: Partial<CreationGrant>) {
    const next = { ...grants, ...changes };
    onChange(next.items?.length || next.ability_keys?.length || next.effect_keys?.length ? next : undefined);
  }
  return <details onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>Recompensas iniciais ({items.length + (grants?.ability_keys?.length ?? 0) + (grants?.effect_keys?.length ?? 0)})</summary>
    {!!(definition.abilities?.length || grants?.ability_keys?.length) && <>
      <strong>Habilidades</strong><NamedChoices options={definition.abilities ?? []} selected={grants?.ability_keys}
        onChange={ability_keys => patch({ ability_keys })} />
    </>}
    {!!(definition.effects?.length || grants?.effect_keys?.length) && <>
      <strong>Condições</strong><NamedChoices options={definition.effects ?? []} selected={grants?.effect_keys}
        onChange={effect_keys => patch({ effect_keys })} />
    </>}
    {expanded && items.map((item, i) => <div className="sheet-rule-options" key={item.item_id}>
      <ItemName systemId={systemId} id={item.item_id} />
      <NumberInput label="Quantidade" min={1} max={1000} value={item.quantity}
        onChange={quantity => patch({ items: replaceAt(items, i, { ...item, quantity }) })} />
      <button type="button" onClick={() => patch({ items: replaceAt(items, i, undefined) })}>Remover item</button>
    </div>)}
    <button type="button" disabled={items.length >= 20} onClick={() => setPicking(true)}>Adicionar item</button>
    {picking && <RewardItemPicker systemId={systemId} onClose={() => setPicking(false)} onSelect={id => {
      const existing = items.findIndex(item => item.item_id === id);
      patch({ items: existing < 0 ? [...items, { item_id: id, quantity: 1 }]
        : replaceAt(items, existing, { item_id: id, quantity: Math.min(1000, items[existing]!.quantity + 1) }) });
      setPicking(false);
    }} />}
  </details>;
}
