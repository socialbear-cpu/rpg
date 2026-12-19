'use client';

import type { RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';
import { useRef, useState } from 'react';
import { ApiError, authenticatedRequest, jsonRequest } from '../../api/client';
import { StatusNotice } from '../shell/status-notice';
import './room-encounter.css';

const labels = {
  start: 'Iniciar', pause: 'Pausar', resume: 'Retomar', end: 'Encerrar',
  add_participant: 'Adicionar', remove_participant: 'Remover',
};
const states = { active: 'Em andamento', paused: 'Pausado', ended: 'Encerrado' };

export function RoomEncounter({ systemId, roomId }: { systemId: string; roomId: string }) {
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/rooms/${encodeURIComponent(roomId)}/encounter`;
  const [state, setState] = useState<RoomEncounterState>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function run(command?: RoomEncounterCommand) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      setState(await (command
        ? jsonRequest<RoomEncounterState>(path, 'POST', command)
        : authenticatedRequest<RoomEncounterState>(path)));
    } catch (reason) {
      const gated = reason instanceof ApiError && [401, 403, 404].includes(reason.status);
      if (!command || gated) setState(undefined);
      setError(reason instanceof Error
        ? reason.message
        : 'Não foi possível carregar o encontro.');
      if (command && reason instanceof ApiError && reason.status === 409) {
        setState(await authenticatedRequest<RoomEncounterState>(path).catch(() => undefined));
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const encounter = state?.encounter;
  const managing = state?.can_manage && encounter && encounter.status !== 'ended';
  const transition = encounter?.status === 'paused' ? 'resume' : 'pause';
  const ref = encounter && { encounter_id: encounter.id, expected_revision: encounter.revision };

  return <details className="room-encounter" onToggle={event => { if (event.currentTarget.open) void run(); }}>
    <summary>Encontro</summary>
    <div className="room-encounter-content" aria-busy={busy}>
      <button className="button secondary" type="button" disabled={busy} onClick={() => void run()}>Atualizar encontro</button>
      <StatusNotice message={error} isError />
      {busy && <p role="status">Aguarde…</p>}
      {state && !encounter && <p>Nenhum encontro nesta sala.</p>}
      {encounter && <>
        <h3>{encounter.title}</h3>
        <p>{states[encounter.status]}</p>
        <h4>Participantes</h4>
        {encounter.participants.length ? <ul>{encounter.participants.map(person => <li key={person.character_id}>
          {person.character_name}
          {managing && ref && <button className="button secondary" type="button" disabled={busy}
            aria-label={`Remover ${person.character_name}`}
            onClick={() => void run({ action: 'remove_participant', ...ref, character_id: person.character_id })}>{labels.remove_participant}</button>}
        </li>)}</ul> : <p>Nenhum participante.</p>}
        {managing && ref && <>
          {(transition === 'pause' || state.room_open) && <button className="button secondary" type="button" disabled={busy}
            onClick={() => void run({ action: transition, ...ref })}>{labels[transition]}</button>}
          <button className="button secondary" type="button" disabled={busy} onClick={() => void run({ action: 'end', ...ref })}>{labels.end}</button>
          {state.candidates.length > 0 && <form onSubmit={event => {
            event.preventDefault();
            const characterId = new FormData(event.currentTarget).get('character_id');
            if (typeof characterId === 'string' && characterId) void run({ action: 'add_participant', ...ref, character_id: characterId });
          }}>
            <label>Personagem<select name="character_id" required disabled={busy}>
              {state.candidates.map(person => <option key={person.character_id} value={person.character_id}>{person.character_name}</option>)}
            </select></label>
            <button className="button secondary" type="submit" disabled={busy}>{labels.add_participant}</button>
          </form>}
        </>}
        <details>
          <summary>Histórico do encontro</summary>
          <ol>{encounter.history.map(event => <li key={event.revision}>
            {labels[event.action]}{event.character_name && ` · ${event.character_name}`} · <time dateTime={event.recorded_at}>
              {new Date(event.recorded_at).toLocaleString('pt-BR')}
            </time>
          </li>)}</ol>
        </details>
      </>}
      {state?.can_manage && state.room_open && (!encounter || encounter.status === 'ended') && <form onSubmit={event => {
        event.preventDefault();
        const title = new FormData(event.currentTarget).get('title');
        if (typeof title === 'string' && title.trim()) void run({ action: 'start', title });
      }}>
        <label>Nome do encontro<input name="title" required maxLength={80} disabled={busy} /></label>
        <button className="button" type="submit" disabled={busy}>{labels.start}</button>
      </form>}
    </div>
  </details>;
}
