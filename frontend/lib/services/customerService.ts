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

export async function listCustomers(): Promise<Customer[]> {
  const res = await api.get('/customers');
  return res.data;
}
