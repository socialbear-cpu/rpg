'use client';

import { useEffect, useRef, useState } from 'react';
import { claimCharacterMilestone, getCharacterMilestones, type CharacterMilestones, type SheetMilestone } from '../../api/progression';

const statusLabels = { locked: 'Bloqueado', available: 'Disponível', pending: 'Em análise', granted: 'Concedido', rejected: 'Recusado' };

export function CharacterMilestonePanel({ systemId, characterId, milestones, refreshing, onChange }: {
  systemId: string;
  characterId: string;
  milestones: SheetMilestone[];
  refreshing: boolean;
  onChange: () => void;
}) {
  const [listing, setListing] = useState<CharacterMilestones | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  useEffect(() => {
    if (refreshing) return;
    const controller = new AbortController();
    void getCharacterMilestones(systemId, characterId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setListing(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Não foi possível consultar os marcos.');
    });
    return () => controller.abort();
  }, [systemId, characterId, refreshing]);

  async function claim(key: string, choice: string) {
    if (writing.current || !choice) return;
    writing.current = true;
    setBusy(true);
    setError('');
    try {
      await claimCharacterMilestone(systemId, characterId, key, choice);
      onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível registrar a escolha.');
    } finally {
      setBusy(false);
      writing.current = false;
    }
  }

  return <section aria-label="Marcos de evolução">
    <h2>Marcos de evolução</h2>
    {error && <p role="alert">{error}</p>}
    {!listing && !error && <p role="status">Carregando marcos…</p>}
    {listing?.entries.map(({ key, status, choice_key }) => {
      const milestone = milestones.find((item) => item.key === key);
      if (!milestone) return null;
      const selected = milestone.choices.find((item) => item.key === choice_key);
      return <fieldset key={key} disabled={busy || refreshing}>
        <legend>{milestone.label}</legend>
        <p>{statusLabels[status]}{milestone.level ? ` · Nível ${milestone.level}` : ' · Marco narrativo'}</p>
        {selected && <p>{selected.label}</p>}
        {status === 'available' && <form onSubmit={(event) => {
          event.preventDefault();
          void claim(key, String(new FormData(event.currentTarget).get('choice') ?? ''));
        }}>
          <label>Escolha para {milestone.label}<select name="choice" required defaultValue="">
            <option value="">Selecione uma recompensa</option>
            {milestone.choices.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select></label>
          <button type="submit">{milestone.level && !milestone.requires_approval ? 'Confirmar escolha' : 'Solicitar aprovação'}</button>
        </form>}
      </fieldset>;
    })}
  </section>;
}
