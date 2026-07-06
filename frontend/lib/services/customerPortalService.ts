import api from '@/lib/api';

export interface CustomerPortalSummary {
  customer_name: string | null;
  points_balance: number;
  cafe: {
    id: string;
    name: string;
    description: string | null;
    address: string | null;
    phone: string | null;
    image_url: string | null;
    logo_url: string | null;
    plan_tier: string | null;
    customer_theme?: import('@/lib/customerTheme').CustomerTheme | null;
  } | null;
  plan_tier: string | null;
  active_order_id: string | null;
}

export interface CustomerAnalyticsPoint {
  label: string;
  orders: number;
  spend: string | number;
}

export interface CustomerTopItemAnalytics {
  menu_item_id: string;
  name_en: string;
  quantity: number;
  spend: string | number;
}

export interface CustomerAnalytics {
  cafe_id: string | null;
  current_streak: number;
  longest_streak: number;
  total_check_ins: number;
  total_orders: number;
  total_spend: string | number;
  average_order_value: string | number;
  highest_order_value: string | number;
  lowest_order_value: string | number;
  last_order_at: string | null;
  chart: CustomerAnalyticsPoint[];
  top_items: CustomerTopItemAnalytics[];
}

export async function getCustomerSummary(tableId?: string | null): Promise<CustomerPortalSummary> {
  const res = await api.get('/customers/me/summary', { params: tableId ? { table_id: tableId } : {} });
  return res.data;
}

export async function getCustomerAnalytics(tableId?: string | null): Promise<CustomerAnalytics> {
  const res = await api.get('/customers/me/analytics', { params: tableId ? { table_id: tableId } : {} });
  return res.data;
}
