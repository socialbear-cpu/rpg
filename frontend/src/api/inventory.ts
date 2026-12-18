import type { CharacterInventoryStack, CharacterInventory } from '@rpg/contracts/http/inventory';
import type { CharacterEquipment, EquipmentChange, EquipmentChangeResult } from '@rpg/contracts/http/equipment';
import type { ItemConsumption, ItemConsumptionResult } from '@rpg/contracts/http/item-rules';
export type { CharacterInventoryStack, CharacterInventory };
import type { SystemCharacter } from './characters';
import { authenticatedRequest, jsonRequest } from './client';

export function getMyCharacterInventory(characterId: string) {
  return authenticatedRequest<CharacterInventory>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/inventory`,
  );
}

export function getCharacterEquipment(systemId: string, characterId: string, signal: AbortSignal) {
  return authenticatedRequest<CharacterEquipment>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/equipment`, { signal },
  );
}

export function changeCharacterEquipment(systemId: string, characterId: string, input: EquipmentChange) {
  return jsonRequest<EquipmentChangeResult>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/equipment`, 'POST', input,
  );
}

export function consumeCharacterItem(systemId: string, characterId: string, input: ItemConsumption) {
  return jsonRequest<ItemConsumptionResult>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/inventory/consume`, 'POST', input,
  );
}
