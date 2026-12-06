import type { Profile } from './profile.js';
export interface SocialProfile extends Omit<Profile, 'username'> { username: string; }

export interface FriendRequestItem extends SocialProfile { id: string; created_at: string; }

export interface FriendItem extends SocialProfile { since: string; }

export interface FriendshipList { friends: FriendItem[]; incoming_requests: FriendRequestItem[]; outgoing_requests: FriendRequestItem[]; }

export interface SocialInvitationItem {
  id: string; game_system_id: string; chat_id: string | null; system_name: string; chat_name: string | null;
  username: string; display_name: string; created_at: string; status: string; inviter_user_id?: string; invitee_user_id?: string;
}

export interface SocialInvitationList { owner_approvals: SocialInvitationItem[]; recipient_invitations: SocialInvitationItem[]; }

export interface PublicPlayerProfile extends Omit<Profile, 'phone' | 'username' | 'username_change_used'> { username: string; }

export interface PublicPlayerSystem { id: string; name: string; description: string | null; }

export interface ProfileComment { id: string; content: string; created_at: string; author_user_id: string; author_username: string; author_display_name: string; author_avatar_url: string | null; }
