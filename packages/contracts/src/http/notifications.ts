
export type NotificationType = 'system_role_changed' | 'system_announcement' | (string & {});

export interface NotificationItem {
  id: string;
  game_system_id: string | null;
  type: NotificationType;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface MyNotificationsResponse {
  notifications: NotificationItem[];
  unread_count: number;
  limit: number;
  offset: number;
}

export interface SystemAnnouncementInput {
  title: string;
  body: string;
}
