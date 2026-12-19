'use client';

import { useCallback, useRef, useState } from 'react';
import type { LocalityMapPage, LocalityMapRoom } from '@rpg/contracts/http/locality-navigation';
import { readManagedLocalityMap, saveLocalityNavigation } from '../../api/locality-navigation';
import { Modal } from '../shell/modal';
import { LocalityMapDiagram } from '../system-lobby/locality-map-diagram';
import { useManagementDraft, useManagementDrafts } from './management-drafts-provider';
import { ManagementState } from './management-state';
import { useAdministrativeResource } from './use-administrative-resource';

type Mutate = ReturnType<typeof useAdministrativeResource<LocalityMapPage>>['mutate'];

function NumberField({ name, label, min, max, value }: {
  name: string; label: string; min: number; max: number; value: number | null;
}) {
  return <label>{label}<input type="number" name={name} min={min} max={max} defaultValue={value ?? ''} /></label>;
}

function NavigationForm({ systemId, room, rooms, busy, loading, mutate }: {
  systemId: string; room: LocalityMapRoom; rooms: LocalityMapRoom[]; busy: boolean; loading: boolean; mutate: Mutate;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(false);
  const choices = rooms.filter(place => place.id !== room.id);

  async function save() {
    if (!form.current?.reportValidity()) return false;
    const data = new FormData(form.current);
    const optionalNumber = (name: string) => {
      const value = data.get(name);
      return value ? Number(value) : null;
    };
    const saved = await mutate(() => saveLocalityNavigation(systemId, room.id, {
      parent_id: String(data.get('parent_id') ?? '') || null, secret: data.has('secret'),
      minimum_level: optionalNumber('minimum_level'), entry_mode: data.get('entry_mode') === 'connected' ? 'connected' : 'free',
      map_x: optionalNumber('map_x'), map_y: optionalNumber('map_y'),
      connections: data.getAll('connections').map(String), expected_revision: room.revision,
    }));
    if (saved) setDirty(false);
    return saved;
  }
  useManagementDraft('locality-navigation', {
    dirty, saving: dirty && busy, save, discard: () => { form.current?.reset(); setDirty(false); },
  });

  return <form className="admin-form" ref={form} onChange={() => setDirty(true)}
    onSubmit={event => { event.preventDefault(); void save(); }}>
    <fieldset disabled={busy || loading}>
      <legend>Navegação de {room.name}</legend>
      <label>Região superior<select name="parent_id" defaultValue={room.parent_id ?? ''}>
        <option value="">Sem região superior</option>
        {choices.map(place => <option value={place.id} key={place.id}>{place.name}{place.archived ? ' (arquivada)' : ''}</option>)}
      </select></label>
      <label>Rotas de saída<select multiple name="connections" defaultValue={room.connections}>
        {choices.map(place => <option value={place.id} key={place.id}>{place.name}{place.archived ? ' (arquivada)' : ''}</option>)}
      </select></label>
      <label>Deslocamento<select name="entry_mode" defaultValue={room.entry_mode}>
        <option value="free">Entrada livre conforme as permissões</option>
        <option value="connected">Entrada por rota conectada</option>
      </select></label>
      <NumberField label="Nível mínimo" name="minimum_level" min={1} max={2147483647} value={room.minimum_level} />
      <label><input name="secret" type="checkbox" defaultChecked={room.secret === true} /> Localidade secreta</label>
      <small>Jogadores só veem localidades secretas com permissão individual de visualização.</small>
      <fieldset>
        <legend>Posição no mapa</legend>
        <NumberField label="Horizontal (0–100)" name="map_x" min={0} max={100} value={room.map_x} />
        <NumberField label="Vertical (0–100)" name="map_y" min={0} max={100} value={room.map_y} />
      </fieldset>
      <button type="submit" disabled={!dirty}>Salvar navegação</button>
    </fieldset>
  </form>;
}

export function LocalityNavigationEditor({ systemId, onClose }: { systemId: string; onClose: () => void }) {
  const [selectedId, setSelectedId] = useState('');
  const drafts = useManagementDrafts();
  const load = useCallback(() => readManagedLocalityMap(systemId), [systemId]);
  const { data, loading, busy, error, mutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  const selected = data?.rooms.find(room => room.id === selectedId) ?? data?.rooms[0];

  function navigate(action: () => void) {
    if (drafts) drafts.requestNavigation(action, ['locality-navigation']);
    else action();
  }

  return <Modal open title="Editar mapa de localidades" busy={busy} onClose={() => navigate(onClose)}>
    <div className="admin-form">
      <ManagementState loading={loading} error={error || mutationError} onRetry={refresh} />
      {data && !error && (selected ? <>
        <LocalityMapDiagram rooms={data.rooms} selectedId={selected.id} select={id => navigate(() => setSelectedId(id))} />
        <label>Localidade para editar<select value={selected.id} disabled={busy} onChange={event => {
          const id = event.target.value;
          navigate(() => setSelectedId(id));
        }}>
          {data.rooms.map(room => <option value={room.id} key={room.id}>{room.name}{room.archived ? ' (arquivada)' : ''}</option>)}
        </select></label>
        <NavigationForm key={selected.id + ':' + selected.revision} systemId={systemId} room={selected}
          rooms={data.rooms} loading={loading} busy={busy} mutate={mutate} />
      </> : <p>Crie uma localidade de texto para começar o mapa.</p>)}
    </div>
  </Modal>;
}
