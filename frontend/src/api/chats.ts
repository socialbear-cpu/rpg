import type { Chat, RoomRoleRule, RoomUserRule, RoomSettingsInput, RoomSettings, ChatMessage } from '@rpg/contracts/http/chats';
export type { Chat, RoomRoleRule, RoomUserRule, RoomSettingsInput, RoomSettings, ChatMessage };
import { jsonRequest, authenticatedRequest } from './client';

export function createSystemChat(systemId: string, input: { name: string; description?: string | null }) {
  return jsonRequest<{ chat: Chat }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/chats`,
    'POST', input,
  );
}

export function getSystemChats(systemId: string) { return authenticatedRequest<{ chats: Chat[] }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/chats`); }

export function getRoomSettings(chatId: string) { return authenticatedRequest<RoomSettings>(`/api/v1/chats/${encodeURIComponent(chatId)}/settings`); }

export function saveRoomSettings(chatId: string, input: RoomSettingsInput) { return jsonRequest<RoomSettings>(`/api/v1/chats/${encodeURIComponent(chatId)}/settings`, 'PUT', input); }

export function joinCharacterChat(characterId: string, chatId: string) { return jsonRequest<{ chat: Chat }>(`/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/membership`, 'POST', {}); }

export function leaveCharacterChat(characterId: string, chatId: string) { return authenticatedRequest<{ status: string }>(`/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/membership`, { method: 'DELETE' }); }

export function getCharacterChats(characterId: string) {
  return authenticatedRequest<{ chats: Chat[] }>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/chats`,
  );
}

export function getCharacterChatMessages(characterId: string, chatId: string) {
  return authenticatedRequest<ChatFeed>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/messages`,
  );
}

export function sendCharacterChatMessage(characterId: string, chatId: string, content: string) {
  return jsonRequest<{ message: ChatMessage }>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/messages`,
    'POST', { content },
  );
}

import type { MasterLobby, ChatFeed, ChatPresentation } from '@rpg/contracts/http/chats';
export type { MasterLobby };
export function masterLobby(systemId: string, chat: string | null, action: 'read' | 'send' | 'playing' | 'paused' | 'ended' | 'presentation' | 'arbitrate', content?: string, presentation?: ChatPresentation | {arena:string;decision:'cancel'|'first'|'second'}) {
  return jsonRequest<MasterLobby>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/master`, 'POST', { chat, action, content, ...presentation });
}
