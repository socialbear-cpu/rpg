'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterAbilities, SheetAbilityDefinition } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { getCharacterAbilities, setCharacterAbility } from '../../api/sheets';

export function AdministrativeAbilities({ systemId, characterId, catalog }: {
  systemId: string;
  characterId: string;
  catalog: SheetAbilityDefinition[];
}) {
  const [state, setState] = useState<CharacterAbilities | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    void getCharacterAbilities(systemId, characterId, controller.signal).then((response) => {
      if (!controller.signal.aborted) setState(response);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Não foi possível carregar as habilidades.');
    });
    return () => controller.abort();
  }, [systemId, characterId, attempt]);

  async function update(key: string, granted: boolean) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      setState(await setCharacterAbility(systemId, characterId, key, { granted }));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível atualizar a habilidade.');
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  return <section aria-label="Habilidades do personagem" aria-busy={busy}>
    <h3>Habilidades do personagem</h3>
    {error && <p role="alert">{error}</p>}
    {!state && !error && <p role="status">Carregando habilidades…</p>}
    {!state && error && <button type="button" onClick={() => { setError(''); setAttempt((value) => value + 1); }}>Tentar novamente</button>}
    {state?.can_manage && <ul>{state.abilities.map((entry) => {
      const ability = catalog.find(({ key }) => key === entry.key);
      if (!ability) return null;
      return <li key={entry.key}>
        <strong>{ability.label}</strong> · {entry.manual ? 'Concessão do mestre' : entry.active ? 'Concedida por outra origem' : 'Indisponível'}
        {entry.active && entry.eligible === false && <span> · Pré-requisitos pendentes</span>}
        {ability.description && <p>{ability.description}</p>}
        <button type="button" disabled={busy} onClick={() => void update(entry.key, !entry.manual)}>
          {entry.manual ? 'Revogar' : 'Conceder'} {ability.label}
        </button>
      </li>;
    })}</ul>}
  </section>;
}
