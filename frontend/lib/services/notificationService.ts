import api from '@/lib/api';

export type NotificationRecipientRole = 'waiter' | 'kitchen_staff' | 'customer';

export interface NotificationResponse {
  id: string;
  cafe_id: string | null;
  order_id: string | null;
  recipient_role: NotificationRecipientRole | null;
  recipient_user_id: string | null;
  guest_session_id: string | null;
  event_type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
}

export async function listNotifications(params?: { unread_only?: boolean; limit?: number }): Promise<NotificationResponse[]> {
  const res = await api.get('/notifications', { params });
  return res.data;
}

export async function markNotificationRead(id: string): Promise<NotificationResponse> {
  const res = await api.patch(`/notifications/${id}/read`);
  return res.data;
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const res = await api.post('/notifications/read-all');
  return res.data;
}
