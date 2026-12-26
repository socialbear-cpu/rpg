'use client';

import type { ManagedEncounterEntity, RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';
import { EntityProfileEditor } from '../entity-library/entity-profile-editor';
import { useState } from 'react';

type Encounter = NonNullable<RoomEncounterState['encounter']>;
type EncounterRef = { encounter_id: string; expected_revision: number };

export function EncounterEntities({ systemId, encounter, models, roomOpen, busy, run }: {
  systemId: string;
  encounter: Encounter;
  models: RoomEncounterState['entity_models'];
  roomOpen: boolean;
  busy: boolean;
  run: (command: RoomEncounterCommand) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<{ entity: ManagedEncounterEntity; ref: EncounterRef }>();
  const ref = { encounter_id: encounter.id, expected_revision: encounter.revision };
  const ended = encounter.status === 'ended';
  if (!models?.length && !encounter.entities?.length) return null;

  return <section aria-label="NPCs e criaturas do encontro">
    <h4>NPCs e criaturas</h4>
    {models && roomOpen && !ended && <form onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      void run({ action: 'spawn_entities', ...ref, template_id: String(fields.get('template')), count: Number(fields.get('count')) });
    }}>
      <label>Modelo<select name="template" required disabled={busy}>
        {models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
      </select></label>
      <label>Quantidade<input name="count" type="number" min={1} max={10} defaultValue={1} required disabled={busy} /></label>
      <button type="submit" disabled={busy}>Adicionar do modelo</button>
    </form>}
    <ul>{encounter.entities?.map((entity, index) => <li key={entity.id}>
      <strong>{entity.name}</strong> <small>{entity.kind === 'npc' ? 'NPC' : 'Criatura'}</small>
      {entity.description && <p>{entity.description}</p>}
      {'profile' in entity && <>
        <small>Instância {index + 1}{entity.archived && ' · Arquivada'}</small>
        <p>{Object.entries(entity.state.resources).map(([key, balance]) => `${key} ${balance.current}/${balance.maximum}`).join(' · ')}</p>
        {!ended && !entity.archived && <>
          {roomOpen && <button type="button" disabled={busy} onClick={() => { setDraft({ entity, ref }); }}>Editar instância {index + 1}</button>}
          {roomOpen && <button type="button" disabled={busy} onClick={() => void run({ action: 'duplicate_entity', ...ref, entity_id: entity.id })}>Duplicar instância {index + 1}</button>}
          <button type="button" disabled={busy} onClick={() => void run({ action: 'archive_entity', ...ref, entity_id: entity.id })}>Arquivar instância {index + 1}</button>
        </>}
      </>}
    </li>)}</ul>
    {draft && !ended && roomOpen && <form key={draft.entity.id} onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const initiative = fields.get('initiative');
      void run({
        action: 'update_entity', ...draft.ref, entity_id: draft.entity.id, name: String(fields.get('name')),
        profile: draft.entity.profile, initiative: initiative ? Number(initiative) : null,
      }).then(saved => { if (saved) setDraft(undefined); });
    }}>
      <label>Nome da instância<input name="name" maxLength={80} defaultValue={draft.entity.name} required disabled={busy} /></label>
      <label>Iniciativa da instância<input name="initiative" type="number" min={-9999} max={9999}
        defaultValue={draft.entity.initiative ?? ''} readOnly={encounter.combat?.initiative === 'fixed' && encounter.combat.round > 0} /></label>
      <fieldset disabled={busy}><legend>Ficha da instância</legend>
        <EntityProfileEditor systemId={systemId} publication={draft.entity.sheet_publication_id} profile={draft.entity.profile}
          onChange={profile => setDraft({ ...draft, entity: { ...draft.entity, profile } })} />
      </fieldset>
      <button type="submit" disabled={busy}>Salvar instância</button>
      <button type="button" disabled={busy} onClick={() => setDraft(undefined)}>Cancelar</button>
    </form>}
  </section>;
}
