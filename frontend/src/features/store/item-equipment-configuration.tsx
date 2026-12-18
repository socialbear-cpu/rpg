'use client';

import { useEffect, useState } from 'react';
import type { ItemEquipmentConfiguration } from '@rpg/contracts/http/equipment';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { getCharacterSheet } from '../../api/sheets';
import { SheetPrerequisiteEditor } from '../system-creation/sheet-prerequisite-editor';

export function ItemEquipmentConfigurationEditor({ systemId, category, equipment, onChange }: {
  systemId: string;
  category: string | null;
  equipment?: ItemEquipmentConfiguration | null | undefined;
  onChange: (equipment: ItemEquipmentConfiguration | null) => void;
}) {
  const [definition, setDefinition] = useState<CharacterSheetDefinition | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void getCharacterSheet(systemId).then((response) => {
      if (!cancelled) setDefinition(response.definition);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [systemId]);

  const slots = definition?.equipment_slots ?? [];
  const fields = definition?.steps.flatMap(({ components }) => components) ?? [];
  const accepted = slots.filter(({ category_ids }) => !category_ids?.length || (!!category && category_ids.includes(category)));
  const selected = equipment?.slot_keys ?? [];

  return <fieldset>
    <legend>Configuração de equipamento</legend>
    {!definition && <p role={failed ? 'alert' : 'status'}>
      {failed ? 'Não foi possível consultar os slots publicados.' : 'Carregando slots publicados…'}
    </p>}
    {definition && !accepted.length && <p>Nenhum slot publicado aceita a categoria atual.</p>}
    {!equipment && accepted.length > 0 && <button type="button" onClick={() => onChange({ slot_keys: [accepted[0]!.key] })}>
      Configurar slots do item
    </button>}
    {equipment && <>
      <label>Slots que o item ocupa<select multiple disabled={!definition} value={selected}
        onChange={(event) => onChange({ ...equipment, slot_keys: [...event.target.selectedOptions].map(({ value }) => value) })}>
        {accepted.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        {selected.filter((key) => !accepted.some((slot) => slot.key === key)).map((key) =>
          <option key={key} value={key}>{slots.find((slot) => slot.key === key)?.label ?? key} (indisponível)</option>)}
      </select></label>
      <small>O item precisa de todos os slots selecionados ao mesmo tempo.</small>
      {definition && <SheetPrerequisiteEditor fields={fields} rules={equipment.prerequisites}
        onChange={(prerequisites) => onChange({ ...equipment, prerequisites })} />}
      <button type="button" onClick={() => onChange(null)}>Remover configuração de slots</button>
    </>}
  </fieldset>;
}
