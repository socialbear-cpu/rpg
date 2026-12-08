'use client';

import { useState, type FormEvent } from 'react';
import type { LobbyRoom, LobbyRoomInput } from '../../api';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { Modal } from '../shell/modal';

export function LobbyRoomEditor({ room, initialKind, allowText, allowVoice, busy, error, onSave, onClose }: {
  room: LobbyRoom | null; initialKind: LobbyRoomInput['kind']; allowText: boolean; allowVoice: boolean;
  busy: boolean; error: string | null; onSave: (input: LobbyRoomInput, voice: boolean) => Promise<void | boolean>; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<LobbyRoomInput['kind']>(room?.kind ?? initialKind);
  const [featured, setFeatured] = useState(room?.featured ?? false);
  const [capacity, setCapacity] = useState(5);
  const [voice, setVoice] = useState(!allowText && allowVoice);
  const [openToMembers, setOpenToMembers] = useState(false);
  const creatingTable = !room && initialKind === 'table';
  const drafts=useManagementDrafts();
  const input=()=>({ name:name.trim(),description:description.trim(),kind,featured:kind==='locality'&&featured,max_players:voice||kind==='table'?capacity:null,open_to_members:openToMembers });
  useManagementDraft('locality-editor',{dirty: room ? kind!==room.kind||featured!==room.featured : Boolean(name||description||featured||openToMembers||kind!==initialKind||capacity!==5),saving:busy,save:async()=>Boolean(await onSave(input(),voice)),discard:()=>{onClose();}});
  function close(){if(drafts)drafts.requestNavigation(onClose,['locality-editor']);else onClose();}
  function submit(event: FormEvent) {
    event.preventDefault();
    void onSave({ name: name.trim(), description: description.trim(), kind, featured: kind === 'locality' && featured, max_players: voice || kind === 'table' ? capacity : null, open_to_members: openToMembers }, voice);
  }
  return <Modal open busy={busy} title={room ? `Organizar ${room.chat.name}` : creatingTable ? 'Criar mesa' : 'Criar espaço no sistema'} onClose={close} className="unified-tool-modal">
    <form className="unified-editor" onSubmit={submit}>
      {!room && <><label>Nome<input data-modal-autofocus required maxLength={80} value={name} onChange={event => setName(event.target.value)} disabled={busy} /></label><label>Descrição<textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} disabled={busy} /></label></>}
      {creatingTable ? <label>Tipo da mesa<select value={voice ? 'voice' : 'table'} onChange={event => setVoice(event.target.value === 'voice')} disabled={busy}>
        {allowText && <option value="table">Texto</option>}{allowVoice && <option value="voice">Voz</option>}
      </select></label> : allowText && <label>Tipo<select value={voice ? 'voice' : kind} onChange={event => { setVoice(event.target.value === 'voice'); if (event.target.value !== 'voice') setKind(event.target.value as LobbyRoomInput['kind']); }} disabled={busy}>
        <option value="locality">Localidade</option><option value="arena">Arena · Chat de combate</option><option value="table">Mesa · Texto</option>{!room && allowVoice && <option value="voice">Mesa · Voz</option>}
      </select></label>}
      {!voice && kind === 'locality' && <label className="unified-checkbox"><input type="checkbox" checked={featured} onChange={event => setFeatured(event.target.checked)} disabled={busy} />Destacar entre as primeiras localidades</label>}
      {!room && !voice && <label className="unified-checkbox"><input type="checkbox" checked={openToMembers} onChange={event => setOpenToMembers(event.target.checked)} disabled={busy} />Permitir que membros vejam, entrem e escrevam nesta sala</label>}
      {!room && (voice || kind === 'table') && <label>Máximo de jogadores<input type="number" min={1} max={30} required value={capacity} onChange={event => setCapacity(Number(event.target.value))} disabled={busy} /></label>}
      {room && <p className="unified-caption">As permissões e vagas continuam nas configurações da sala.</p>}
      {error && <p className="unified-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy || (!room && !name.trim())}>{busy ? 'Salvando…' : room ? 'Salvar organização' : 'Criar'}</button>
    </form>
  </Modal>;
}
