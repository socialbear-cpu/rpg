import type { SystemCharacter, CreateCharacterInput } from '@rpg/contracts/http/characters';
export type { SystemCharacter, CreateCharacterInput };
import { authenticatedRequest, jsonRequest } from './client';

export function getSystemCharacters(systemId: string) {
  return authenticatedRequest<{ characters: SystemCharacter[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters`,
  );
}

export function createSystemCharacter(systemId: string, input: CreateCharacterInput) {
  return jsonRequest<{ character: SystemCharacter }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters`,
    'POST', input,
  );
}
