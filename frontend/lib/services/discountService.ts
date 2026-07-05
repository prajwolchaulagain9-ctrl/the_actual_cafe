import api from '@/lib/api';

export type DiscountType = 'percentage' | 'flat';

export interface Discount {
  id: string;
  code: string;
  type: DiscountType;
  value: number | string;
  min_order: number | string;
  max_uses: number | null;
  uses_count: number;
  valid_from: string;
  valid_to: string;
  is_active: boolean;
}

export interface DiscountPayload {
  code: string;
  type: DiscountType;
  value: number;
  min_order: number;
  max_uses?: number | null;
  valid_from: string;
  valid_to: string;
  is_active?: boolean;
}

export interface DiscountValidateResult {
  code: string;
  type: DiscountType;
  value: number | string;
  discount_amount: number | string;
  final_amount: number | string;
  message: string;
}

export async function listDiscounts(): Promise<Discount[]> {
  const res = await api.get('/discounts');
  return res.data;
}

export async function createDiscount(payload: DiscountPayload): Promise<Discount> {
  const res = await api.post('/discounts', payload);
  return res.data;
}

export async function updateDiscount(id: string, payload: Partial<DiscountPayload>): Promise<Discount> {
  const res = await api.patch(`/discounts/${id}`, payload);
  return res.data;
}

export async function deleteDiscount(id: string): Promise<{ message: string }> {
  const res = await api.delete(`/discounts/${id}`);
  return res.data;
}

export async function validateDiscount(
  code: string,
  orderTotal: number,
  context?: { cafeId?: string | null; tableId?: string | null },
): Promise<DiscountValidateResult> {
  const res = await api.post('/discounts/validate', {
    code,
    order_total: orderTotal,
    cafe_id: context?.cafeId || undefined,
    table_id: context?.tableId || undefined,
  });
  return res.data;
}
