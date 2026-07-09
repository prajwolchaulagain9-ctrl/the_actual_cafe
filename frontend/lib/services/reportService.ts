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
  name_ne: string;
  quantity: number;
  total: number | string;
}

export interface ReportWindowParams {
  date_from?: string;
  date_to?: string;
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

export interface CafeComparisonRow {
  rank: number;
  id: string;
  name: string;
  is_active: boolean;
  plan_tier: string;
  orders: number;
  revenue: number;
  avg_order_value: number;
  customers: number;
  tables: number;
  menu_items: number;
  revenue_share_pct: number;
  orders_share_pct: number;
  revenue_vs_platform_avg_pct: number;
  orders_vs_platform_avg_pct: number;
}

export interface ReviewStats {
  distribution: Record<number, number>;
  total: number;
  avg_rating: number;
}

export interface InventoryConsumptionRow {
  menu_item_id: string;
  name_en: string;
  quantity_sold: number;
  estimated_revenue: number;
  estimated_units_consumed: number;
  estimated_cost: number;
}

export interface RestockAlertRow {
  inventory_id: string;
  name: string;
  unit: string;
  current_stock: number;
  min_threshold: number;
  severity: 'low' | 'critical';
  suggested_restock: number;
  suggested_action: string;
  recent_usage_hint: number;
}

export interface ReportExportPayload {
  format: 'csv' | 'pdf';
  filename: string;
  content_type: string;
  content: string;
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
  avg_revenue_per_cafe: number;
  avg_orders_per_cafe: number;
  cafe_comparison: CafeComparisonRow[];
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

export async function getReportSummary(params?: ReportWindowParams): Promise<ReportSummary> {
  const res = await api.get('/reports/summary', { params });
  return res.data;
}

export async function getPaymentReport(params?: ReportWindowParams): Promise<PaymentReportRow[]> {
  const res = await api.get('/reports/payments', { params });
  return res.data;
}

export async function getItemReport(params?: ReportWindowParams): Promise<ItemReportRow[]> {
  const res = await api.get('/reports/items', { params });
  return res.data;
}

export async function getStaffReport(params?: ReportWindowParams): Promise<StaffReportRow[]> {
  const res = await api.get('/reports/staff', { params });
  return res.data;
}

export async function getHourlyHeatmap(params?: ReportWindowParams): Promise<HourlyReportRow[]> {
  const res = await api.get('/reports/hourly-heatmap', { params });
  return res.data;
}

export async function getDailyTrend(days = 30, params?: ReportWindowParams): Promise<DailyTrendRow[]> {
  const res = await api.get('/reports/daily-trend', { params: { days, ...params } });
  return res.data;
}

export async function getReviewStats(params?: ReportWindowParams): Promise<ReviewStats> {
  const res = await api.get('/reports/review-stats', { params });
  return res.data;
}

export async function getInventoryConsumptionReport(params?: ReportWindowParams): Promise<InventoryConsumptionRow[]> {
  const res = await api.get('/reports/inventory-consumption', { params });
  return res.data;
}

export async function getRestockAlerts(): Promise<RestockAlertRow[]> {
  const res = await api.get('/reports/restock-alerts');
  return res.data;
}

export async function exportReport(report: string, format: 'csv' | 'pdf', params?: ReportWindowParams): Promise<ReportExportPayload> {
  const res = await api.get('/reports/export', { params: { report, format, ...params } });
  return res.data;
}

export async function getPlatformSummary(params?: ReportWindowParams): Promise<PlatformSummary> {
  const res = await api.get('/reports/platform-summary', { params });
  return res.data;
}

export async function getPlatformAnalytics(params?: ReportWindowParams): Promise<PlatformAnalytics> {
  const res = await api.get('/platform/analytics', { params });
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

export interface PlatformSummaryBadge {
  pending_requests: number;
  expired_cafes: number;
}

export async function getPlatformBadgeSummary(): Promise<PlatformSummaryBadge> {
  const res = await api.get('/platform/summary');
  return res.data;
}

export async function togglePlatformUser(userId: string): Promise<{ is_active: boolean }> {
  const res = await api.patch(`/platform/users/${userId}/toggle`);
  return res.data;
}

export interface TopSellerRow {
  menu_item_id: string;
  name: string;
  qty_sold: number;
  revenue: number;
}

export async function getTopSellers(limit = 5, params?: ReportWindowParams): Promise<TopSellerRow[]> {
  const res = await api.get('/reports/top-sellers', { params: { limit, ...params } });
  return res.data;
}
