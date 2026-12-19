import type { MissionKind, MissionRun, MissionState } from '@rpg/contracts/http/missions';

export const missionKinds: Record<MissionKind, string> = {
  main: 'Principal', side: 'Secundária', daily: 'Diária', recurring: 'Recorrente', narrative: 'Narrativa',
};

const states: Record<MissionState, string> = {
  accepted: 'Aceita', in_progress: 'Em andamento', awaiting_review: 'Aguardando aprovação',
  completed: 'Concluída', failed: 'Falhou', cancelled: 'Cancelada', expired: 'Expirada',
};

export function MissionRunProgress({ run }: { run: MissionRun }) {
  return <>
    <p><strong>{states[run.state]}</strong>{run.deadline && ['accepted', 'in_progress'].includes(run.state)
      && ' · Até ' + new Date(run.deadline).toLocaleString('pt-BR')}</p>
    {run.participants.length > 0 && <p>{run.participants.map(character => character.name).join(', ')}</p>}
    <ol>{run.objectives.map((objective, index) => <li key={index}>
      {objective.title} <strong>{objective.progress}/{objective.required}</strong>
    </li>)}</ol>
  </>;
}
