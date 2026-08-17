import type { CustomerTheme } from '@/lib/customerTheme';
import api from '@/lib/api';
import type { CategoryResponse, MenuItemResponse } from '@/lib/services/menuService';

const ACTIVE_BRANCH_KEY = 'swadlink-active-branch';

export function getActiveBranchId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACTIVE_BRANCH_KEY);
}

export function setActiveBranchId(branchId: string | null): void {
  if (typeof window === 'undefined') return;
  if (branchId) localStorage.setItem(ACTIVE_BRANCH_KEY, branchId);
  else localStorage.removeItem(ACTIVE_BRANCH_KEY);
}

export function branchRequestHeaders(branchId?: string | null): Record<string, string> {
  const active = branchId ?? getActiveBranchId();
  return active ? { 'X-Branch-Id': active } : {};
}

export interface CafePublic {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  image_url: string | null;
  logo_url?: string | null;
  vat_number?: string | null;
  customer_theme?: CustomerTheme | null;
  plan_tier?: string | null;
}


export interface CafeBranch {
  id: string;
  brand_id: string;
  name: string;
  slug: string;
  admin_login_token: string;
  is_active: boolean;
  plan_tier: string;
  plan_expires_at: string | null;
  days_remaining: number | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  max_tables: number | null;
  created_at: string;
}

export interface CafeBrandBranches {
  brand: {
    id: string;
    name: string;
    slug: string;
    owner_user_id: string | null;
    branches: CafeBranch[];
    branch_count: number;
    max_branches: number | null;
  };
  active_branch_id: string | null;
}

export interface CafeProfile extends CafePublic {
  email?: string | null;
  image_public_id?: string | null;
  plan_tier?: string;
  plan_expires_at?: string | null;
  days_remaining?: number | null;
  max_tables?: number | null;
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
  enabled_locales: string[];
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
  customer_theme?: CustomerTheme | null;
}

export async function getCafeProfile(branchId?: string | null): Promise<CafeProfile> {
  const res = await api.get('/cafe/profile', { headers: branchRequestHeaders(branchId) });
  return res.data;
}

export async function updateCafeProfile(payload: CafeProfilePayload, branchId?: string | null): Promise<CafeProfile> {
  const res = await api.put('/cafe/profile', payload, { headers: branchRequestHeaders(branchId) });
  return res.data;
}

export async function getBrandBranches(): Promise<CafeBrandBranches> {
  const res = await api.get('/cafe/branches', { headers: branchRequestHeaders() });
  return res.data;
}

export async function createBranch(payload: { name: string; address?: string | null; phone?: string | null }): Promise<CafeBranch> {
  const res = await api.post('/cafe/branches', payload, { headers: branchRequestHeaders() });
  return res.data;
}

export async function getPublicMenu(tableId?: string, locale?: string): Promise<CafePublicMenu> {
  const params: Record<string, string> = {};
  if (tableId) params.table_id = tableId;
  if (locale) params.locale = locale;
  const res = await api.get('/cafe/public-menu', { params });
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
  table_count: number;
  branch_count: number;
  plan_tier: string;
  plan_expires_at: string | null;
  days_remaining: number | null;
  max_tables: number | null;
  max_branches: number | null;
  allow_translation: boolean;
  created_at: string;
}

export interface WaiterCodeResponse { code: string; cafe: { id: string; name: string; logo_url: string | null } }

export async function getWaiterCode(): Promise<WaiterCodeResponse> {
  const res = await api.get('/cafe/waiter-code');
  return res.data;
}

export async function updateWaiterCode(code: string): Promise<WaiterCodeResponse> {
  const res = await api.patch('/cafe/waiter-code', { code });
  return res.data;
}

export async function regenerateWaiterCode(): Promise<{ code: string }> {
  const res = await api.post('/cafe/waiter-code');
  return res.data;
}

export interface PlatformCafeBranch {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  address: string | null;
  table_count: number;
  max_tables: number | null;
  created_at: string;
}

export interface CafeDetail extends CafeListItem {
  branches: PlatformCafeBranch[];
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

export async function rechargeCafe(
  cafeId: string,
  payload: { days?: number; tier?: string },
): Promise<CafeListItem> {
  const res = await api.post(`/platform/cafes/${cafeId}/recharge`, { days: 0, ...payload });
  return res.data;
}

export async function setCafeLimits(cafeId: string, limits: { max_tables?: number | null; max_branches?: number | null; allow_translation?: boolean }): Promise<CafeListItem> {
  const res = await api.patch(`/platform/cafes/${cafeId}/limits`, limits);
  return res.data;
}

export async function getCafeDetail(cafeId: string): Promise<CafeDetail> {
  const res = await api.get(`/platform/cafes/${cafeId}`);
  return res.data;
}

export interface DashboardOverview {
  today_orders: number;
  today_revenue: number;
  yesterday_orders: number;
  yesterday_revenue: number;
  pending_orders: number;
  total_orders: number;
  total_revenue: number;
  avg_order_value: number;
  total_customers: number;
  sparkline: { day: string; date: string; orders: number; revenue: number }[];
  top_item_today: { name: string; qty: number } | null;
}

export async function getDashboardOverview(): Promise<DashboardOverview> {
  const res = await api.get('/cafe/dashboard-overview');
  return res.data;
}

export async function getBrandOverview(): Promise<DashboardOverview> {
  const res = await api.get('/cafe/brand-overview');
  return res.data;
}

export interface CafeStats {
  total_orders: number;
  total_revenue: number;
  menu_items_count: number;
  categories_count: number;
  tables_count: number;
  customers_count: number;
}

export async function getCafeStats(cafeId: string): Promise<CafeStats> {
  const res = await api.get(`/platform/cafes/${cafeId}/stats`);
  return res.data;
}
