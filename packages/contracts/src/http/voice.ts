import type { Chat } from './chats.js';
export interface VoiceParticipant { character_id: string; character_name: string; x: number; y: number; }

export interface VoiceTable {
  chat: Chat; host_name: string; phase: 'waiting' | 'playing' | 'closed';
  scene: 'ruins' | 'forest'; scene_image_url: string | null; participants: VoiceParticipant[];
}

export interface SystemLobbyMessage { id: string; character_id: string; character_name: string; content: string; created_at: string; }

export interface VoiceLobbyData { can_manage: boolean; tables: VoiceTable[]; messages: SystemLobbyMessage[]; }

export interface VoiceTableUpdate { phase?: VoiceTable['phase']; scene?: VoiceTable['scene']; scene_image_url?: string | null; tokens?: { character_id: string; x: number; y: number }[]; }

export interface SharedActionRoll { message_id: string; }
