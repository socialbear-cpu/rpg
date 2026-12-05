import type { CharacterSheetFieldType, CharacterSheetField, CharacterSheetOption, CharacterSheetCondition, CharacterSheetVisualElementBase, CharacterSheetVisualElement, CharacterSheetComponentBase, CharacterSheetComponent, CharacterSheetStep, CharacterSheetLayoutMode, CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
export type { CharacterSheetFieldType, CharacterSheetField, CharacterSheetOption, CharacterSheetCondition, CharacterSheetVisualElementBase, CharacterSheetVisualElement, CharacterSheetComponentBase, CharacterSheetComponent, CharacterSheetStep, CharacterSheetLayoutMode, CharacterSheetDefinition };
import { authenticatedRequest, jsonRequest } from './client';

export function getCharacterSheet(systemId: string) {
  return authenticatedRequest<{ game_system_id: string; definition: CharacterSheetDefinition }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-sheet`,
  );
}

export function updateGameSystemCharacterSheet(systemId: string, definition: CharacterSheetDefinition) {
  return jsonRequest<{ definition: CharacterSheetDefinition }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-sheet`,
    'PUT', { definition },
  );
}
