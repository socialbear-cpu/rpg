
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
}
