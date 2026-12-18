'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterEquipment, EquipmentChange, EquipmentEligibility } from '@rpg/contracts/http/equipment';
import { changeCharacterEquipment, getCharacterEquipment } from '../../api/inventory';
import { ApiError } from '../../api/client';

const eligibilityLabels: Record<EquipmentEligibility, string> = {
  eligible: 'Compatível',
  not_configured: 'Slots ainda não configurados',
  slot_unavailable: 'Slot indisponível nesta ficha',
  slot_occupied: 'Slot ocupado',
  category_mismatch: 'Categoria incompatível',
  prerequisite_unmet: 'Pré-requisitos pendentes',
  archived: 'Item arquivado',
};

export function useCharacterEquipment(systemId: string, characterId: string, refreshing: boolean, enabled = true) {
  const [equipment, setEquipment] = useState<CharacterEquipment | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (refreshing || !enabled) return;
    const controller = new AbortController();
    void getCharacterEquipment(systemId, characterId, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setEquipment(data);
      setFailed(false);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [systemId, characterId, refreshing, attempt, enabled]);
  return { equipment, failed, reload: () => setAttempt((value) => value + 1) };
}

export function CharacterEquipmentPanel({ systemId, characterId, refreshing, onRefresh }: {
  systemId: string;
  characterId: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { equipment, failed, reload } = useCharacterEquipment(systemId, characterId, refreshing);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const receipt = useRef<EquipmentChange | null>(null);
  const [error, setError] = useState('');
  const slotLabels = new Map(equipment?.slots.map(({ key, label }) => [key, label]));
  const equipped = new Map(equipment?.equipped?.map((entry) => [entry.stack_id, entry]));
  const wornBySlot = new Map(equipment?.equipped?.flatMap((entry) => entry.slot_keys.map((key) => [key, entry.stack_id] as const)));

  async function change(stack_id: string, equipped: boolean) {
    if (pending.current || refreshing) return;
    pending.current = true;
    setBusy(true);
    setError('');
    const previous = receipt.current;
    const input = previous?.stack_id === stack_id && previous.equipped === equipped
      ? previous : { request_id: crypto.randomUUID(), stack_id, equipped };
    receipt.current = input;
    try {
      await changeCharacterEquipment(systemId, characterId, input);
      receipt.current = null;
      onRefresh();
      reload();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) receipt.current = null;
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível alterar o equipamento.');
      reload();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <section className="character-record-sheet-section" aria-label="Slots de equipamento">
    <h2>Slots de equipamento</h2>
    {failed ? <>
      <p role="alert">Não foi possível verificar os equipamentos.</p>
      <button type="button" onClick={reload}>Tentar novamente</button>
    </> : !equipment ? <p role="status">Verificando equipamentos…</p> : <>
      {error && <p role="alert">{error}</p>}
      <ul aria-label="Slots da ficha">{equipment.slots.map(({ key, label }) => <li key={key}>
        {label}{wornBySlot.has(key) && <> · {equipment.candidates.find(({ stack_id }) => stack_id === wornBySlot.get(key))?.item_name}</>}
      </li>)}</ul>
      {!!equipment.active_sets?.length && <p>Conjuntos ativos {equipment.active_sets.join(', ')}</p>}
      {equipment.candidates.length === 0 ? <p>Nenhum equipamento no inventário.</p>
        : <ul aria-label="Compatibilidade dos equipamentos">{equipment.candidates.map((item) => {
          const worn = equipped.get(item.stack_id);
          const slots = worn?.slot_keys ?? item.slot_keys;
          return <li key={item.stack_id}>
            <strong>{item.item_name}</strong> · {worn ? 'Equipado' : eligibilityLabels[item.eligibility]}
            {slots.some((key) => slotLabels.has(key)) && <p>Slots {slots.flatMap((key) => slotLabels.get(key) ?? []).join(', ')}</p>}
            {(worn || item.eligibility === 'eligible') && <button type="button" disabled={busy || refreshing}
              onClick={() => void change(item.stack_id, !worn)}>{worn ? 'Desequipar' : 'Equipar'} {item.item_name}</button>}
          </li>;
        })}</ul>}
    </>}
  </section>;
}
