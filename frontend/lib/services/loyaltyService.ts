import api from '@/lib/api';

export interface LoyaltyRule {
  id: string;
  name: string;
  earn_rate: string | number;
  redeem_rate: string | number;
  minimum_points: number;
  max_discount_amount: string | number;
  max_discount_percent: string | number;
  points_expire_days: number | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyLedger {
  id: string;
  user_id: string;
  cafe_id: string | null;
  order_id: string | null;
  type: 'earn' | 'redeem' | 'adjustment' | 'expire';
  points: number;
  amount_npr: string | number;
  description: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface LoyaltySummary {
  user_id: string;
  balance: number;
  active_rule: LoyaltyRule | null;
  ledger: LoyaltyLedger[];
}

export interface RedeemPreview {
  balance: number;
  requested_points: number;
  applied_points: number;
  discount_amount: string | number;
  minimum_points: number;
  can_redeem: boolean;
  message: string;
}

export async function getLoyaltyRule(): Promise<LoyaltyRule> {
  const res = await api.get('/loyalty/rules');
  return res.data;
}

export async function updateLoyaltyRule(payload: Partial<LoyaltyRule>): Promise<LoyaltyRule> {
  const res = await api.patch('/loyalty/rules', payload);
  return res.data;
}

export async function getMyLoyalty(): Promise<LoyaltySummary> {
  const res = await api.get('/loyalty/me');
  return res.data;
}

export async function previewRedemption(orderTotal: number, pointsRequested = 0, cafeId?: string): Promise<RedeemPreview> {
  const res = await api.post('/loyalty/redeem-preview', {
    cafe_id: cafeId,
    order_total: orderTotal,
    points_requested: pointsRequested,
  });
  return res.data;
}
