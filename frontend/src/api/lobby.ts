import type { LobbySectionId, SystemLobbySettings } from '@rpg/contracts/http/lobby';
export type { LobbySectionId, SystemLobbySettings };
import { authenticatedRequest, jsonRequest } from './client';

export const lobbySectionIds = ['system-presentation', 'matchmaking', 'store', 'chat', 'events', 'character-sheet'] as const;

export const defaultSystemLobbySettings: SystemLobbySettings = {
  section_order: [...lobbySectionIds],
  hidden_sections: [],
  welcome_title: 'Bem-vinda à campanha',
  welcome_message: 'Veja as salas, conversas e próximos encontros do sistema.',
  accent_color: '#8B5CF6',
};

export function getSystemLobbySettings(systemId: string) {
  return authenticatedRequest<{ settings: SystemLobbySettings }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/lobby-settings`);
}

export function updateSystemLobbySettings(systemId: string, settings: SystemLobbySettings) {
  return jsonRequest<{ settings: SystemLobbySettings }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/lobby-settings`, 'PUT', settings);
}

export function heartbeatSystemLobbyPresence(systemId: string) {
  return authenticatedRequest<{ online_count: number }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/lobby-presence/heartbeat`, { method: 'POST' });
}
