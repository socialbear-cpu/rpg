import type { SystemCharacter, CreateCharacterInput, CreateCharacterResult } from '@rpg/contracts/http/characters';
import type { CreationRequests, CreationRollDraft, CreationRollResult, CreationRollSubmission } from '@rpg/contracts/http/creation';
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

const rollsPath = (systemId: string) => `/api/v1/game-systems/${encodeURIComponent(systemId)}/creation-rolls`;

export function getCreationRollDraft(systemId: string, publicationId: string, signal?: AbortSignal) {
  return authenticatedRequest<CreationRollDraft>(`${rollsPath(systemId)}?publication_id=${encodeURIComponent(publicationId)}`, signal ? { signal } : {});
}

export function rollCreationAttribute(systemId: string, input: CreationRollSubmission & { field_key: string; choice?: string }) {
  return jsonRequest<{ revision: number; result: CreationRollResult }>(rollsPath(systemId), 'POST', input);
}

const requestsPath = (systemId: string) => `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-creation-requests`;

export function getCreationRequests(systemId: string, signal: AbortSignal) {
  return authenticatedRequest<CreationRequests>(requestsPath(systemId), { signal });
}

export function decideCreationRequest(systemId: string, requestId: string, decision: 'approved' | 'rejected') {
  return jsonRequest<{ status: 'ok' }>(`${requestsPath(systemId)}/${encodeURIComponent(requestId)}`, 'POST', { decision });
}
