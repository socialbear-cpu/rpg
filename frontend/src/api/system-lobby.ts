import type { LobbyRoomKind, LobbyRoom, SystemLobbyData, LobbyRoomInput } from '@rpg/contracts/http/system-lobby';
export type { LobbyRoomKind, LobbyRoom, SystemLobbyData, LobbyRoomInput };
import type { SystemLobbyMessage } from './voice';
import { authenticatedRequest, jsonRequest } from './client';

function adminPath(systemId: string) { return `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/localities`; }
export function getAdministrativeLocalities(systemId: string) { return authenticatedRequest<SystemLobbyData>(adminPath(systemId)); }
export function createAdministrativeLocality(systemId: string, input: LobbyRoomInput) { return jsonRequest<{ room: LobbyRoom }>(adminPath(systemId), 'POST', input); }
export function configureAdministrativeLocality(systemId: string, roomId: string, input: { kind: LobbyRoomKind; featured: boolean }) { return jsonRequest<{ room: LobbyRoom }>(adminPath(systemId) + '/' + encodeURIComponent(roomId), 'PUT', input); }

function systemLobbyPath(systemId: string, characterId: string) { return `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/lobby`; }
export function getSystemLobby(systemId: string, characterId: string) { return authenticatedRequest<SystemLobbyData>(systemLobbyPath(systemId, characterId)); }
export function sendLobbyMessage(systemId: string, characterId: string, content: string) { return jsonRequest<{ message: SystemLobbyMessage }>(systemLobbyPath(systemId, characterId) + '/messages', 'POST', { content }); }
export function createLobbyRoom(systemId: string, characterId: string, input: LobbyRoomInput) { return jsonRequest<{ room: LobbyRoom }>(systemLobbyPath(systemId, characterId) + '/rooms', 'POST', input); }
export function configureLobbyRoom(systemId: string, characterId: string, roomId: string, input: { kind: LobbyRoomKind; featured: boolean }) { return jsonRequest<{ room: LobbyRoom }>(systemLobbyPath(systemId, characterId) + `/rooms/${encodeURIComponent(roomId)}`, 'PUT', input); }
