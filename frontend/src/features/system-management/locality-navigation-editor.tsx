'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocalityMapPage, LocalityMapRoom } from '@rpg/contracts/http/locality-navigation';
import { readManagedLocalityMap, saveLocalityNavigation } from '../../api/locality-navigation';
import { ApiError } from '../../api/client';
import { NavigationConflict } from './locality-navigation-conflict';
import { ManagementEditorPanel } from './management-editor-panel';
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

function NavigationForm({ systemId, readMap, onAccessLost, base, initial, rooms, busy, loading, mutate, apply }: {
  readMap: () => Promise<LocalityMapPage>; onAccessLost: () => void;
  systemId: string; base: LocalityMapRoom; initial: LocalityMapRoom | null; rooms: LocalityMapRoom[];
  busy: boolean; loading: boolean; mutate: Mutate; apply: (map: LocalityMapPage, draft: LocalityMapRoom | null) => void;
}) {
  const room = initial ?? base;
  const form = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(Boolean(initial));
  const [conflict, setConflict] = useState<{ draft: LocalityMapRoom; reason: 'archived' | 'conflict' | 'destination' } | null>(null);
  const choices = rooms.filter(place => place.id !== room.id);

  async function save() {
    if (base.archived || conflict || busy || loading || !form.current?.reportValidity()) return false;
    const data = new FormData(form.current);
    const optionalNumber = (name: string) => {
      const value = data.get(name);
      return value ? Number(value) : null;
    };
    const changes = {
      parent_id: String(data.get('parent_id') ?? '') || null, secret: data.has('secret'),
      minimum_level: optionalNumber('minimum_level'), entry_mode: data.get('entry_mode') === 'connected' ? 'connected' : 'free',
      map_x: optionalNumber('map_x'), map_y: optionalNumber('map_y'),
      connections: data.getAll('connections').map(String),
    } as const;
    const saved = await mutate(async () => {
      try {
        return await saveLocalityNavigation(systemId, room.id, { ...changes, expected_revision: base.revision });
      } catch (reason) {
        if (reason instanceof ApiError) {
          if (reason.status === 401 || reason.status === 403) onAccessLost();
          const code = reason.status === 404 ? 'destination' : (reason.details as { code?: string } | null)?.code;
          if (code === 'destination' || (reason.status === 409 && (code === 'conflict' || code === 'archived'))) {
            setConflict({ draft: { ...base, ...changes }, reason: code });
          }
        }
        throw reason;
      }
    });
    if (saved) setDirty(false);
    return saved;
  }
  useManagementDraft('locality-navigation', {
    dirty, saving: dirty && busy, save, discard: () => { form.current?.reset(); setDirty(false); },
  });

  return <>
    {conflict && <NavigationConflict readMap={readMap} base={base} draft={conflict.draft}
      reason={conflict.reason} originalRooms={rooms} apply={apply} />}
    <form className="admin-form" ref={form} onChange={() => setDirty(true)}
    onSubmit={event => { event.preventDefault(); void save(); }}>
    <fieldset disabled={base.archived || busy || loading || !!conflict}>
      <legend>Navegação de {room.name}</legend>
      <label>Região superior<select name="parent_id" defaultValue={room.parent_id ?? ''}>
        <option value="">Sem região superior</option>
        {choices.map(place => <option value={place.id} key={place.id} disabled={place.archived && base.parent_id !== place.id}>{place.name}{place.archived ? ' (arquivada)' : ''}</option>)}
      </select></label>
      <label>Rotas de saída<select multiple name="connections" defaultValue={room.connections}>
        {choices.map(place => <option value={place.id} key={place.id} disabled={place.archived && !base.connections.includes(place.id)}>{place.name}{place.archived ? ' (arquivada)' : ''}</option>)}
      </select></label>
      <label>Deslocamento<select name="entry_mode" defaultValue={room.entry_mode}>
        <option value="free">Entrada livre conforme as permissões</option>
        <option value="connected">Entrada por rota conectada</option>
      </select></label>
      <NumberField label="Nível mínimo" name="minimum_level" min={1} max={2147483647} value={room.minimum_level} />
      <label><input name="secret" type="checkbox" defaultChecked={room.secret === true} /> Chat secreto</label>
      <small>Jogadores só veem chats secretos com permissão individual de visualização.</small>
      <fieldset>
        <legend>Posição no mapa</legend>
        <NumberField label="Horizontal (0–100)" name="map_x" min={0} max={100} value={room.map_x} />
        <NumberField label="Vertical (0–100)" name="map_y" min={0} max={100} value={room.map_y} />
      </fieldset>
      <button type="submit" disabled={!dirty}>Salvar navegação</button>
    </fieldset>
    </form>
  </>;
}

