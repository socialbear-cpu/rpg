'use client';

import { useRef, useState } from 'react';
import type { LobbyRoom, VoiceTable } from '../../api';
import { UiIcon } from '../shell/ui-icon';
import { canReviewVoiceTable } from '../voice-lobby/voice-lobby-panel';
import { LocalityImage } from './locality-image';

export function filterLocalities(rooms: LobbyRoom[], query = '') {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  const search = normalize(query);
  return rooms.filter(room => room.kind === 'locality' && room.is_visible !== false && normalize(room.chat.name).includes(search))
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || Number(b.featured) - Number(a.featured) || a.chat.name.localeCompare(b.chat.name, 'pt-BR') || a.chat.id.localeCompare(b.chat.id));
}

export function resolveLobbyRoom(rooms: LobbyRoom[], selectedId: string | null) {
  return rooms.find(room => room.chat.id === selectedId) ?? null;
}

export function LobbyDirectory({ rooms, selectedId, onSelect, onCreate, onConfigure }: {
  rooms: LobbyRoom[]; selectedId: string | null; onSelect: (id: string) => void;
  onCreate?: () => void; onConfigure?: (room: LobbyRoom) => void;
}) {
  const [query, setQuery] = useState('');
  const directory = useRef<HTMLDetailsElement>(null);
  const localities = filterLocalities(rooms);
  const results = filterLocalities(rooms, query);
  function choose(id: string) { if (directory.current) directory.current.open = false; onSelect(id); }
  function renderRoom(room: LobbyRoom) {
    return <div className="unified-locality" key={room.chat.id}>
      <button type="button" aria-pressed={selectedId === room.chat.id} onClick={() => choose(room.chat.id)}>
        {room.image_path ? <LocalityImage systemId={room.chat.game_system_id} roomId={room.chat.id} alt="" className="admin-locality-image"/> : <UiIcon name={room.kind === 'arena' ? 'swords' : 'location'} />}<span><strong>{room.chat.name}</strong><small>{room.kind === 'arena' ? 'Chat de combate · Jogador × jogador' : `${room.chat.player_count} personagens`}</small></span>
      </button>
      {onConfigure && <button className="unified-room-settings" type="button" aria-label={`Organizar ${room.chat.name}`} onClick={() => onConfigure(room)}><UiIcon name="settings" /></button>}
    </div>;
  }
  return <section className="unified-directory" aria-labelledby="unified-world-heading">
    <header className="unified-section-heading"><h2 id="unified-world-heading">Explore o mundo</h2>{onCreate && <button type="button" onClick={onCreate}>Criar localidade</button>}</header>
    <p className="unified-caption">Localidades e encontros entre personagens.</p>
    <div className="unified-localities">{localities.slice(0, 4).map(renderRoom)}</div>
    {localities.length === 0 && <p className="unified-empty">Nenhuma localidade disponível para este personagem.</p>}
    {localities.length > 4 && <details className="unified-all-localities" ref={directory}><summary>Ver todas ({localities.length})</summary>
      <div className="unified-locality-panel"><label>Buscar localidade<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nome da localidade…" /></label>
        <div className="unified-localities">{results.map(renderRoom)}</div>
        <p className="unified-caption" role="status">{results.length ? `${results.length} localidades encontradas` : 'Nenhuma localidade encontrada.'}</p>
      </div>
    </details>}
    <div className="unified-arenas">{rooms.filter(room => room.kind === 'arena' && room.is_visible !== false).sort((a,b)=>(a.sort_order??0)-(b.sort_order??0)).map(renderRoom)}</div>
  </section>;
}

export function LobbyTables({ rooms, tables, busy, onSelectText, onSelectVoice, onConfigure, onCreate }: {
  rooms: LobbyRoom[]; tables: VoiceTable[]; busy: boolean;
  onSelectText: (id: string) => void; onSelectVoice: (table: VoiceTable) => void;
  onConfigure?: (room: LobbyRoom) => void; onCreate?: () => void;
}) {
  const textTables = rooms.filter(room => room.kind === 'table' && room.is_visible !== false).sort((a,b)=>(a.sort_order??0)-(b.sort_order??0));
  return <section className="unified-tables" aria-labelledby="unified-tables-heading">
    <header className="unified-section-heading"><h2 id="unified-tables-heading">Mesas com mestre</h2>{onCreate && <button type="button" onClick={onCreate}>Criar mesa</button>}</header>
    <p className="unified-caption">Aventuras conduzidas por texto ou voz.</p>
    {textTables.length === 0 && tables.length === 0 && <p className="unified-empty">Nenhuma mesa disponível.</p>}
    {textTables.map(room => <article className="unified-table" key={room.chat.id}>
      <header><span><UiIcon name="text" />Mesa · Texto</span><small>{room.chat.player_count} / {room.chat.max_players ?? 'sem limite'} participantes</small></header>
      <h3>{room.chat.name}</h3>{room.chat.description && <p>{room.chat.description}</p>}
      <footer><small>Mestre: {room.host_name}</small><div>{onConfigure && <button type="button" aria-label={`Organizar ${room.chat.name}`} onClick={() => onConfigure(room)}><UiIcon name="settings" /></button>}<button type="button" onClick={() => onSelectText(room.chat.id)}>Ver mesa <UiIcon name="next" /></button></div></footer>
    </article>)}
    {tables.map(table => {
      const room = table.chat;
      const full = room.max_players !== null && room.player_count >= room.max_players && !room.has_player_seat;
      const review = canReviewVoiceTable(table);
      return <article className="unified-table" key={room.id}>
        <header><span><UiIcon name="microphone" />Mesa · Voz</span><small>{room.player_count} / {room.max_players ?? 'sem limite'} participantes</small></header>
        <h3>{room.name}</h3>{room.description && <p>{room.description}</p>}
        <p className="unified-caption">{table.phase === 'closed' ? 'Encerrada' : table.phase === 'playing' ? 'Em sessão' : 'Reunindo o grupo'} · Voz em aplicativo externo</p>
        <footer><small>Mestre: {table.host_name}</small><button type="button" disabled={busy || (!review && (table.phase === 'closed' || full || !room.permissions.enter))} onClick={() => onSelectVoice(table)}>{review ? 'Ver mesa' : table.phase === 'closed' ? 'Mesa encerrada' : room.is_member ? 'Voltar à mesa' : full ? 'Mesa completa' : 'Entrar na mesa'}</button></footer>
      </article>;
    })}
  </section>;
}
