import type { SharedActionRoll, VoiceParticipant, VoiceTable, SystemLobbyMessage, VoiceLobbyData, VoiceTableUpdate } from '@rpg/contracts/http/voice';
export type { VoiceParticipant, VoiceTable, SystemLobbyMessage, VoiceLobbyData, VoiceTableUpdate };
import type { Chat } from './chats';
import { authenticatedRequest, jsonRequest } from './client';

function voiceLobbyPath(systemId: string, characterId: string) { return `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/voice-lobby`; }

export function getVoiceLobby(systemId: string, characterId: string) { return authenticatedRequest<VoiceLobbyData>(voiceLobbyPath(systemId, characterId)); }

export function createVoiceTable(systemId: string, characterId: string, input: { name: string; description: string; max_players: number }) { return jsonRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + '/tables', 'POST', input); }

export function sendSystemLobbyMessage(systemId: string, characterId: string, content: string) { return jsonRequest<{ message: SystemLobbyMessage }>(voiceLobbyPath(systemId, characterId) + '/messages', 'POST', { content }); }

export function getVoiceTable(systemId: string, characterId: string, tableId: string) { return authenticatedRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}`); }

export function joinVoiceTable(systemId: string, characterId: string, tableId: string) { return jsonRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/membership`, 'POST', {}); }

export function leaveVoiceTable(systemId: string, characterId: string, tableId: string) { return authenticatedRequest<{ status: string }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/membership`, { method: 'DELETE' }); }

export function updateVoiceTable(systemId: string, characterId: string, tableId: string, input: VoiceTableUpdate) { return jsonRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}`, 'PATCH', input); }

export function rollVoiceTableDice(systemId: string, characterId: string, tableId: string, input: { faces: number; quantity: number; modifier: number }) { return jsonRequest<{ rolls: number[]; total: number }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/rolls`, 'POST', input); }

export function shareVoiceTableActionRoll(systemId: string, characterId: string, tableId: string, requestId: string) {
  return jsonRequest<SharedActionRoll>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/action-rolls`, 'POST', { request_id: requestId });
}
