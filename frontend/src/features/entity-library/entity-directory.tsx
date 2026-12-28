'use client';

import type { EntityDirectoryEntry, EntityLibrary } from '@rpg/contracts/http/entity-library';
import { useState, type ReactNode } from 'react';
import { authenticatedRequest } from '../../api/client';
import { ManagementState } from '../system-management/management-state';

export const entityLibraryPath = (systemId: string) => `/api/v1/game-systems/${encodeURIComponent(systemId)}/entity-library`;

export function EntityEntry({ entry, children }: { entry: EntityDirectoryEntry; children?: ReactNode }) {
  return <li>
    {entry.image_url && <img src={entry.image_url} alt="" width={64} height={64} loading="lazy" />}
    <strong>{entry.name} · {entry.kind === 'npc' ? 'NPC' : 'Criatura'}</strong>
    {entry.description && <p>{entry.description}</p>}
    {children}
  </li>;
}

export function EntityDirectory({ systemId }: { systemId: string }) {
  const [entries, setEntries] = useState<EntityDirectoryEntry[]>();
  const [query,setQuery]=useState('');
  const [kind,setKind]=useState('all');
  const [error, setError] = useState('');
  async function read() {
    setError('');
    try {
      const data = await authenticatedRequest<EntityLibrary>(entityLibraryPath(systemId));
      setEntries(data.can_manage ? data.entries.filter(entry => entry.visibility === 'members' && !entry.archived) : data.entries);
    } catch (reason) {
      setEntries(undefined);
      setError(reason instanceof Error ? reason.message : 'Biblioteca indisponível.');
    }
  }
  return <details onToggle={event => { if (event.currentTarget.open) void read(); }}>
    <summary>NPCs e criaturas</summary>
    <ManagementState loading={!entries && !error} error={error} onRetry={read}
      empty={entries?.length === 0 ? 'Nenhum modelo disponível.' : undefined} />
    {!!entries?.length && <label>Bestiário e personagens
      <select value={kind} onChange={e=>setKind(e.target.value)}>
        <option value="all">Todos</option><option value="creature">Bestiário</option><option value="npc">NPCs</option>
      </select>
      <input type="search" aria-label="Pesquisar no bestiário" placeholder="Nome ou descrição" value={query} onChange={e=>setQuery(e.target.value)}/>
    </label>}
    {entries && <ul className="admin-list">{entries.filter(entry=>(kind==='all'||entry.kind===kind)&&
      (entry.name+' '+entry.description).toLowerCase().includes(query.toLowerCase())).map(entry => <EntityEntry key={entry.id} entry={entry} />)}</ul>}
  </details>;
}
