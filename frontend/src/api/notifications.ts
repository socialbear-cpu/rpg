import type { NotificationType, NotificationItem, MyNotificationsResponse, SystemAnnouncementInput } from '@rpg/contracts/http/notifications';
export type { NotificationType, NotificationItem, MyNotificationsResponse, SystemAnnouncementInput };
import { authenticatedRequest, jsonRequest } from './client';

export function getMyNotifications(limit = 20, offset = 0) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return authenticatedRequest<MyNotificationsResponse>(`/api/v1/me/notifications?${params.toString()}`);
}

export function markNotificationRead(notificationId: string) {
  return authenticatedRequest<{ status: 'updated' }>(
    `/api/v1/me/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'PATCH' },
  );
}

export function publishSystemAnnouncement(systemId: string, input: SystemAnnouncementInput) {
  return jsonRequest<{ status: 'created' }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/announcements`,
    'POST', input,
  );
}
