import type { GameSystem, SystemRole } from './systems.js';
import type { RoomSettingsInput } from './chats.js';
import type { SystemEvent } from './events.js';

export type MemberStatus = 'active' | 'suspended' | 'removed';
export type AdministrativeLocationKind = 'locality' | 'arena' | 'voice';
export interface AdministrativeCharacter { id: string; name: string; status: string; }
export interface AdministrativeMember {
  user_id: string; username: string | null; display_name: string; role: SystemRole;
  status: MemberStatus; joined_at: string; characters: AdministrativeCharacter[];
}
export interface AdministrativeActivity {
  id: number; actor_name: string; action: string; resource_id: string | null; occurred_at: string;
}
export interface AdministrativeLocation {
  id: string; name: string; description: string | null; kind: AdministrativeLocationKind;
  status: 'active' | 'archived'; featured: boolean; sort_order: number; is_visible: boolean;
  image_path: string | null; max_players: number | null; player_count: number;
}
export interface AdministrativeLocationDetail {
  location: AdministrativeLocation; settings: RoomSettingsInput;
  members: Array<{ user_id: string; display_name: string; role: SystemRole }>;
  participants: Array<{ user_id: string; display_name: string; characters: AdministrativeCharacter[] }>;
}
export interface AdministrativeLocationInput {
  name: string; description: string | null; kind: AdministrativeLocationKind;
  featured: boolean; sort_order: number; is_visible: boolean; image_path: string | null;
  max_players: number | null; roles: RoomSettingsInput['roles']; users: RoomSettingsInput['users'];
}
export interface AdministrativeOverview {
  counts: { members: number; characters: number; localities: number };
  upcoming_events: SystemEvent[]; activities: AdministrativeActivity[]; pending_configuration: string[];
}
export interface ModeratorPermissions {
  revision: number;
  permissions: ('edit' | 'order' | 'archive' | 'remove')[];
}
export interface AdministrativeMemberPage { moderation?: ModeratorPermissions; members: AdministrativeMember[]; total: number; page: number; page_size: number; }
export interface AdministrativeLocationPage { moderation?: ModeratorPermissions; locations: AdministrativeLocation[]; total: number; page: number; page_size: number; }
export interface AdministrativeActivityPage { activities: AdministrativeActivity[]; }
export interface AdministrativeListQuery {
  query?: string; page?: number; page_size?: number; role?: SystemRole; member_status?: MemberStatus;
  kind?: AdministrativeLocationKind; location_status?: 'active' | 'archived'; availability?: 'available' | 'full';
}
export interface AdministrativeMutation { status: 'ok'; location_id?: string; }
export interface AdministrativePreview { system: GameSystem; }
