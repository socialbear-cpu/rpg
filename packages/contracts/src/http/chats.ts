
export interface Chat {
  id: string;
  game_system_id: string;
  name: string;
  description: string | null;
  status: string;
  created_at: string;
  max_players: number | null;
  player_count: number;
  permissions: { view: boolean; enter: boolean; write: boolean };
  is_member: boolean;
  has_player_seat: boolean;
  can_manage: boolean;
}

export interface RoomRoleRule { role: 'owner' | 'mod' | 'user'; view: boolean; enter: boolean; write: boolean; }

export interface RoomUserRule { user_id: string; view: boolean | null; enter: boolean | null; write: boolean | null; }

export interface RoomSettingsInput { max_players: number | null; roles: RoomRoleRule[]; users: RoomUserRule[]; }

export interface RoomSettings extends Omit<RoomSettingsInput, 'max_players'> { chat: Chat; members: { user_id: string; display_name: string; role: string }[]; }

export interface ChatMessage {
  id: string;
  chat_id: string;
  character_id: string;
  content: string;
  created_at: string;
}
