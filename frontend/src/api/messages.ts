import type { MessageSummaries, DirectMessage, DirectConversation, SocialGroup, SocialGroupMember, SocialGroupMessage } from "@rpg/contracts/messages";
export type { DirectMessage, DirectConversation, SocialGroup, SocialGroupMember, SocialGroupMessage };
import { authenticatedRequest, jsonRequest } from './client';

export function getMessageSummaries<K extends keyof MessageSummaries>(origin: K) {
  return authenticatedRequest<MessageSummaries[K]>('/api/v1/me/message-summaries/' + origin);
}

export function getDirectConversations() { return authenticatedRequest<{ conversations: DirectConversation[] }>('/api/v1/direct-messages'); }

export function getSocialGroups() { return authenticatedRequest<{ groups: SocialGroup[] }>('/api/v1/social-groups'); }

export function createSocialGroup(name: string, user_ids: string[]) { return jsonRequest<{ group: SocialGroup }>('/api/v1/social-groups', 'POST', { name, user_ids }); }

export function getSocialGroup(id: string) { return authenticatedRequest<{ group: SocialGroup; members: SocialGroupMember[]; messages: SocialGroupMessage[] }>(`/api/v1/social-groups/${encodeURIComponent(id)}`); }

export function renameSocialGroup(id: string, name: string) { return jsonRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}`, 'PATCH', { name }); }

export function sendSocialGroupMessage(id: string, content: string) { return jsonRequest<{ message: SocialGroupMessage }>(`/api/v1/social-groups/${encodeURIComponent(id)}/messages`, 'POST', { content }); }

export function changeSocialGroupMember(id: string, userId: string, add: boolean) { return authenticatedRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, { method: add ? 'PUT' : 'DELETE' }); }

export function transferSocialGroup(id: string, user_id: string) { return jsonRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}/owner`, 'POST', { user_id }); }

export function leaveSocialGroup(id: string) { return jsonRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}/leave`, 'POST', {}); }

export function getDirectMessages(userId: string) { return authenticatedRequest<{ messages: DirectMessage[] }>(`/api/v1/direct-messages/${encodeURIComponent(userId)}`); }

export function sendDirectMessage(userId: string, content: string) { return jsonRequest<{ status: string; id: string }>(`/api/v1/direct-messages/${encodeURIComponent(userId)}`, 'POST', { content }); }
