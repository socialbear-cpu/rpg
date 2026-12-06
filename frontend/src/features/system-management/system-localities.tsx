'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { configureLobbyRoom, createLobbyRoom, getSystemCharacters, type LobbyRoom, type LobbyRoomInput } from '../../api';
import { BifrostLoading } from '../loading/bifrost-loading';
import { LobbyRoomEditor } from '../system-lobby/lobby-room-editor';
import { useSystemLobby } from '../system-lobby/use-system-lobby';
import '../system-lobby/unified-lobby.css';

export function SystemLocalities({ systemId }: { systemId: string }) {
  const [characterId, setCharacterId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setCharacterId(null); setError(null);
    void getSystemCharacters(systemId).then(result => {
      if (active) setCharacterId(result.characters[0]?.id ?? null);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os personagens.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [systemId, attempt]);

  if (loading) return <BifrostLoading variant="panel" label="Carregando localidades…" />;
  if (error) return <div><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></div>;
  if (!characterId) return <p>Crie um personagem neste sistema para gerenciar as localidades. <Link href={`/systems/${encodeURIComponent(systemId)}/characters`}>Ir para personagens</Link></p>;
  return <LocalitiesEditor key={`${systemId}:${characterId}`} systemId={systemId} characterId={characterId} />;
}

function LocalitiesEditor({ systemId, characterId }: { systemId: string; characterId: string }) {
  const lobby = useSystemLobby(systemId, characterId, false);
  const [editor, setEditor] = useState<{ room: LobbyRoom | null } | null>(null);
  const [message, setMessage] = useState('');
  const canManage = Boolean(lobby.data?.can_manage);
  const rooms = (lobby.data?.rooms ?? []).filter(room => room.kind !== 'table');
  function open(room: LobbyRoom | null) { lobby.clearMutationError(); setMessage(''); setEditor({ room }); }
  async function save(input: LobbyRoomInput) {
    if (!canManage || lobby.busy) return;
    const success = await lobby.mutate(() => editor?.room
      ? configureLobbyRoom(systemId, characterId, editor.room.chat.id, { kind: input.kind, featured: input.featured })
      : createLobbyRoom(systemId, characterId, input));
    if (success) { setMessage(editor?.room ? 'Organização salva.' : 'Localidade criada.'); setEditor(null); }
  }
  return <div className="system-localities">
    {lobby.error && <p role="alert">{lobby.error}<button type="button" onClick={lobby.reload}>Tentar novamente</button></p>}
    {lobby.loading ? <BifrostLoading variant="panel" label="Carregando localidades…" /> : canManage ? <>
      <button className="button secondary" type="button" disabled={lobby.busy} onClick={() => open(null)}>Criar localidade</button>
      <ul className="system-localities-list">{rooms.map(room => <li key={room.chat.id}>
        <div><strong>{room.chat.name}</strong><p>{room.kind === 'arena' ? 'Arena' : 'Localidade'}{room.featured ? ' · Em destaque' : ''}</p></div>
        <button className="button secondary" type="button" disabled={lobby.busy} onClick={() => open(room)}>Organizar {room.chat.name}</button>
      </li>)}</ul>
      {rooms.length === 0 && <p>Nenhuma localidade cadastrada.</p>}
      <Link href={`/systems/${encodeURIComponent(systemId)}/rooms`}>Gerenciar permissões e vagas das salas</Link>
    </> : !lobby.error && <p>Somente o dono do sistema pode gerenciar as localidades.</p>}
    {message && <p role="status">{message}</p>}
    {editor && canManage && <LobbyRoomEditor key={editor.room?.chat.id ?? 'new'} room={editor.room} initialKind={editor.room?.kind ?? 'locality'} allowText allowVoice={false} busy={lobby.busy} error={lobby.error} onSave={save} onClose={() => { if (!lobby.busy) setEditor(null); }} />}
  </div>;
}
