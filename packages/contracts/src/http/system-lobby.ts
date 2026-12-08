import type { Chat } from './chats.js';
import type { SystemLobbyMessage } from './voice.js';

export type LobbyRoomKind = 'locality' | 'arena' | 'table';
export interface LobbyRoom { chat: Chat; kind: LobbyRoomKind; featured: boolean; host_name: string; image_path?: string | null; sort_order?: number; is_visible?: boolean; }
export interface SystemLobbyData { can_manage: boolean; rooms: LobbyRoom[]; messages: SystemLobbyMessage[]; }
export interface LobbyRoomInput { name: string; description: string; kind: LobbyRoomKind; featured: boolean; max_players: number | null; open_to_members: boolean; }
