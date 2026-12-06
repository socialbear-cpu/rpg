
export type LobbySectionId = typeof lobbySectionIds[number];

export interface SystemLobbySettings {
  section_order: LobbySectionId[];
  hidden_sections: LobbySectionId[];
  welcome_title: string;
  welcome_message: string;
  accent_color: string;
}
import type { lobbySectionIds } from '../lobby-settings.js';
