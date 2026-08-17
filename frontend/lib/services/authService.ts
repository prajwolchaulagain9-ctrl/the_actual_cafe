import api from '@/lib/api';

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'platform_admin' | 'cafe_owner' | 'branch_admin' | 'staff' | 'waiter' | 'kitchen_staff' | 'customer';
  phone: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  cafe_id: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
  cafe_id?: string;
  intent?: 'customer' | 'staff';
}

export interface StaffLoginRequest {
  staff_id: string;
  password: string;
  cafe_id: string;
}

export interface CustomerRegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface PasswordChangeRequest {
  current_password: string;
  new_password: string;
}

// POST /api/v1/auth/login
// Returns { message: string } and sets HttpOnly cookies (access_token, refresh_token, csrf_token)
export async function login(payload: LoginRequest): Promise<{ message: string }> {
  const res = await api.post('/auth/login', payload);
  return res.data;
}

export async function staffLogin(payload: StaffLoginRequest): Promise<{ message: string }> {
  const res = await api.post('/auth/staff-login', payload);
  return res.data;
}

export async function registerCustomer(payload: CustomerRegisterRequest): Promise<{ message: string }> {
  const res = await api.post('/auth/register-customer', payload);
  return res.data;
}

export async function completeOAuthSignIn(ticket: string): Promise<{ message: string; user?: { id: string; name: string; role: string; cafe_id: string | null; phone?: string | null } }> {
  const res = await api.post('/auth/oauth/complete', { ticket });
  return res.data;
}

export async function updateMyPhone(phone: string): Promise<UserResponse> {
  const res = await api.patch('/auth/me/phone', { phone });
  return res.data.user;
}

export async function updateMyProfile(payload: { name?: string; phone?: string }): Promise<UserResponse> {
  const res = await api.patch('/auth/me/profile', payload);
  return res.data.user;
}

export async function changePassword(payload: PasswordChangeRequest): Promise<{ message: string }> {
  const res = await api.post('/auth/change-password', payload);
  return res.data;
}
// POST /api/v1/auth/logout
export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

// GET /api/v1/auth/me  — returns the authenticated user from the HttpOnly cookie
export async function getMe(): Promise<UserResponse> {
  const res = await api.get('/auth/me');
  return res.data.user;
}

export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email });
}



