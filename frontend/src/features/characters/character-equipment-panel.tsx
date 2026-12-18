'use client';

import { useEffect, useState } from 'react';
import type { CharacterEquipment, EquipmentEligibility } from '@rpg/contracts/http/equipment';
import { getCharacterEquipment } from '../../api/inventory';

const eligibilityLabels: Record<EquipmentEligibility, string> = {
  eligible: 'Compatível',
  not_configured: 'Slots ainda não configurados',
  slot_unavailable: 'Slot indisponível nesta ficha',
  category_mismatch: 'Categoria incompatível',
  prerequisite_unmet: 'Pré-requisitos pendentes',
  archived: 'Item arquivado',
};

export function CharacterEquipmentPanel({ systemId, characterId, refreshing }: {
  systemId: string;
  characterId: string;
  refreshing: boolean;
}) {
  const [equipment, setEquipment] = useState<CharacterEquipment | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (refreshing) return;
    const controller = new AbortController();
    void getCharacterEquipment(systemId, characterId, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setEquipment(data);
      setFailed(false);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [systemId, characterId, refreshing, attempt]);
  const slotLabels = new Map(equipment?.slots.map(({ key, label }) => [key, label]));

  return <section className="character-record-sheet-section" aria-label="Slots de equipamento">
    <h2>Slots de equipamento</h2>
    {failed ? <>
      <p role="alert">Não foi possível verificar os equipamentos.</p>
      <button type="button" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button>
    </> : !equipment ? <p role="status">Verificando equipamentos…</p> : <>
      <ul aria-label="Slots da ficha">{equipment.slots.map(({ key, label }) => <li key={key}>{label}</li>)}</ul>
      {equipment.candidates.length === 0 ? <p>Nenhum equipamento no inventário.</p>
        : <ul aria-label="Compatibilidade dos equipamentos">{equipment.candidates.map((item) => <li key={item.stack_id}>
          <strong>{item.item_name}</strong> · {eligibilityLabels[item.eligibility]}
          {item.slot_keys.some((key) => slotLabels.has(key)) && <p>Slots {item.slot_keys.flatMap((key) => slotLabels.get(key) ?? []).join(', ')}</p>}
        </li>)}</ul>}
    </>}
  </section>;
}
