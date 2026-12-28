import type{SystemModuleFlags}from'./system-modules.js';
import type { CharacterSheetDefinition } from './sheets.js';
export interface GameSystem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_active?: boolean;
  is_public?: boolean;
  access_mode?: 'public'|'password'|'invite_only'|'approval';
  access_revision?: number;
  modules?: SystemModuleFlags;
  modules_revision?: number;
  cover_image_path?: string | null;
  cover_focus_x?: number;
  cover_focus_y?: number;
  tags?: SystemTagOption[];
  play_mode?: GameSystemPlayMode;
}

export interface SystemTagOption {
  slug: string;
  label: string;
}

export type GameSystemPlayMode = Array<'text' | 'voice'>;

export type UpdateGameSystemInput = Pick<GameSystem, 'name' | 'description' | 'is_public'> & {
  password?: string;
  play_mode: GameSystemPlayMode;
  tags: string[];
  cover_image_path: string | null;
  cover_focus_x: number;
  cover_focus_y: number;
};

export interface CreateGameSystemInput {
  access_mode?: 'public' | 'approval' | 'invite_only' | 'password';
  password?: string;
  name: string;
  description?: string | null;
  definition: CharacterSheetDefinition;
  play_mode: GameSystemPlayMode;
  tags: string[];
}

export type SystemRole = 'owner' | 'mod' | 'user';

export interface SystemMembership {
  game_system_id: string;
  game_system_name: string;
  role: SystemRole;
}

export interface SystemMemberships {
  is_platform_admin: boolean;
  memberships: SystemMembership[];
}

export interface SystemMemberCharacterSearchResult {
  user_id: string;
  character_name: string;
  display_name: string;
}

export interface SystemManagementContext {
  system: GameSystem;
  access: SystemMemberships;
  capabilities: {
    enter: boolean;
    manageSettings: boolean;
    configureRooms: boolean;
    createRooms: boolean;
    organizeLocalities: boolean;
  };
}
