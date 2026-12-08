'use client';

import { useCallback } from 'react';
import { getGameSystemCoverUrl, type GameSystem } from '../../api';
import { getAdministrativeOverview } from '../../api/system-administration';
import { administrativeActionLabel } from './administrative-labels';
import type { ManagementCategory } from './management-sections';
import { ManagementState } from './management-state';
import { SystemDetailsEditor } from './system-details-editor';
import { useAdministrativeResource } from './use-administrative-resource';

const pendingLabels = new Map([
  ['description', 'Adicione uma descrição ao sistema.'],
  ['cover_image', 'Escolha uma imagem de capa.'],
  ['locations', 'Cadastre uma localidade.'],
  ['events', 'Agende um evento.'],
]);
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

type Props = {
  system: GameSystem;
  onSaved: (system: GameSystem) => void;
  onNavigate: (section: ManagementCategory) => void;
};

export function AdministrativeOverviewSection({ system, onSaved, onNavigate }: Props) {
  const load = useCallback(() => getAdministrativeOverview(system.id), [system.id]);
  const { data, loading, error, refresh } = useAdministrativeResource(load);
  const cover = getGameSystemCoverUrl(system.cover_image_path);

  return <div className="admin-overview">
    <nav className="admin-shortcuts" aria-label="Atalhos do sistema">
      <button type="button" className="button secondary" onClick={() => onNavigate('localities')}>Abrir Localidades</button>
      <button type="button" className="button secondary" onClick={() => onNavigate('people')}>Abrir Pessoas</button>
      <button type="button" className="button secondary" onClick={() => onNavigate('events')}>Abrir Eventos</button>
    </nav>

    <ManagementState loading={loading} label="Carregando visão geral…" error={error} onRetry={refresh} />
    {!loading && !error && data && <>
      <dl className="admin-counts">
        <div><dt>Membros</dt><dd>{data.counts.members}</dd></div>
        <div><dt>Personagens</dt><dd>{data.counts.characters}</dd></div>
        <div><dt>Localidades</dt><dd>{data.counts.localities}</dd></div>
      </dl>
      <div className="admin-grid">
        <section className="admin-panel">
          <h3>Próximos eventos</h3>
          {data.upcoming_events.length ? <ul>{data.upcoming_events.map(event => <li key={event.id}>
            <strong>{event.title}</strong>{' '}
            <time dateTime={event.starts_at}>{dateTime.format(new Date(event.starts_at))}</time>
          </li>)}</ul> : <p>Nenhum evento agendado.</p>}
        </section>
        <section className="admin-panel">
          <h3>Atividades recentes</h3>
          {data.activities.length ? <ul>{data.activities.map(activity => <li key={activity.id}>
            <strong>{activity.actor_name}</strong> · {administrativeActionLabel(activity.action)}{' '}
            <time dateTime={activity.occurred_at}>{dateTime.format(new Date(activity.occurred_at))}</time>
          </li>)}</ul> : <p>Nenhuma atividade recente.</p>}
        </section>
        <section className="admin-panel">
          <h3>Configurações pendentes</h3>
          {data.pending_configuration.length ? <ul>{data.pending_configuration.map(code =>
            <li key={code}>{pendingLabels.get(code) ?? 'Revise as configurações do sistema.'}</li>
          )}</ul> : <p>Nenhuma configuração pendente.</p>}
        </section>
      </div>
    </>}

    <section className="admin-panel">
      <h3>Prévia da apresentação</h3>
      <div className="admin-preview">
        {cover && <img src={cover} alt="" style={{ objectPosition: `${system.cover_focus_x ?? 50}% ${system.cover_focus_y ?? 50}%` }} />}
        <div>
          <h4>{system.name}</h4>
          <p>{system.is_active ? 'Ativo' : 'Desativado'} · {system.is_public ? 'Público' : 'Privado'}</p>
          <p>{system.description?.trim() || 'Sem descrição.'}</p>
          {Boolean(system.play_mode?.length) && <p>{system.play_mode?.map(mode => mode === 'voice' ? 'Voz' : 'Texto').join(' · ')}</p>}
          {Boolean(system.tags?.length) && <p>{system.tags?.map(tag => tag.label).join(' · ')}</p>}
        </div>
      </div>
    </section>
    <details className="admin-identity">
      <summary>Editar identidade e apresentação</summary>
      <SystemDetailsEditor key={system.id} system={system} section="overview" onSaved={updated => { onSaved(updated); refresh(); }} />
    </details>
  </div>;
}
