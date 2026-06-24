import api from '@/lib/api';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  can_view_analytics: boolean;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
}

export interface StaffCreate {
  name: string;
  email: string;
  phone?: string;
  role: string;
  password: string;
}

export interface StaffCreateResponse {
  staff: StaffMember;
  setup_link?: string;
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
