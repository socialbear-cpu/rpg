import type { MissionKind, MissionRewardSnapshot, MissionRun, MissionState } from '@rpg/contracts/http/missions';

export const missionKinds: Record<MissionKind, string> = {
  main: 'Principal', side: 'Secundária', daily: 'Diária', weekly: 'Semanal (segunda-feira, UTC)', recurring: 'Recorrente', narrative: 'Narrativa',
};

const states: Record<MissionState, string> = {
  accepted: 'Aceita', in_progress: 'Em andamento', awaiting_review: 'Aguardando aprovação',
  completed: 'Concluída', failed: 'Falhou', cancelled: 'Cancelada', expired: 'Expirada',
};

function rewardDescription(snapshot: MissionRewardSnapshot) {
  return [
    snapshot.currency_amount > 0 && snapshot.currency_amount.toLocaleString('pt-BR') + ' ' + snapshot.currency_name,
    snapshot.xp_amount > 0 && snapshot.xp_amount + ' XP',
    snapshot.item_name && snapshot.quantity + ' × ' + snapshot.item_name,
    snapshot.ability_name,
  ].filter(Boolean).join(' · ');
}

export function MissionRunProgress({ run }: { run: MissionRun }) {
  return <>
    <p><strong>{states[run.state]}</strong>{run.deadline && ['accepted', 'in_progress'].includes(run.state)
      && ' · Até ' + new Date(run.deadline).toLocaleString('pt-BR')}</p>
    {run.state === 'awaiting_review' && run.reward_blocked && <p role="status">A recompensa aguarda uma nova tentativa do mestre.</p>}
    {run.reward_snapshot && run.state !== 'completed' && <p>Recompensa prevista · {rewardDescription(run.reward_snapshot)}</p>}
    {run.reward_grants?.length > 0 && <section aria-label="Recompensas entregues">
      <h4>Recompensas entregues</h4>
      <ul>{run.reward_grants.map(grant => <li key={grant.id}>
        <strong>{grant.character_name}</strong> · {rewardDescription(grant.snapshot)}{' · '}
        <time dateTime={grant.granted_at}>{new Date(grant.granted_at).toLocaleString('pt-BR')}</time>
      </li>)}</ul>
    </section>}
    {run.participants.length > 0 && <p>{run.participants.map(character => character.name).join(', ')}</p>}
    <ol>{run.objectives.map((objective, index) => <li key={index}>
      {objective.title} <strong>{objective.progress}/{objective.required}</strong>
    </li>)}</ol>
  </>;
}
