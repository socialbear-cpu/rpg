import type { MyAccountSettings } from '@rpg/contracts/http/account';
export type { MyAccountSettings };
import type { Profile } from './profile';
import { authenticatedRequest, jsonRequest } from './client';

export function getMyAccountSettings() {
  return authenticatedRequest<MyAccountSettings>('/api/v1/me/account');
}

export function deactivateMyAccount() {
  return authenticatedRequest<{ status: 'deactivated' }>('/api/v1/me/account/deactivate', { method: 'POST' });
}

export function reactivateMyAccount() {
  return authenticatedRequest<{ status: 'activated' }>('/api/v1/me/account/reactivate', { method: 'POST' });
}

export function deleteMyAccount() {
  return authenticatedRequest<{ status: 'deleted' }>('/api/v1/me/account', { method: 'DELETE' });
}

export function requestSystemOwnerTransfer(systemId: string, targetUserId: string) {
  return jsonRequest<{ status: 'created'; transfer_id: string }>('/api/v1/me/account/owner-transfers', 'POST', { system_id: systemId, target_user_id: targetUserId });
}

export function acceptSystemOwnerTransfer(transferId: string) {
  return authenticatedRequest<{ status: 'accepted' }>(`/api/v1/me/account/owner-transfers/${encodeURIComponent(transferId)}/accept`, { method: 'POST' });
}

export function cancelSystemOwnerTransfer(transferId: string) {
  return authenticatedRequest<{ status: 'cancelled' }>(`/api/v1/me/account/owner-transfers/${encodeURIComponent(transferId)}/cancel`, { method: 'POST' });
}
