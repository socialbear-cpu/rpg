'use client';

import type { RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';
import { useEffect, useRef, useState } from 'react';
import { ApiError, authenticatedRequest, jsonRequest } from '../../api/client';
import { subscribeRoomReconnect } from '../chats/room-reconnect';
import { StatusNotice } from '../shell/status-notice';
import { useSystemModule } from '../system-management/system-modules-context';
import { EncounterEntities } from './encounter-entities';
import './room-encounter.css';

const labels = {
  start: 'Iniciar', pause: 'Pausar', resume: 'Retomar', end: 'Encerrar',
  add_participant: 'Adicionar', remove_participant: 'Remover',
  configure_combat: 'Configurar combate', set_initiative: 'Definir iniciativa',
  move_participant: 'Reordenar', advance_combat: 'Avançar',
  spawn_entities: 'Adicionar entidades', duplicate_entity: 'Duplicar entidade',
  update_entity: 'Editar entidade', archive_entity: 'Arquivar entidade',
};
const states = { active: 'Em andamento', paused: 'Pausado', ended: 'Encerrado' };
const formats = [
  ['free', 'none', 'Livre'], ['rounds', 'none', 'Rodadas'], ['turns', 'none', 'Turnos sem iniciativa'],
  ['turns', 'fixed', 'Iniciativa fixa'], ['turns', 'variable', 'Iniciativa variável'],
] as const;

export function RoomEncounter(props: { systemId: string; roomId: string }) {
  const enabled = useSystemModule('combat');
  return enabled ? <ActiveRoomEncounter {...props} /> : null;
}

function ActiveRoomEncounter({ systemId, roomId }: { systemId: string; roomId: string }) {
  const npcsEnabled = useSystemModule('npcs');
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/rooms/${encodeURIComponent(roomId)}/encounter`;
  const [state, setState] = useState<RoomEncounterState>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const pending = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    if (!open) return;
    let running = false;
    let live = true;
    async function sync() {
      if (running || pending.current || document.visibilityState === 'hidden') return;
      running = true;
      const version = generation.current;
      try {
        const value = await authenticatedRequest<RoomEncounterState>(path);
        if (live && version === generation.current) setState(value);
      } catch (reason) {
        if (live && version === generation.current && reason instanceof ApiError && [401, 403, 404].includes(reason.status)) setState(undefined);
      } finally { running = false; }
    }
    const timer = window.setInterval(sync, 5000);
    const disconnect = subscribeRoomReconnect(sync, () => {});
    return () => { live = false; clearInterval(timer); disconnect(); };
  }, [open, path]);

  async function run(command?: RoomEncounterCommand) {
    if (pending.current) return false;
    pending.current = true;
    generation.current++;
    setBusy(true);
    setError(null);
    try {
      setState(await (command
        ? jsonRequest<RoomEncounterState>(path, 'POST', command)
        : authenticatedRequest<RoomEncounterState>(path)));
      return true;
    } catch (reason) {
      const gated = reason instanceof ApiError && [401, 403, 404].includes(reason.status);
      if (!command || gated) setState(undefined);
      setError(reason instanceof Error
        ? reason.message
        : 'Não foi possível carregar o encontro.');
      if (command && reason instanceof ApiError && reason.status === 409) {
        setState(await authenticatedRequest<RoomEncounterState>(path).catch(() => undefined));
      }
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const encounter = state?.encounter;
  const managing = state?.can_manage && encounter && encounter.status !== 'ended';
  const transition = encounter?.status === 'paused' ? 'resume' : 'pause';
  const ref = encounter && { encounter_id: encounter.id, expected_revision: encounter.revision };
  const combat = encounter?.combat;
  const canAdjust = managing && ref && state.room_open && combat;
  const active = encounter?.participants.find(person => person.character_id === combat?.active_character_id);
  const activeName = active?.character_name ?? encounter?.entities?.find(entity => entity.id === encounter.active_entity)?.name;

  return <details className="room-encounter" onToggle={event => {
    setOpen(event.currentTarget.open);
    if (event.currentTarget.open) void run();
  }}>
    <summary>Encontro</summary>
    <div className="room-encounter-content" aria-busy={busy}>
      <button className="button secondary" type="button" disabled={busy} onClick={() => void run()}>Atualizar encontro</button>
      <StatusNotice message={error} isError />
      {busy && <p role="status">Aguarde…</p>}
      {state && !encounter && <p>Nenhum encontro nesta sala.</p>}
      {encounter && <>
        <h3>{encounter.title}</h3>
        <p>{states[encounter.status]}</p>
        {combat && <p aria-live="polite">
          Rodada {combat.round}{combat.turn > 0 && ` · Turno ${combat.turn}`}{activeName && ` · ${activeName}`}
        </p>}
        {canAdjust && combat.round === 0 && <label>Modo de combate<select disabled={busy}
          value={formats.findIndex(([mode, initiative]) => mode === combat.mode && initiative === combat.initiative)}
          onChange={event => {
            const format = formats[Number(event.target.value)];
            if (format) void run({ action: 'configure_combat', ...ref, mode: format[0], initiative: format[1] });
          }}>
          {formats.map(([, , title], index) => <option key={title} value={index}>{title}</option>)}
        </select></label>}
        {canAdjust && encounter.status === 'active' && <button className="button secondary" type="button" disabled={busy}
          onClick={() => void run({ action: 'advance_combat', ...ref, request_id: crypto.randomUUID() })}>
          {combat.mode === 'turns' ? 'Avançar turno' : 'Avançar rodada'}
        </button>}
        <h4>Participantes</h4>
        {encounter.participants.length ? <ul>{encounter.participants.map((person, index) => <li key={person.character_id}>
          {person.character_name}
          {canAdjust && combat.mode === 'turns' && <>
            {combat.initiative !== 'none' && <input aria-label={`Iniciativa de ${person.character_name}`} type="number"
              key={person.initiative ?? 'none'} min={-9999} max={9999} step={1} defaultValue={person.initiative ?? ''}
              disabled={busy || (combat.initiative === 'fixed' && combat.round > 0)} onBlur={event => {
                const field = event.currentTarget;
                const score = field.value ? field.valueAsNumber : null;
                if (field.validity.valid && score !== (person.initiative ?? null)) {
                  void run({ action: 'set_initiative', ...ref, character_id: person.character_id, score });
                }
              }} />}
            {index > 0 && (combat.initiative === 'none' || encounter.participants[index - 1]?.initiative === person.initiative) &&
              <button type="button" disabled={busy} aria-label={`Subir ${person.character_name}`}
                onClick={() => void run({ action: 'move_participant', ...ref, character_id: person.character_id, direction: 'up' })}>↑</button>}
          </>}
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
        {npcsEnabled && <EncounterEntities systemId={systemId} key={encounter.id} encounter={encounter} models={state.entity_models} roomOpen={state.room_open} busy={busy} run={run} />}
        <details>
          <summary>Histórico do encontro</summary>
          <ol>{encounter.history.map(event => <li key={event.revision}>
            {labels[event.action]}{event.round ? ` · Rodada ${event.round}` : ''}{event.character_name && ` · ${event.character_name}`} · <time dateTime={event.recorded_at}>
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
