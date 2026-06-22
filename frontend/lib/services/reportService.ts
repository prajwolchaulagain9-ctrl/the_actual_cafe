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

export interface PlatformSummary {
  total_revenue: number | string;
  total_orders: number;
  avg_order_value: number | string;
  paid_revenue: number | string;
  customers: number;
  reviews: number;
}

export async function getReportSummary(): Promise<ReportSummary> {
  const res = await api.get('/reports/summary');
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

export async function getPlatformSummary(): Promise<PlatformSummary> {
  const res = await api.get('/reports/platform-summary');
  return res.data;
}
