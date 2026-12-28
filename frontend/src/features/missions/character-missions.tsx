'use client';

import { useCallback } from 'react';
import { acceptMission, readCharacterMissions } from '../../api/missions';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { missionKinds, MissionRunProgress } from './mission-progress';

export function CharacterMissions({ systemId, characterId, missionId }: { systemId: string; characterId: string; missionId?: string }) {
  const load = useCallback(() => readCharacterMissions(systemId, characterId), [systemId, characterId]);
  const { data, busy, loading, error, mutationError, refresh, mutate } = useAdministrativeResource(load, characterId);
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const missions = data?.missions.filter(mission => !missionId || mission.id === missionId) ?? [];
  return <section aria-label="Missões do personagem">
    <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
    {data && !error && <>
      <button type="button" className="button secondary" disabled={busy || loading} onClick={refresh}>Atualizar missões</button>
      {!missions.length && <p>Nenhuma missão disponível.</p>}
      {missions.map(mission => {
        const runs = data.runs.filter(run => run.mission_id === mission.id);
        const latest = runs[0];
        const canAccept = mission.active && mission.visibility === 'members' && (!mission.deadline || Date.parse(mission.deadline) > Date.now())
          && (!latest || (mission.kind === 'daily' && latest.period !== new Date().toISOString().slice(0, 10))
            || (mission.kind === 'weekly' && latest.period !== monday.toISOString().slice(0,10))
            || (mission.kind === 'recurring' && ['completed','failed','cancelled','expired'].includes(latest.state)));
        return <article className="character-record-field" key={mission.id}>
          <h3>{mission.title}</h3>
          <p>{missionKinds[mission.kind]} · {mission.participation === 'collective' ? 'Coletiva' : 'Individual'}</p>
          {mission.image_url?.startsWith('https://') && <img src={mission.image_url} alt="" width={120} loading="lazy" />}
          {mission.description && <p>{mission.description}</p>}
          {Boolean(mission.minimum_level) && <p>Nível mínimo {mission.minimum_level}</p>}
          {mission.location_name && <p>{mission.location_name}</p>}
          {mission.require_locality && <p>O progresso exige chegar ao chat da missão.</p>}
          {mission.session_name && <p>Sessão · {mission.session_name}</p>}
          {mission.npc_name && <p>{mission.npc_name}</p>}
          {latest ? <MissionRunProgress run={latest} /> : <ol>{mission.objectives.map((objective, index) => <li key={index}>{objective.title}</li>)}</ol>}
          {runs.length > 1 && <details><summary>Participações anteriores</summary>{runs.slice(1).map(run => <section key={run.id}>
            <time dateTime={run.accepted_at}>{new Date(run.accepted_at).toLocaleString('pt-BR')}</time>
            <MissionRunProgress run={run} />
          </section>)}</details>}
          {canAccept && <button type="button" className="button primary" disabled={busy || loading}
            onClick={() => void mutate(() => acceptMission(systemId, characterId, mission.id))}>Aceitar missão</button>}
        </article>;
      })}
    </>}
  </section>;
}
