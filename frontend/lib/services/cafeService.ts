import api from '@/lib/api';
import type { CategoryResponse, MenuItemResponse } from '@/lib/services/menuService';

export interface CafePublic {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  image_url: string | null;
}

export interface Cafe extends CafePublic {
  email: string | null;
  owner_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicTable {
  id: string;
  cafe_id: string;
  name: string;
  capacity: number;
  floor: string | null;
  status: string;
}

export interface CafePublicMenu {
  cafe: CafePublic;
  table: PublicTable | null;
  categories: CategoryResponse[];
  items: MenuItemResponse[];
  average_rating: string | number | null;
  review_count: number;
}

export interface CafePayload {
  name: string;
  slug?: string;
  description?: string;
  address?: string;
  phone?: string;
  email?: string;
  image_url?: string;
  owner_id?: string | null;
  is_active?: boolean;
}

export async function listCafes(includeInactive = false): Promise<CafePublic[]> {
  const res = await api.get('/cafes', { params: { include_inactive: includeInactive } });
  return res.data;
}

export async function createCafe(payload: CafePayload): Promise<Cafe> {
  const res = await api.post('/cafes', payload);
  return res.data;
}

export async function updateCafe(id: string, payload: Partial<CafePayload>): Promise<Cafe> {
  const res = await api.patch(`/cafes/${id}`, payload);
  return res.data;
}

export async function getPublicMenu(cafeId: string, tableId?: string): Promise<CafePublicMenu> {
  const res = await api.get(`/cafes/${cafeId}/public-menu`, { params: tableId ? { table_id: tableId } : {} });
  return res.data;
}
