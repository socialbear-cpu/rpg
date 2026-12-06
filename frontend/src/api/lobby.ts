import { authenticatedRequest } from './client';

export function heartbeatSystemLobbyPresence(systemId: string) {
  return authenticatedRequest<{ online_count: number }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/lobby-presence/heartbeat`, { method: 'POST' });
}
