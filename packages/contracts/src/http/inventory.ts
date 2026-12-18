import type { SystemCharacter } from './characters.js';
import type { ItemRules } from './item-rules.js';
export interface CharacterInventoryStack {
  stack_id: string;
  item_id: string;
  item_name: string;
  description: string | null;
  item_type: string;
  rules_data: Record<string, unknown>;
  item_rules?: ItemRules | undefined;
  can_consume?: boolean | undefined;
  quantity: number;
  metadata: Record<string, unknown>;
}

export interface CharacterInventory {
  character: Pick<SystemCharacter, 'id' | 'game_system_id' | 'character_name'>;
  stacks: CharacterInventoryStack[];
}
