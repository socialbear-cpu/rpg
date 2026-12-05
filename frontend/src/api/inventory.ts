import type { CharacterInventoryStack, CharacterInventory } from '@rpg/contracts/http/inventory';
export type { CharacterInventoryStack, CharacterInventory };
import type { SystemCharacter } from './characters';
import { authenticatedRequest } from './client';

export function getMyCharacterInventory(characterId: string) {
  return authenticatedRequest<CharacterInventory>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/inventory`,
  );
}
