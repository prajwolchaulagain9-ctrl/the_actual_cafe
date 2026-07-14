import api from '@/lib/api';

export type CafeRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CafeRequestPayload {
  cafe_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone?: string;
  whatsapp_number?: string;
  location?: string;
  notes?: string;
  table_count?: number;
  requested_plan_tier: 'trial' | 'subscribed';
}

export interface CafeRequest {
  id: string;
  cafe_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string | null;
  whatsapp_number: string | null;
  location: string | null;
  notes: string | null;
  table_count: number | null;
  requested_plan_tier: 'trial' | 'subscribed' | string;  // string fallback for legacy DB rows
  admin_message: string | null;
  status: CafeRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export async function submitCafeRequest(payload: CafeRequestPayload): Promise<{ message: string; request_id: string }> {
  const res = await api.post('/cafe/request', payload);
  return res.data;
}

export async function listCafeRequests(status?: CafeRequestStatus): Promise<CafeRequest[]> {
  const res = await api.get('/platform/cafe-requests', { params: status ? { request_status: status } : undefined });
  return res.data;
}

export async function approveCafeRequest(requestId: string, tempPassword: string, message?: string): Promise<void> {
  await api.post(`/platform/cafe-requests/${requestId}/approve`, { temp_password: tempPassword, message: message || undefined });
}

export async function rejectCafeRequest(requestId: string, message?: string): Promise<void> {
  await api.patch(`/platform/cafe-requests/${requestId}/reject`, { message: message || undefined });
}
