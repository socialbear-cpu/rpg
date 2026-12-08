'use client';

import { useManagementDraft, useManagementDrafts } from './management-drafts-provider';
import { BifrostLoading } from '../loading/bifrost-loading';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, createSystemChat, getMySystemMemberships, getSystemChats, type Chat } from '../../api';
import { getValidAccessToken } from '../../supabase-auth';
import { RoomSettingsEditor } from '../chats/room-settings';
import { UiIcon } from '../shell/ui-icon';
import '../chats/chat.css';
import './system-localities.css';

export function SystemRoomsSettings({ systemId, reloadToken = 0, onSaved }: { systemId: string; reloadToken?: number; onSaved?:()=>void }) {
  const router = useRouter();
  const drafts=useManagementDrafts();

  const [rooms, setRooms] = useState<Chat[]>([]), [isOwner, setIsOwner] = useState(false), [selected, setSelected] = useState<string | null>(null);
  const [roomsSystemId, setRoomsSystemId] = useState<string | null>(null);
  const [name, setName] = useState(''), [description, setDescription] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [reload, setReload] = useState(0);
  useManagementDraft('new-room',{dirty:Boolean(name||description),saving:busy,priority:10,save:()=>create(),discard:()=>{setName('');setDescription('');}});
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
  async function create(event?: FormEvent) {
    event?.preventDefault(); if (busy || loading || !canCreateRooms || !name.trim()) return false; setBusy(true); setError('');
    try { const result = await createSystemChat(systemId, { name, description }); setName(''); setDescription(''); setSelected(result.chat.id); if(onSaved)onSaved();else setReload(value => value + 1); return true; }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível criar a sala.'); return false; }
    finally { setBusy(false); }
  }
  return <section className="system-localities locality-rooms" aria-label="Salas e permissões">
    <header className="locality-section-heading"><span className="locality-icon"><UiIcon name="lock" /></span><div><h3>Salas e permissões</h3><p>Defina os espaços, quem pode entrar e quantas vagas estão disponíveis.</p></div></header>
    {error && <p role="alert">{error}<button onClick={() => setReload(value => value + 1)}>Tentar novamente</button></p>}
    {loading ? <BifrostLoading variant="panel" label="Carregando salas…" /> : <>
      {canCreateRooms && <form className="room-settings-form locality-create-form" onSubmit={event=>{event.preventDefault();if(drafts&&selected)drafts.requestNavigation(()=>{void create();},['room-'+selected]);else void create();}}>
        <header className="locality-form-heading"><UiIcon name="location" /><div><h4>Criar sala</h4><p>Um novo espaço para as histórias do seu sistema.</p></div></header>
        <div className="locality-create-fields">
          <label>Nome<input required maxLength={80} placeholder="Ex.: Taverna da Aurora" disabled={busy} value={name} onChange={event => setName(event.target.value)} /></label>
          <label>Descrição <span className="locality-optional">Opcional</span><textarea maxLength={2000} rows={2} placeholder="Conte um pouco sobre este espaço…" disabled={busy} value={description} onChange={event => setDescription(event.target.value)} /></label>
        </div>
        <footer className="locality-form-actions"><span><UiIcon name="lock" />Configure as permissões após criar.</span><button className="primary" disabled={busy || !name.trim()}>{busy ? <BifrostLoading variant="inline" label="Criando…" /> : <><UiIcon name="plus" />Criar sala</>}</button></footer>
      </form>}
      <div className="locality-directory-heading"><h4><UiIcon name="location" />Salas do sistema</h4><span className="locality-count">{visibleRooms.length} {visibleRooms.length === 1 ? 'sala' : 'salas'}</span></div>
      <ul className="room-directory locality-room-list">{visibleRooms.map(room => <li key={room.id} className={selected === room.id ? 'is-selected' : undefined}>
        <span className="locality-icon"><UiIcon name="message" /></span>
        <div className="locality-room-identity"><strong>{room.name}</strong>{room.description && <p>{room.description}</p>}</div>
        <span className="locality-occupancy"><UiIcon name="users" />{room.player_count} / {room.max_players ?? 'sem limite'} jogadores</span>
        {room.can_manage && <button className="secondary locality-configure" type="button" aria-pressed={selected === room.id} onClick={() => drafts?drafts.requestNavigation(()=>setSelected(room.id),selected?['room-'+selected]:[]):setSelected(room.id)}><UiIcon name="settings" />Configurar sala {room.name}</button>}</li>)}</ul>
      {!error && visibleRooms.length === 0 && <div className="locality-empty"><span className="locality-icon"><UiIcon name="location" /></span><div><strong>Nenhuma sala disponível.</strong><p>As salas do sistema aparecerão aqui para você acompanhar o acesso e as vagas.</p></div></div>}
    </>}
    {selected && roomsSystemId === systemId && <RoomSettingsEditor key={selected} chatId={selected} onSaved={()=>{if(onSaved)onSaved();else setReload(value=>value+1);}} onClose={() => setSelected(null)} />}
  </section>;
}
