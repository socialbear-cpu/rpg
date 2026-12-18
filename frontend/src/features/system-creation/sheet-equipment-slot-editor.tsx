'use client';

import { useEffect, useState } from 'react';
import type { SheetEquipmentSlot } from '@rpg/contracts/http/equipment';
import { getStoreCatalog, type StoreTaxonomy } from '../../api/store-administration';

export function SheetEquipmentSlotEditor({ systemId, slots, onChange }: {
  systemId: string;
  slots: SheetEquipmentSlot[];
  onChange: (slots: SheetEquipmentSlot[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<StoreTaxonomy[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getStoreCatalog(systemId, { page_size: 1 }).then(({ taxonomy }) => {
      if (cancelled) return;
      setCategories(taxonomy.filter(({ kind }) => kind === 'category'));
      setError(false);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [open, systemId]);

  function patch(key: string, changes: Partial<SheetEquipmentSlot>) {
    onChange(slots.map((slot) => slot.key === key ? { ...slot, ...changes } : slot));
  }

  return <details className="card" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Slots de equipamento</summary>
    {error && <p role="alert">Não foi possível carregar as categorias da loja.</p>}
    {slots.map((slot) => {
      const selected = slot.category_ids ?? [];
      return <fieldset key={slot.key}>
        <legend>{slot.label || 'Slot de equipamento'}</legend>
        <label>Nome do slot<input maxLength={80} value={slot.label}
          onChange={(event) => patch(slot.key, { label: event.target.value })} /></label>
        <label>Categorias aceitas<select multiple value={selected} disabled={error} onChange={(event) => {
          const ids = [...event.target.selectedOptions].map(({ value }) => value);
          patch(slot.key, { category_ids: ids.length ? ids : undefined });
        }}>
          {categories.filter(({ id, is_active }) => is_active || selected.includes(id)).map(({ id, name }) =>
            <option key={id} value={id}>{name}</option>)}
          {selected.filter((id) => !categories.some((entry) => entry.id === id)).map((id) =>
            <option key={id} value={id}>Categoria indisponível</option>)}
        </select></label>
        <small>Sem seleção, o slot aceita qualquer categoria.</small>
        <button type="button" onClick={() => onChange(slots.filter(({ key }) => key !== slot.key))}>Remover slot</button>
      </fieldset>;
    })}
    <button type="button" disabled={slots.length >= 20} onClick={() =>
      onChange([...slots, { key: `slot_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Novo slot' }])}>Adicionar slot</button>
  </details>;
}
