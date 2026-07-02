import api from '@/lib/api';

export type NotificationRecipientRole = 'waiter' | 'kitchen_staff' | 'customer';
export type NotificationStatus = 'pending' | 'delivered' | 'acknowledged';

export interface NotificationResponse {
  id: string;
  order_id: string | null;
  recipient_role: NotificationRecipientRole | null;
  recipient_user_id: string | null;
  guest_session_id: string | null;
  event_type: string;
  title: string;
  message: string;
  status: NotificationStatus;
  read_at: string | null;
  delivered_at: string | null;
  acknowledged_at: string | null;
  escalated: boolean;
  delivery_attempts: number;
  last_delivery_attempt_at: string | null;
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

export async function markNotificationDelivered(id: string): Promise<NotificationResponse> {
  const res = await api.patch(`/notifications/${id}/delivered`);
  return res.data;
}

export async function acknowledgeNotification(id: string): Promise<NotificationResponse> {
  const res = await api.patch(`/notifications/${id}/acknowledge`);
  return res.data;
}

export async function escalateNotification(id: string): Promise<NotificationResponse> {
  const res = await api.patch(`/notifications/${id}/escalate`);
  return res.data;
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const res = await api.post('/notifications/read-all');
  return res.data;
}

