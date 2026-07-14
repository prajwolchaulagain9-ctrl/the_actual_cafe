import api from '@/lib/api';

export interface Customer {
  id: string;
  name: string | null;
  phone: string;
  email: string | null;
  khata_balance: string | number;
  total_visits: number;
  total_spent: string | number;
  created_at: string;
}

export interface CustomerCrmOrder {
  id: string;
  created_at: string;
  grand_total: string | number;
  status: string;
  payment_status: string;
  item_count: number;
}

export interface CustomerKhataTransaction {
  id: string;
  type: 'charge' | 'payment' | 'adjustment';
  amount: string | number;
  description: string | null;
  created_at: string;
  staff_name: string | null;
}

export interface CustomerCrm {
  customer: Customer;
  note: string | null;
  note_updated_at: string | null;
  note_updated_by: string | null;
  last_visit_at: string | null;
  average_order_value: string | number;
  visit_frequency_days: string | number | null;
  loyalty_points_balance: number;
  favorite_item_name: string | null;
  favorite_item_count: number;
  recent_orders: CustomerCrmOrder[];
  khata_transactions: CustomerKhataTransaction[];
}

export interface CustomerVisitDay {
  day: string;
  visits: number;
  unique_customers: number;
}

export interface CustomerVisitAnalytics {
  range_days: number;
  total_visits: number;
  today_visits: number;
  unique_customers: number;
  active_customers: number;
  returning_customers: number;
  daily: CustomerVisitDay[];
}

export async function listCustomers(): Promise<Customer[]> {
  const res = await api.get('/customers');
  return res.data;
}

export async function getCustomerCrm(customerId: string): Promise<CustomerCrm> {
  const res = await api.get(`/customers/${customerId}/crm`);
  return res.data;
}

export async function updateCustomerNote(customerId: string, note: string): Promise<CustomerCrm> {
  const res = await api.patch(`/customers/${customerId}/note`, { note });
  return res.data;
}

export async function addCustomerCharge(customerId: string, amount: number, description?: string): Promise<CustomerCrm> {
  const res = await api.post(`/customers/${customerId}/charge`, { amount, description });
  return res.data;
}

export async function recordCustomerPayment(customerId: string, amount: number, description?: string): Promise<CustomerCrm> {
  const res = await api.post(`/customers/${customerId}/payment`, { amount, description });
  return res.data;
}

export interface WhatsAppTemplate {
  id: string;
  label: string;
  text: string;
}

export interface CustomerWhatsAppInfo {
  phone: string | null;
  customer_name: string | null;
  templates: WhatsAppTemplate[];
}

export async function getCustomerWhatsAppInfo(customerId: string): Promise<CustomerWhatsAppInfo> {
  const res = await api.get(`/customers/${customerId}/whatsapp-info`);
  return res.data;
}
export async function getCustomerVisitAnalytics(days = 7): Promise<CustomerVisitAnalytics> {
  const res = await api.get('/customers/visit-analytics', { params: { days } });
  return res.data;
}
