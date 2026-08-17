import api from '@/lib/api';

export interface StaffMember {
  id: string;
  name: string;
  staff_id: string | null;
  phone: string | null;
  role: string;
  is_active: boolean;
  can_view_analytics: boolean;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
  /** Only present when an account-creation response explicitly includes it. */
  password?: string | null;
}

export interface StaffCreate {
  name: string;
  role: string;
  password: string;
}

export interface StaffCreateResponse {
  staff: StaffMember;
  setup_link?: string;
  /** Never returned for existing staff; may be returned once by account creation. */
  password?: string | null;
}

export interface StaffShiftOrder {
  id: string;
  created_at: string;
  grand_total: string | number;
  status: string;
  payment_status: string;
  item_count: number;
}

export interface StaffHandoffNote {
  actor_name: string | null;
  actor_role: string | null;
  note: string;
  created_at: string;
}

export interface StaffShiftSummary {
  today_orders: number;
  completed_orders: number;
  pending_orders: number;
  ready_orders: number;
  preparing_orders: number;
  today_revenue: string | number;
  average_ticket: string | number;
  latest_orders: StaffShiftOrder[];
  notes: StaffHandoffNote[];
}

export async function listStaff(): Promise<StaffMember[]> {
  const res = await api.get('/staff');
  return res.data;
}

export async function createStaff(payload: StaffCreate): Promise<StaffCreateResponse> {
  const res = await api.post('/staff', payload);
  return res.data;
}

export async function updateStaffRole(id: string, role: string): Promise<StaffMember> {
  const res = await api.put(`/staff/${id}`, { role });
  return res.data;
}

export async function deactivateStaff(id: string): Promise<StaffMember> {
  const res = await api.patch(`/staff/${id}/deactivate`);
  return res.data;
}

export async function unlockStaff(id: string): Promise<StaffMember> {
  const res = await api.patch(`/staff/${id}/unlock`);
  return res.data;
}

export async function resetStaffPassword(id: string): Promise<{ setup_link: string }> {
  const res = await api.post(`/staff/${id}/reset-password`);
  return res.data;
}

export async function toggleAnalyticsPermission(id: string, canViewAnalytics: boolean): Promise<StaffMember> {
  const res = await api.patch(`/staff/${id}/analytics-permission`, { can_view_analytics: canViewAnalytics });
  return res.data;
}

export async function getShiftSummary(): Promise<StaffShiftSummary> {
  const res = await api.get('/staff/shift-summary');
  return res.data;
}

export async function createHandoffNote(note: string): Promise<StaffShiftSummary> {
  const res = await api.post('/staff/handoff-notes', { note });
  return res.data;
}
