'use client';

import { useCallback, useState } from 'react';
import { moveCharacterToLocality, readLocalityMap } from '../../api/locality-navigation';
import { Modal } from '../shell/modal';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { LocalityMapDiagram } from './locality-map-diagram';
import { LocalityCampaign } from './locality-campaign';

export function LocalityMapLauncher({ systemId, characterId, onArrival }: {
  systemId: string; characterId: string; onArrival: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="button secondary" type="button" onClick={() => setOpen(true)}>Mapa de localidades</button>
    {open && <PlayerLocalityMap key={characterId} systemId={systemId} characterId={characterId} onClose={() => setOpen(false)}
      onArrival={id => { setOpen(false); onArrival(id); }} />}
  </>;
}

function PlayerLocalityMap({ systemId, characterId, onArrival, onClose }: {
  systemId: string; characterId: string; onArrival: (id: string) => void; onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState('');
  const load = useCallback(() => readLocalityMap(systemId, characterId), [systemId, characterId]);
  const { data, loading, busy, error, mutationError, refresh, mutate } = useAdministrativeResource(load, characterId);
  const rooms = data?.rooms ?? [];
  const current = rooms.find(room => room.id === data?.current_room_id);
  const selected = rooms.find(room => room.id === selectedId) ?? current ?? rooms[0];
  const parent = rooms.find(room => room.id === selected?.parent_id);
  const children = rooms.filter(room => room.parent_id === selected?.id);
  const destinations = rooms.filter(room => selected?.connections.includes(room.id));

  return <Modal open title="Mapa de localidades" busy={busy} onClose={onClose}>
    <div className="locality-navigation-view">
      <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
      {data && !error && <>
        <p>{current ? 'Posição atual · ' + current.name : 'Ainda não há uma posição registrada.'}</p>
        <LocalityMapDiagram rooms={rooms} currentId={current?.id ?? null} selectedId={selected?.id ?? ''} select={setSelectedId} />
        {selected ? <>
          <label>Localidade no mapa<select value={selected.id} disabled={busy} onChange={event => setSelectedId(event.target.value)}>
            {rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select></label>
          <h3>{selected.name}</h3>
          {parent && <button type="button" className="button secondary" onClick={() => setSelectedId(parent.id)}>Região · {parent.name}</button>}
          {children.length > 0 && <div className="locality-navigation-controls" aria-label="Sublocalidades">
            {children.map(room => <button type="button" key={room.id} onClick={() => setSelectedId(room.id)}>{room.name}</button>)}
          </div>}
          {destinations.length > 0 && <div className="locality-navigation-controls" aria-label="Rotas a partir da localidade">
            {destinations.map(room => <button type="button" key={room.id} onClick={() => setSelectedId(room.id)}>{room.name}</button>)}
          </div>}
          {selected.entry_status === 'level_required' && <p>Nível necessário para entrar · {selected.minimum_level}</p>}
          {selected.entry_status === 'route_required' && <p>Acesse por uma rota a partir da posição atual.</p>}
          {selected.entry_status === 'forbidden' && <p>Você pode ver a localidade e precisa de permissão para entrar.</p>}
          <button className="button primary" disabled={busy || loading || selected.entry_status !== 'ok'}
            type="button" onClick={() => void mutate(async () => {
              const result = await moveCharacterToLocality(systemId, characterId, selected.id);
              onArrival(result.room_id);
            })}>Deslocar para {selected.name}</button>
          <LocalityCampaign key={selected.id} systemId={systemId} characterId={characterId} roomId={selected.id} />
        </> : <p>Nenhuma localidade disponível.</p>}
      </>}
    </div>
  </Modal>;
}
