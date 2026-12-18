import type { SystemCharacter, CreateCharacterInput, CreateCharacterResult } from '@rpg/contracts/http/characters';
import type { CreationRequests } from '@rpg/contracts/http/creation';
export type { SystemCharacter, CreateCharacterInput };
import { authenticatedRequest, jsonRequest } from './client';

export function getSystemCharacters(systemId: string) {
  return authenticatedRequest<{ characters: SystemCharacter[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters`,
  );
}

export function createSystemCharacter(systemId: string, input: CreateCharacterInput) {
  return jsonRequest<CreateCharacterResult>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters`,
    'POST', input,
  );
}

const requestsPath = (systemId: string) => `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-creation-requests`;

export function getCreationRequests(systemId: string, signal: AbortSignal) {
  return authenticatedRequest<CreationRequests>(requestsPath(systemId), { signal });
}

export function decideCreationRequest(systemId: string, requestId: string, decision: 'approved' | 'rejected') {
  return jsonRequest<{ status: 'ok' }>(`${requestsPath(systemId)}/${encodeURIComponent(requestId)}`, 'POST', { decision });
}
