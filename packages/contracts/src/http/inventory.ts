import type { SystemCharacter } from './characters.js';
export interface CharacterInventoryStack {
  stack_id: string;
  item_id: string;
  item_name: string;
  description: string | null;
  item_type: string;
  rules_data: Record<string, unknown>;
  quantity: number;
  metadata: Record<string, unknown>;
}

export interface CharacterInventory {
  character: Pick<SystemCharacter, 'id' | 'game_system_id' | 'character_name'>;
  stacks: CharacterInventoryStack[];
}
