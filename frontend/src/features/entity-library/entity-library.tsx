'use client';

import type { EntityLibrary as Library, EntityTemplate, EntityTemplateProfile } from '@rpg/contracts/http/entity-library';
import { useCallback, useRef, useState } from 'react';
import { authenticatedRequest, jsonRequest } from '../../api/client';
import { ManagementState } from '../system-management/management-state';
import { useAdministrativeResource } from '../system-management/use-administrative-resource';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { EntityProfileEditor } from './entity-profile-editor';
import { EntityEntry, entityLibraryPath } from './entity-directory';

export function EntityLibrary({ systemId }: { systemId: string }) {
  const path = entityLibraryPath(systemId);
  const load = useCallback(() => authenticatedRequest<Library>(path), [path]);
  const resource = useAdministrativeResource(load, systemId);
  const [editing, setEditing] = useState<EntityTemplate | null>();
  const [profile, setProfile] = useState<EntityTemplateProfile>({});
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const drafts = useManagementDrafts();
  const ownerData = resource.data?.can_manage ? resource.data : null;
  const canEdit = ownerData && !resource.error;

  function choose(next?: EntityTemplate | null) {
    setEditing(next);
    setProfile(next?.profile ?? {});
    setDirty(false);
  }

  async function save() {
    if (!canEdit || !form.current?.reportValidity()) return false;
    const fields = new FormData(form.current);
    const saved = await resource.mutate(() => {
      const input = {
        kind: fields.get('kind'), name: fields.get('name'), description: fields.get('description'),
        private_notes: fields.get('private_notes'), visibility: fields.get('visibility'),
        image_url: fields.get('image_url') || null, locality_id: fields.get('locality_id') || null,
        archived: fields.has('archived'), profile,
      };
      return editing
        ? jsonRequest(path + '/' + editing.id, 'PUT', { ...input, expected_revision: editing.revision })
        : jsonRequest(path, 'POST', input);
    });
    if (saved) choose();
    return saved;
  }

  useManagementDraft('entity-library', { dirty, saving: resource.busy, save, discard: () => choose() });
  const open = (entry?: EntityTemplate | null) => drafts
    ? drafts.requestNavigation(() => choose(entry), ['entity-library']) : choose(entry);
  return <div className="admin-form">
    <ManagementState loading={resource.loading} error={resource.error} onRetry={resource.refresh}
      empty={ownerData?.entries.length === 0 ? 'Nenhum modelo disponível.' : undefined} />
    {canEdit && <button className="button primary" type="button" onClick={() => open(null)}>Novo modelo</button>}
    {canEdit && <ul className="admin-list management-catalog">{ownerData.entries.map(entry => <EntityEntry key={entry.id} entry={entry}>
      <button type="button" onClick={() => open(entry)}>
        {entry.archived ? 'Editar arquivado' : 'Editar'} {entry.name}
      </button>
    </EntityEntry>)}</ul>}
    <ManagementState error={resource.mutationError} />
    {canEdit && editing !== undefined && <form key={editing?.id ?? 'new'} ref={form}
      onChange={() => setDirty(true)} onSubmit={event => { event.preventDefault(); void save(); }}>
      <fieldset disabled={resource.busy}>
        <legend>{editing ? 'Editar modelo' : 'Criar modelo'}</legend>
        <div className="entity-options" role="radiogroup" aria-label="Tipo">
          <strong>Tipo</strong>
          <label><input type="radio" name="kind" value="npc" defaultChecked={editing?.kind !== 'creature'} />NPC</label>
          <label><input type="radio" name="kind" value="creature" defaultChecked={editing?.kind === 'creature'} />Criatura</label>
        </div>
        <label>Nome<input name="name" required maxLength={80} defaultValue={editing?.name} /></label>
        <label>Descrição pública<textarea name="description" maxLength={2000} defaultValue={editing?.description} /></label>
        <label>Notas do mestre<textarea name="private_notes" maxLength={4000} defaultValue={editing?.private_notes} /></label>
        <label>Imagem HTTPS<input name="image_url" type="url" maxLength={2048} defaultValue={editing?.image_url ?? ''} /></label>
        <label>Localidade<select name="locality_id" defaultValue={editing?.locality_id ?? ''}>
          <option value="">Sem localidade</option>
          {ownerData.localities.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
        </select></label>
        <div className="entity-options" role="radiogroup" aria-label="Visibilidade">
          <strong>Visibilidade</strong>
          <label><input type="radio" name="visibility" value="master" defaultChecked={editing?.visibility !== 'members'} />Somente mestre</label>
          <label><input type="radio" name="visibility" value="members" defaultChecked={editing?.visibility === 'members'} />Membros do sistema</label>
        </div>
        <EntityProfileEditor systemId={systemId} publication={editing?.sheet_publication_id} profile={profile}
          onChange={next => { setProfile(next); setDirty(true); }} />
        {editing && <label><input type="checkbox" name="archived" defaultChecked={editing.archived} /> Arquivado</label>}
        <button className="button primary" type="submit">Salvar modelo</button><button type="button" onClick={() => open()}>Cancelar</button>
      </fieldset>
    </form>}
  </div>;
}
