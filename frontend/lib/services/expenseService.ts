import api from '@/lib/api';
import { branchRequestHeaders } from '@/lib/services/cafeService';

export type ExpenseCategory =
  | 'ingredients'
  | 'utilities'
  | 'rent'
  | 'salaries'
  | 'delivery'
  | 'repairs'
  | 'marketing'
  | 'miscellaneous';

export interface ExpenseRecord {
  id: string;
  cafe_id: string;
  category: ExpenseCategory;
  amount: string | number;
  description: string | null;
  vendor_name: string | null;
  payment_method: string | null;
  attachment_url: string | null;
  expense_date: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCreatePayload {
  category: ExpenseCategory;
  amount: string | number;
  description?: string | null;
  vendor_name?: string | null;
  payment_method?: string | null;
  attachment_url?: string | null;
  expense_date?: string;
}

export interface ExpenseSummary {
  income: string | number;
  expenses: string | number;
  net_profit: string | number;
  expense_count: number;
  category_totals: Record<string, string | number>;
}

export async function listExpenses(): Promise<ExpenseRecord[]> {
  const res = await api.get('/expenses', { headers: branchRequestHeaders() });
  return res.data;
}

export async function createExpense(payload: ExpenseCreatePayload): Promise<ExpenseRecord> {
  const res = await api.post('/expenses', payload, { headers: branchRequestHeaders() });
  return res.data;
}

export async function deleteExpense(id: string): Promise<void> {
  await api.delete(`/expenses/${id}`, { headers: branchRequestHeaders() });
}

export async function getExpenseSummary(): Promise<ExpenseSummary> {
  const res = await api.get('/expenses/summary', { headers: branchRequestHeaders() });
  return res.data;
}
