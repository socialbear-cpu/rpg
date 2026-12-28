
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
  character_id: string | null;
  author_name?: string;
  content: string;
  created_at: string;
}

export interface ChatPresentation {
  theme:'night'|'forest'|'ember';
  rules:string;
  notice:string;
}

export interface MasterLobby {
  matches?: {arena:string;first:string;second:string;decision:'active'|'cancel'|'first'|'second'}[];
  presentation?:ChatPresentation;
  title: string;
  rooms: { id: string; name: string }[];
  members: string[];
  chat: string | null;
  messages: ChatMessage[];
  phase: 'idle' | 'playing' | 'paused' | 'ended';
}

export interface ChatFeed {
  presentation?:ChatPresentation;
  messages: ChatMessage[];
  participants?: {id:string; name:string; role:string; online?:boolean}[];
  commands?: {name:string; effect:'message'|'duel'}[];
}

export interface CampaignDirectory {
  profiles:{own:boolean;name:string;published:boolean;bio:string;guild:string;gallery:string[];quests:number;victories:number}[];
  history:{saved:string;bio:string;guild:string;published:boolean}[];
}

export interface CampaignAuctions {
  currency:string;
  result:'ok'|'sold'|'void';
  items:{id:string;name:string}[];
  offers:{id:string;name:string;own:boolean;leading:boolean;amount:number;has_bid:boolean;deadline:string}[];
}
