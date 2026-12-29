import { useEffect } from 'react';
import { getSystemCharacters, getSystemLobby, getVoiceLobby } from '../../api';
import { sessionUserId } from '../../supabase-auth';
import { recordRecentSystem } from './recent-systems';

type Mode = 'chat' | 'voice';
type Adventure = { characterId: string; mode: Mode; roomId: string | null };
const key = (user: string, system: string) => 'bifrost:adventure:v1:' + JSON.stringify([user, system]);
const valid = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{1,128}$/.test(id);

export function saveAdventure(user: string, system: string, value: Adventure) {
  try {
    window.localStorage.setItem(key(user, system), JSON.stringify(value));
    recordRecentSystem(user, system);
  } catch { /* Storage may be disabled. The game remains available. */ }
}

export function useAdventure(system: string, characterId: string, mode: Mode, roomId: string | null, ready: boolean) {
  useEffect(() => {
    const user = ready && sessionUserId();
    if (user) saveAdventure(user, system, { characterId, mode, roomId });
  }, [system, characterId, mode, roomId, ready]);
}

export function readAdventure(user: string, system: string): Adventure | null {
  try {
    const raw = window.localStorage.getItem(key(user, system));
    if (!raw || raw.length > 512) return null;
    const value = JSON.parse(raw);
    if (!valid(value?.characterId) || !['chat', 'voice'].includes(value.mode)
      || !(value.roomId === null || valid(value.roomId))) return null;
    return value;
  } catch { return null; }
}

// A saved destination never grants membership or triggers a join, message or roll.
export async function resolveAdventure(system: string, saved: Adventure) {
  const { characterId, roomId, mode } = saved;
  const base = '/systems/' + encodeURIComponent(system);
  const { characters } = await getSystemCharacters(system);
  if (!characters.some(c => c.id === characterId && c.game_system_id === system && c.status === 'active')) {
    return base + '/characters';
  }
  const home = base + '/home/' + encodeURIComponent(characterId);
  if (mode === 'voice') {
    const { tables } = await getVoiceLobby(system, characterId);
    const table = tables.find(t => t.chat.id === roomId && t.chat.is_member && t.chat.permissions.view && t.phase !== 'closed');
    return home + '?mode=voice' + (table ? '&tableId=' + encodeURIComponent(table.chat.id) : roomId ? '&resume=unavailable' : '');
  }
  const { rooms } = await getSystemLobby(system, characterId);
  const room = rooms.find(r => r.chat.id === roomId && r.chat.permissions.view);
  return room ? home + '?chatId=' + encodeURIComponent(room.chat.id) : home;
}
