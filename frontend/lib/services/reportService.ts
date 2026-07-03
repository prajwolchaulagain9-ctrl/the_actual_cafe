import api from '@/lib/api';

export interface ReportSummary {
  revenue: number | string;
  orders: number;
  avg_order_value: number | string;
}

export interface PaymentReportRow {
  payment_method: string | null;
  orders: number;
  total: number | string;
}

export interface ItemReportRow {
  menu_item_id: string;
  name_en: string;
  quantity: number;
  total: number | string;
}

export interface StaffReportRow {
  waiter_id: string | null;
  name: string | null;
  orders: number;
  total: number | string;
}

export interface HourlyReportRow {
  hour: number;
  orders: number;
}

export interface DailyTrendRow {
  day: string;
  orders: number;
  revenue: number;
}

export interface ReviewStats {
  distribution: Record<number, number>;
  total: number;
  avg_rating: number;
}

export interface PlatformSummary {
  total_revenue: number | string;
  total_orders: number;
  avg_order_value: number | string;
  paid_revenue: number | string;
  customers: number;
  reviews: number;
}

export interface PlatformAnalytics {
  daily_trend: DailyTrendRow[];
  total_cafes: number;
  active_cafes: number;
  total_users: number;
  users_by_role: Record<string, number>;
  total_revenue: number;
  total_orders: number;
  avg_order_value: number;
}

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  cafe_name: string | null;
  last_login_at: string | null;
  created_at: string;
}

export async function getReportSummary(params?: { date_from?: string; date_to?: string }): Promise<ReportSummary> {
  const res = await api.get('/reports/summary', { params });
  return res.data;
}

export async function getPaymentReport(): Promise<PaymentReportRow[]> {
  const res = await api.get('/reports/payments');
  return res.data;
}

export async function getItemReport(): Promise<ItemReportRow[]> {
  const res = await api.get('/reports/items');
  return res.data;
}

export async function getStaffReport(): Promise<StaffReportRow[]> {
  const res = await api.get('/reports/staff');
  return res.data;
}

export async function getHourlyHeatmap(): Promise<HourlyReportRow[]> {
  const res = await api.get('/reports/hourly-heatmap');
  return res.data;
}

export async function getDailyTrend(days = 30): Promise<DailyTrendRow[]> {
  const res = await api.get('/reports/daily-trend', { params: { days } });
  return res.data;
}

export async function getReviewStats(): Promise<ReviewStats> {
  const res = await api.get('/reports/review-stats');
  return res.data;
}

export async function getPlatformSummary(): Promise<PlatformSummary> {
  const res = await api.get('/reports/platform-summary');
  return res.data;
}

export async function getPlatformAnalytics(): Promise<PlatformAnalytics> {
  const res = await api.get('/platform/analytics');
  return res.data;
}

export async function getPlatformUsers(params?: { role?: string; search?: string }): Promise<PlatformUser[]> {
  const res = await api.get('/platform/users', { params });
  return res.data;
}

export interface PlatformAuditEntry {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  actor_ip: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  status: string;
  created_at: string;
}

export async function getPlatformActivity(params?: { action?: string; limit?: number; offset?: number }): Promise<PlatformAuditEntry[]> {
  const res = await api.get('/platform/audit-logs', { params });
  return res.data;
}
