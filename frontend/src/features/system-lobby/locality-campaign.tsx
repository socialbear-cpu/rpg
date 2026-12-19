'use client';

import { useCallback, useState } from 'react';
import type { LocalityContentEntry } from '@rpg/contracts/http/locality-navigation';
import { readLocalityCampaign } from '../../api/locality-navigation';
import { CharacterMissions } from '../missions/character-missions';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';

function ContentList({ title, entries }: { title: string; entries: LocalityContentEntry[] }) {
  if (!entries.length) return null;
  return <section><h4>{title}</h4><ul>{entries.map(entry => <li key={entry.id}>{entry.name}</li>)}</ul></section>;
}

function CampaignEntries({ systemId, characterId, roomId }: { systemId: string; characterId: string; roomId: string }) {
  const [session, setSession] = useState('');
  const [mission, setMission] = useState('');
  const load = useCallback(() => readLocalityCampaign(systemId, characterId, roomId, session), [systemId, characterId, roomId, session]);
  const { data, loading, error, refresh } = useAdministrativeResource(load, roomId);
  return <>
    <ManagementState loading={loading} error={error} onRetry={refresh} />
    {data && !error && <>
      {data.sessions.length > 0 && <label>Sessão na localidade<select value={session} disabled={loading}
        onChange={event => { setMission(''); setSession(event.target.value); }}>
        <option value="">Conteúdo da localidade</option>
        {data.sessions.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
      </select></label>}
      {!loading && <>
        <ContentList title="NPCs" entries={data.npcs} />
        <ContentList title="Lojas" entries={data.shops} />
        <ContentList title="Encontros" entries={data.encounters} />
        {data.missions.length > 0 && <section>
          <h4>Missões</h4>
          <ul>{data.missions.map(entry => <li key={entry.id}>
            <button className="button secondary" type="button" aria-pressed={mission === entry.id}
              onClick={() => setMission(value => value === entry.id ? '' : entry.id)}>{entry.name}</button>
          </li>)}</ul>
          {mission && <CharacterMissions key={mission} systemId={systemId} characterId={characterId} missionId={mission} />}
        </section>}
        {!(data.sessions.length || data.npcs.length || data.shops.length || data.encounters.length || data.missions.length)
          && <p>Nenhum conteúdo disponível nesta localidade.</p>}
      </>}
    </>}
  </>;
}

export function LocalityCampaign({ systemId, characterId, roomId }: { systemId: string; characterId: string; roomId: string }) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Conteúdo da localidade</summary>
    {open && <CampaignEntries systemId={systemId} characterId={characterId} roomId={roomId} />}
  </details>;
}
