import api from '@/lib/api';
import type { CategoryResponse, MenuItemResponse } from '@/lib/services/menuService';

export interface CafePublic {
  name: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  image_url: string | null;
  logo_url?: string | null;
  vat_number?: string | null;
}

export interface CafeProfile extends CafePublic {
  email?: string | null;
  image_public_id?: string | null;
  plan_tier?: string;
  plan_expires_at?: string | null;
  days_remaining?: number | null;
}

export interface PublicTable {
  id: string;
  name: string;
  capacity: number;
  floor: string | null;
  status: string;
}

export interface CafePublicMenu {
  cafe: CafePublic | null;
  table: PublicTable | null;
  categories: CategoryResponse[];
  items: MenuItemResponse[];
  average_rating: string | number | null;
  review_count: number;
}

export interface CafeProfilePayload {
  name?: string;
  description?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  image_url?: string | null;
  image_public_id?: string | null;
  logo_url?: string | null;
  vat_number?: string | null;
}

export async function getCafeProfile(): Promise<CafeProfile> {
  const res = await api.get('/cafe/profile');
  return res.data;
}

export async function updateCafeProfile(payload: CafeProfilePayload): Promise<CafeProfile> {
  const res = await api.put('/cafe/profile', payload);
  return res.data;
}

export async function getPublicMenu(tableId?: string): Promise<CafePublicMenu> {
  const res = await api.get('/cafe/public-menu', { params: tableId ? { table_id: tableId } : {} });
  return res.data;
}

export interface CafeListItem {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  admin_login_token: string;
  owner_email: string | null;
  owner_name: string | null;
  user_count: number;
  plan_tier: string;
  plan_expires_at: string | null;
  days_remaining: number | null;
  created_at: string;
}

export async function listCafes(): Promise<CafeListItem[]> {
  const res = await api.get('/platform/cafes');
  return res.data;
}

export async function deleteCafe(cafeId: string): Promise<void> {
  await api.delete(`/platform/cafes/${cafeId}`);
}

export async function toggleCafeActive(cafeId: string): Promise<{ is_active: boolean }> {
  const res = await api.patch(`/platform/cafes/${cafeId}/toggle`);
  return res.data;
}

export async function resendWelcomeEmail(cafeId: string): Promise<void> {
  await api.post(`/platform/cafes/${cafeId}/resend-welcome`);
}

export async function rechargeCafe(cafeId: string, payload: { days: number; tier?: string }): Promise<CafeListItem> {
  const res = await api.post(`/platform/cafes/${cafeId}/recharge`, payload);
  return res.data;
}
