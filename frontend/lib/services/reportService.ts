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

export interface StaffReportRow {
  waiter_id: string | null;
  orders: number;
  total: number | string;
}

export interface HourlyReportRow {
  hour: number;
  orders: number;
}

export interface PlatformCafeReportRow {
  cafe_id: string;
  name: string;
  is_active: boolean;
  orders: number;
  revenue: number | string;
  paid_revenue: number | string;
}

export interface PlatformSummary {
  total_revenue: number | string;
  total_orders: number;
  avg_order_value: number | string;
  active_cafes: number;
  customers: number;
  reviews: number;
  cafes: PlatformCafeReportRow[];
}

export async function getReportSummary(cafeId?: string): Promise<ReportSummary> {
  const res = await api.get('/reports/summary', { params: cafeId ? { cafe_id: cafeId } : {} });
  return res.data;
}

export async function getPaymentReport(cafeId?: string): Promise<PaymentReportRow[]> {
  const res = await api.get('/reports/payments', { params: cafeId ? { cafe_id: cafeId } : {} });
  return res.data;
}

export async function getItemReport(cafeId?: string): Promise<ItemReportRow[]> {
  const res = await api.get('/reports/items', { params: cafeId ? { cafe_id: cafeId } : {} });
  return res.data;
}

export async function getStaffReport(cafeId?: string): Promise<StaffReportRow[]> {
  const res = await api.get('/reports/staff', { params: cafeId ? { cafe_id: cafeId } : {} });
  return res.data;
}

export async function getHourlyHeatmap(cafeId?: string): Promise<HourlyReportRow[]> {
  const res = await api.get('/reports/hourly-heatmap', { params: cafeId ? { cafe_id: cafeId } : {} });
  return res.data;
}

export async function getPlatformSummary(): Promise<PlatformSummary> {
  const res = await api.get('/reports/platform-summary');
  return res.data;
}
