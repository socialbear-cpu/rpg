import { getMessageSummaries, getCharacterChatMessages, getDirectConversations, getDirectMessages, getMyProfile, getMySystemMemberships, getSocialGroup, getSocialGroups, getSystemCharacters, getSystemChats } from '../../api';

interface InboxSummary {
  id: string; name: string; source: string; preview: string; updatedAt: string; incomingAt: string;
}
export type MessageInboxEntry = InboxSummary & ({ type: 'direct' | 'group' } | { type: 'system'; systemId: string; systemName: string });
export type MessageReadMarkers = Record<string, string>;
export const messageEntryKey = (entry: Pick<MessageInboxEntry, 'type' | 'id'>) => `${entry.type}:${entry.id}`;

export function filterMessageInbox(entries: MessageInboxEntry[], query: string, type: 'all' | MessageInboxEntry['type']) {
  const needle = query.trim().toLocaleLowerCase('pt-BR');
  return entries.filter(entry => (type === 'all' || entry.type === type) && `${entry.name} ${entry.source} ${entry.preview}`.toLocaleLowerCase('pt-BR').includes(needle));
}

export function unreadMessageEntries(entries: MessageInboxEntry[], markers: MessageReadMarkers) {
  return entries.filter(entry => entry.incomingAt && entry.incomingAt > (markers[messageEntryKey(entry)] ?? ''));
}

export function updateInboxAfterSend(entries: MessageInboxEntry[], key: string, content: string, createdAt: string) {
  return entries.map(entry => messageEntryKey(entry) === key ? { ...entry, preview: content, updatedAt: createdAt, incomingAt: '' } : entry)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name, 'pt-BR'));
}

export async function loadMessageInbox() {
  // One queue per load; no cached data or identity is shared between sessions.
  let active = 0;
  const waiting: (() => void)[] = [];
  async function read<T>(operation: () => Promise<T>): Promise<T> {
    if (active >= 4) await new Promise<void>(resolve => waiting.push(resolve));
    else active += 1;
    try { return await operation(); }
    finally {
      const next = waiting.shift();
      if (next) next();
      else active -= 1;
    }
  }
  // A 404 identifies an older API. Never fan out after a denial or an outage.
  function legacy<T>(error: unknown, load: () => Promise<T>) {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) return read(load);
    throw error;
  }
  const [profile, sections] = await Promise.all([read(getMyProfile), Promise.allSettled([
    read(getDirectConversations),
    read(() => getMessageSummaries('group')).catch(error => legacy(error, getSocialGroups)),
    read(() => getMessageSummaries('system')).catch(error => legacy(error, getMySystemMemberships)),
  ])]);
  const [inboxResult, groupsResult, systemsResult] = sections;
  const inbox = inboxResult.status === 'fulfilled' ? inboxResult.value : { conversations: [] };
  const collection = groupsResult.status === 'fulfilled' ? groupsResult.value : { groups: [] };
  const systems = systemsResult.status === 'fulfilled' ? systemsResult.value : { memberships: [] };
  let partialFailure = sections.some(result => result.status === 'rejected');
  const entries: MessageInboxEntry[] = [];
  if ('entries' in collection) {
    for (const entry of collection.entries) entries.push({ ...entry, type: 'group', source: 'Grupo', incomingAt: entry.incomingAt ?? '' });
  }
  if ('entries' in systems) {
    for (const entry of systems.entries) entries.push({ ...entry, type: 'system', source: 'Sistema · ' + entry.systemName, incomingAt: entry.incomingAt ?? '' });
  }
  await Promise.all([
    ...inbox.conversations.map(async direct => {
      let preview = direct.content, updatedAt = direct.created_at, incomingAt = direct.sender_user_id === direct.user_id ? direct.created_at : '';
      if (!direct.sender_user_id) try {
        const last = (await read(() => getDirectMessages(direct.user_id))).messages.at(-1);
        if (last) { preview = last.content; updatedAt = last.created_at; incomingAt = last.sender_user_id !== profile.user_id ? last.created_at : ''; }
      } catch { partialFailure = true; }
      entries.push({ type: 'direct', id: direct.user_id, name: direct.display_name ?? direct.username ?? 'Jogador', source: 'Mensagem direta', preview, updatedAt, incomingAt });
    }),
    ...('groups' in collection ? collection.groups : []).map(async group => {
      let preview = '', updatedAt = group.created_at, incomingAt = '';
      try {
        const last = (await read(() => getSocialGroup(group.id))).messages.at(-1);
        if (last) { preview = last.content; updatedAt = last.created_at; incomingAt = last.sender_user_id !== profile.user_id ? last.created_at : ''; }
      } catch { partialFailure = true; }
      entries.push({ type: 'group', id: group.id, name: group.name, source: 'Grupo', preview, updatedAt, incomingAt });
    }),
    ...('memberships' in systems ? systems.memberships : []).map(async system => {
      try {
        const [rooms, characters] = await Promise.all([read(() => getSystemChats(system.game_system_id)), read(() => getSystemCharacters(system.game_system_id))]);
        const owned = characters.characters.filter(character => character.game_system_id === system.game_system_id && character.status === 'active');
        await Promise.all(rooms.chats.filter(room => room.permissions.view).map(async room => {
          let preview = '', updatedAt = room.created_at, incomingAt = '';
          if (owned[0]) {
            try {
              const last = (await read(() => getCharacterChatMessages(owned[0].id, room.id))).messages.at(-1);
              if (last) { preview = last.content; updatedAt = last.created_at; incomingAt = !owned.some(character => character.id === last.character_id) ? last.created_at : ''; }
            } catch { partialFailure = true; }
          }
          entries.push({ type: 'system', id: room.id, systemId: system.game_system_id, systemName: system.game_system_name, name: room.name, source: `Sistema · ${system.game_system_name}`, preview, updatedAt, incomingAt });
        }));
      } catch { partialFailure = true; }
    }),
  ]);
  entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name, 'pt-BR'));
  return { profile, entries, warning: partialFailure ? 'Algumas conversas não puderam ser atualizadas. Tente atualizar novamente.' : '' };
}

export function readMessageMarkers(userId: string): MessageReadMarkers {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(`bifrost:message-reads:${userId}`) ?? '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, value]) => typeof value === 'string'));
  } catch { return {}; }
}

export function saveMessageMarkers(userId: string, markers: MessageReadMarkers) {
  try { localStorage.setItem(`bifrost:message-reads:${userId}`, JSON.stringify(markers)); } catch { /* Reading still works when storage is unavailable. */ }
}