export function LocalityNavigationEditor({ systemId, onClose, onAccessLost, onRoomsChanged }: {
  systemId: string; onClose: () => void; onAccessLost: () => void; onRoomsChanged: () => void;
}) {
  const [selectedId, setSelectedId] = useState('');
  const drafts = useManagementDrafts();
  const load = useCallback(async () => {
    try {
      return await readManagedLocalityMap(systemId);
    } catch (reason) {
      if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) onAccessLost();
      throw reason;
    }
  }, [systemId, onAccessLost]);
  const { data: loaded, loading, busy, error, mutationError, clearMutationError, refresh, mutate } = useAdministrativeResource(load, systemId);
  const [review, setReview] = useState<{ source: LocalityMapPage; map: LocalityMapPage; draft: LocalityMapRoom | null; sequence: number } | null>(null);
  const active = review && review.source === loaded ? review : null;
  const reviewNotice = useRef<HTMLParagraphElement>(null);
  useEffect(() => { reviewNotice.current?.focus(); }, [active?.map]);
  const data = active?.map ?? loaded;
  const selected = data?.rooms.find(room => room.id === selectedId) ?? data?.rooms[0];

  function navigate(action: () => void) {
    const proceed = () => {
      if (active?.draft) setReview({ ...active, draft: null });
      clearMutationError();
      action();
    };
    if (drafts) drafts.requestNavigation(proceed, ['locality-navigation']);
    else proceed();
  }

  return <ManagementEditorPanel error={mutationError} title="Editar mapa de chats" busy={busy} onClose={() => navigate(onClose)}>
    <div className="admin-form">
      <ManagementState loading={loading} focusError error={error} onRetry={refresh} />
      {data && !error && (selected ? <>
        <LocalityMapDiagram rooms={data.rooms} selectedId={selected.id} select={id => { if (!busy && !loading && id !== selected.id) navigate(() => setSelectedId(id)); }} />
        <label>Chat para editar<select value={selected.id} disabled={busy || loading} onChange={event => {
          const id = event.target.value;
          navigate(() => setSelectedId(id));
        }}>
          {data.rooms.map(room => <option value={room.id} key={room.id}>{room.name}{room.archived ? ' (arquivada)' : ''}</option>)}
        </select></label>
        {active && <p ref={reviewNotice} role="status" tabIndex={-1}>
          {active.draft ? 'Rascunho atualizado. Confira os campos e salve a navegação.' : 'Versão atual carregada.'}
        </p>}
        {selected.archived && <div>
          <p>Chat arquivado. A navegação está disponível apenas para consulta.</p>
          <button type="button" disabled={loading} onClick={refresh}>Verificar reativação</button>
        </div>}
        <NavigationForm key={selected.id + ':' + selected.revision + ':' + (active?.sequence ?? 0)} systemId={systemId} base={selected}
          readMap={load} onAccessLost={onAccessLost}
          initial={active?.draft?.id === selected.id ? active.draft : null}
          apply={(map, draft) => {
            if (!loaded) return;
            clearMutationError();
            const removed = !map.rooms.some(room => room.id === selected.id);
            if (removed) onRoomsChanged();
            setSelectedId(removed ? map.rooms[0]?.id ?? '' : selected.id);
            // Restoring a chat need not change the map revision. Reset the blocked form on every review.
            setReview({ source: loaded, map, draft, sequence: (active?.sequence ?? 0) + 1 });
          }}
          rooms={data.rooms} loading={loading} busy={busy} mutate={mutate} />
      </> : <p ref={reviewNotice} role="status" tabIndex={-1}>Crie um chat de texto para começar o mapa.</p>)}
    </div>
  </ManagementEditorPanel>;
}
