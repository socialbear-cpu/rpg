'use client';

import { BifrostLoading } from '../loading/bifrost-loading';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, createSystemChat, getMySystemMemberships, getSystemChats, type Chat } from '../../api';
import { getValidAccessToken } from '../../supabase-auth';
import { RoomSettingsEditor } from '../chats/room-settings';
import '../chats/chat.css';

export function SystemRoomsSettings({ systemId, reloadToken = 0 }: { systemId: string; reloadToken?: number }) {
  const router = useRouter();
  const [rooms, setRooms] = useState<Chat[]>([]), [isOwner, setIsOwner] = useState(false), [selected, setSelected] = useState<string | null>(null);
  const [roomsSystemId, setRoomsSystemId] = useState<string | null>(null);
  const [name, setName] = useState(''), [description, setDescription] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [reload, setReload] = useState(0);
  const visibleRooms = roomsSystemId === systemId ? rooms : [];
  const canCreateRooms = roomsSystemId === systemId && isOwner;
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setIsOwner(false);
    if (roomsSystemId !== systemId) { setRooms([]); setSelected(null); }
    void (async () => {
      const token = await getValidAccessToken();
      if (!active) return;
      if (!token) { setRooms([]); setSelected(null); setError('Sua sessão expirou. Entre novamente para acessar as salas.'); router.replace(`/?next=${encodeURIComponent(`/dashboard/systems/${encodeURIComponent(systemId)}/manage#localities`)}`); return; }
      const [result, access] = await Promise.all([getSystemChats(systemId), getMySystemMemberships()]);
      if (active) { setRooms(result.chats); setRoomsSystemId(systemId); setSelected(current => result.chats.some(room => room.id === current) ? current : null); setIsOwner(access.memberships.some(member => member.game_system_id === systemId && member.role === 'owner')); }
    })().catch(reason => { if (active) { setError(reason instanceof Error ? reason.message : 'Não foi possível carregar as salas.'); if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setRooms([]); setSelected(null); } } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [systemId, reload, reloadToken, router]);
  async function create(event: FormEvent) {
    event.preventDefault(); if (busy || loading || !canCreateRooms || !name.trim()) return; setBusy(true); setError('');
    try { const result = await createSystemChat(systemId, { name, description }); setName(''); setDescription(''); setSelected(result.chat.id); setReload(value => value + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível criar a sala.'); }
    finally { setBusy(false); }
  }
  return <section className="system-localities" aria-label="Salas e permissões">
    <h3>Salas e permissões</h3><p>Crie salas e configure o acesso e as vagas de cada espaço do sistema.</p>
    {error && <p role="alert">{error}<button onClick={() => setReload(value => value + 1)}>Tentar novamente</button></p>}
    {loading ? <BifrostLoading variant="panel" label="Carregando salas…" /> : <>
      {canCreateRooms && <form className="room-settings-form" onSubmit={create}><h4>Criar sala</h4>
        <label>Nome<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
        <label>Descrição<textarea maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} /></label>
        <button disabled={busy || !name.trim()}>{busy ? <BifrostLoading variant="inline" label="Criando…" /> : 'Criar sala'}</button>
      </form>}
      <ul className="room-directory">{visibleRooms.map(room => <li key={room.id}><strong>{room.name}</strong><span>{room.player_count} / {room.max_players ?? 'sem limite'} jogadores</span>
        {room.can_manage && <button type="button" onClick={() => setSelected(room.id)}>Configurar sala {room.name}</button>}</li>)}</ul>
      {!error && visibleRooms.length === 0 && <p>Nenhuma sala disponível.</p>}
    </>}
    {selected && roomsSystemId === systemId && <RoomSettingsEditor key={selected} chatId={selected} onSaved={() => setReload(value => value + 1)} onClose={() => setSelected(null)} />}
  </section>;
}
