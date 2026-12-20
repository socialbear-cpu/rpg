import type { CharacterSheetDefinition } from './sheets.js';
import type { CreationRollSubmission } from './creation.js';

export interface SystemCharacter {
  id: string;
  game_system_id: string;
  character_name: string;
  attributes: Record<string, unknown>;
  sheet_revision?: number | undefined;
  status: 'active';
}

export interface CreateCharacterInput {
  character_name: string;
  attributes: Record<string, unknown>;
  system_password?: string;
  creation_template?: string | undefined;
  creation_rolls?: CreationRollSubmission | undefined;
}

export type CreateCharacterResult = { character: SystemCharacter } | { request_id: string; status: 'pending' };

export interface CharacterSheetRecord {
  game_system_id: string;
  character: SystemCharacter;
  definition: CharacterSheetDefinition;
  can_manage: boolean;
}
