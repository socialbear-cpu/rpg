import type { SystemEvent, SystemEventInput } from "@rpg/contracts/system-events";
export type { SystemEvent, SystemEventInput };
import { authenticatedRequest, jsonRequest } from './client';

export function startSystemEvent(systemId: string, eventId: string) {
  return authenticatedRequest<{ event: SystemEvent }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events/${encodeURIComponent(eventId)}/start`, { method: 'POST' });
}

export function getSystemEvents(systemId: string) {
  return authenticatedRequest<{ events: SystemEvent[] }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/events`);
}

export function createSystemEvent(systemId: string, event: SystemEventInput) {
  return jsonRequest<{ event: SystemEvent }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events`, 'POST', event);
}

export function updateSystemEvent(systemId: string, eventId: string, event: SystemEventInput) {
  return jsonRequest<{ event: SystemEvent }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events/${encodeURIComponent(eventId)}`, 'PUT', event);
}

export function deleteSystemEvent(systemId: string, eventId: string) {
  return authenticatedRequest<void>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
}
