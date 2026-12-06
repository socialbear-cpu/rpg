import type { SocialProfile, FriendRequestItem, FriendItem, FriendshipList, SocialInvitationItem, SocialInvitationList, PublicPlayerProfile, PublicPlayerSystem, ProfileComment } from '@rpg/contracts/http/social';
export type { SocialProfile, FriendRequestItem, FriendItem, FriendshipList, SocialInvitationItem, SocialInvitationList, PublicPlayerProfile, PublicPlayerSystem, ProfileComment };
import type { Profile } from './profile';
import { authenticatedRequest, jsonRequest } from './client';

export function getPublicPlayerProfile(username: string) { return authenticatedRequest<{ profile: PublicPlayerProfile; systems: PublicPlayerSystem[] }>(`/api/v1/social/profiles/${encodeURIComponent(username)}`); }

export function getProfileComments(username: string) { return authenticatedRequest<{ comments: ProfileComment[] }>(`/api/v1/social/profiles/${encodeURIComponent(username)}/comments`); }

export function postProfileComment(username: string, content: string) { return jsonRequest<{ status: string; id: string }>(`/api/v1/social/profiles/${encodeURIComponent(username)}/comments`, 'POST', { content }); }

export function deleteProfileComment(id: string) { return authenticatedRequest<{ status: string }>(`/api/v1/social/comments/${encodeURIComponent(id)}`, { method: 'DELETE' }); }

export function searchSocialProfiles(query: string) { return authenticatedRequest<{ results: SocialProfile[] }>(`/api/v1/social/search?q=${encodeURIComponent(query)}`); }

export function getMyFriends() { return authenticatedRequest<FriendshipList>('/api/v1/me/friends'); }

export function getSocialInvitations() { return authenticatedRequest<SocialInvitationList>('/api/v1/me/social-invitations'); }

export function sendFriendRequest(userId: string) { return jsonRequest<{ status: string }>('/api/v1/friend-requests', 'POST', { recipient_user_id: userId }); }

export function respondToFriendRequest(id: string, decision: 'accept' | 'decline' | 'cancel') { return jsonRequest<{ status: string }>(`/api/v1/friend-requests/${encodeURIComponent(id)}/respond`, 'POST', { decision }); }

export function removeMyFriend(userId: string) { return authenticatedRequest<{ status: string }>(`/api/v1/me/friends/${encodeURIComponent(userId)}`, { method: 'DELETE' }); }

export function createSystemFriendInvitation(systemId: string, friendUserId: string) { return jsonRequest<{ status: string }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/invitations`, 'POST', { friend_user_id: friendUserId }); }

export function createChatFriendInvitation(chatId: string, friendUserId: string) { return jsonRequest<{ status: string }>(`/api/v1/chats/${encodeURIComponent(chatId)}/invitations`, 'POST', { friend_user_id: friendUserId }); }

export function respondToSocialInvitation(id: string, decision: 'approve' | 'decline' | 'accept' | 'cancel', characterId?: string) { return jsonRequest<{ status: string }>(`/api/v1/social-invitations/${encodeURIComponent(id)}/respond`, 'POST', { decision, ...(characterId ? { character_id: characterId } : {}) }); }
