import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { LobbyRoom } from '../src/api';
import { filterLocalities, LobbyDirectory, resolveLobbyRoom } from '../src/features/system-lobby/lobby-directory';

function room(id: string, name: string, kind: LobbyRoom['kind'] = 'locality', featured = false): LobbyRoom {
  return { kind, featured, host_name: 'Mestre', chat: { id, game_system_id: 'system', name, description: null, status: 'active', created_at: '2026-12-05T00:00:00Z', max_players: null, player_count: 0, permissions: { view: true, enter: true, write: true }, is_member: false, has_player_seat: false, can_manage: false } };
}
const rooms = [room('a', 'Academia'), room('b', 'Bosque'), room('c', 'Campo'), room('d', 'Distrito'), room('e', 'Portão', 'locality', true), room('f', 'Hospital', 'locality', true), room('arena', 'Arena', 'arena'), room('table', 'Aventura', 'table')];

describe('unified lobby directory', () => {
  it('prioritizes owner highlights and keeps arena/tables outside the locality list', () => {
    expect(filterLocalities(rooms).slice(0, 4).map(item => item.chat.id)).toEqual(['f', 'e', 'a', 'b']);
    expect(filterLocalities(rooms)).toHaveLength(6);
    const html = renderToStaticMarkup(createElement(LobbyDirectory, { rooms, selectedId: null, onSelect: vi.fn() }));
    expect(html).toContain('Ver todas (6)');
    expect(html).toContain('Chat de combate');
    expect(html).not.toContain('Aventura');
    expect(html).not.toContain('Criar localidade');
  });
  it('searches all localities without accents and returns an empty result honestly', () => {
    expect(filterLocalities(rooms, ' PORTAO ').map(item => item.chat.id)).toEqual(['e']);
    expect(filterLocalities(rooms, 'inexistente')).toEqual([]);
  });
  it('does not infer room kind from its name', () => {
    expect(filterLocalities([room('legacy', 'Arena')])).toHaveLength(1);
  });
  it('accepts only a room still returned for this character and system', () => {
    expect(resolveLobbyRoom(rooms, 'arena')?.kind).toBe('arena');
    expect(resolveLobbyRoom([], 'arena')).toBeNull();
    expect(resolveLobbyRoom(rooms, 'foreign-room')).toBeNull();
  });
  it('handles an empty world without invented localities', () => {
    const html = renderToStaticMarkup(createElement(LobbyDirectory, { rooms: [], selectedId: null, onSelect: vi.fn(), onCreate: vi.fn() }));
    expect(html).toContain('Nenhuma localidade');
    expect(html).toContain('Criar localidade');
    expect(html).not.toContain('Vila da Folha');
  });
});
