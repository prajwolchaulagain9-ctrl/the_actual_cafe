export const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform Admin',
  cafe_owner: 'Cafe Owner',
  admin: 'Admin',
  staff: 'Staff',
  waiter: 'Waiter',
  kitchen_staff: 'Kitchen',
  cashier: 'Cashier',
  customer: 'Customer',
};

export const COMPACT_ROLE_LABELS: Record<string, string> = {
  ...ROLE_LABELS,
  cafe_owner: 'Owner',
};

export const ROLE_CHIP_COLORS: Record<string, string> = {
  platform_admin: 'bg-saffron/10 text-saffron border-saffron/20',
  cafe_owner: 'bg-forest/10 text-forest border-forest/20',
  admin: 'bg-blue-50 text-blue-700 border-blue-200',
  staff: 'bg-purple-50 text-purple-700 border-purple-200',
  waiter: 'bg-pink-50 text-pink-700 border-pink-200',
  kitchen_staff: 'bg-orange-50 text-orange-700 border-orange-200',
  cashier: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  customer: 'bg-paper-dark text-ink-soft border-border',
};

export const ROLE_CHART_COLORS: Record<string, string> = {
  platform_admin: '#F59E0B',
  cafe_owner: '#10B981',
  admin: '#3B82F6',
  staff: '#8B5CF6',
  waiter: '#EC4899',
  kitchen_staff: '#F97316',
  cashier: '#059669',
  customer: '#6B7280',
};

export const ALL_PLATFORM_ROLES = [
  'platform_admin',
  'cafe_owner',
  'admin',
  'staff',
  'waiter',
  'kitchen_staff',
  'cashier',
  'customer',
] as const;

export function roleLabel(role: string, compact = false): string {
  return (compact ? COMPACT_ROLE_LABELS : ROLE_LABELS)[role] ?? role;
}

export const PLAN_CHIP_COLORS: Record<string, string> = {
  trial: 'bg-turmeric-light text-turmeric border-turmeric/30',
  starter: 'bg-blue-50 text-blue-700 border-blue-200',
  growth: 'bg-forest/10 text-forest border-forest/30',
  business: 'bg-saffron/10 text-saffron border-saffron/30',
};

export const PLAN_DOT_COLORS: Record<string, string> = {
  trial: 'bg-turmeric',
  starter: 'bg-blue-500',
  growth: 'bg-forest',
  business: 'bg-saffron',
};

export const PLAN_PROGRESS_COLORS: Record<string, string> = {
  trial: 'bg-turmeric',
  starter: 'bg-blue-400',
  growth: 'bg-forest',
  business: 'bg-saffron',
};

export const PLAN_DAY_PRESETS = [30, 60, 90];

export const PLAN_SELECTOR_TIERS = [
  {
    key: 'trial',
    label: 'Trial',
    description: '14-day full Business access',
    idle: 'border-turmeric/40 bg-turmeric-light text-turmeric',
    active: 'border-turmeric bg-turmeric text-white',
    dot: 'bg-turmeric',
  },
  {
    key: 'starter',
    label: 'Starter',
    description: 'Menu, QR, staff & POS',
    idle: 'border-blue-200 bg-blue-50 text-blue-700',
    active: 'border-blue-600 bg-blue-600 text-white',
    dot: 'bg-blue-500',
  },
  {
    key: 'growth',
    label: 'Growth',
    description: 'Tables, orders, kitchen & customers',
    idle: 'border-forest/40 bg-forest/5 text-forest',
    active: 'border-forest bg-forest text-white',
    dot: 'bg-forest',
  },
  {
    key: 'business',
    label: 'Business',
    description: 'Inventory, loyalty, coupons & branding',
    idle: 'border-saffron/40 bg-saffron/5 text-saffron',
    active: 'border-saffron bg-saffron text-white',
    dot: 'bg-saffron',
  },
] as const;

export const PLAN_SIDEBAR_CHIP: Record<string, { bg: string; text: string; dot: string }> = {
  trial: { bg: 'bg-paper-dark border border-border', text: 'text-ink-soft', dot: 'bg-ink-soft/40' },
  starter: { bg: 'bg-blue-50 border border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500' },
  growth: { bg: 'bg-forest/10 border border-forest/20', text: 'text-forest-dark', dot: 'bg-forest' },
  business: { bg: 'bg-saffron/10 border border-saffron/20', text: 'text-saffron', dot: 'bg-saffron' },
};

export const TIER_INCLUDES: Record<string, string[]> = {
  starter:  ['Menu management', 'QR customer menu', 'Staff management', 'POS billing', 'Reports & dashboard'],
  growth:   ['Everything in Starter', 'Tables & QR ordering', 'Kitchen display (KDS)', 'Customer management', 'Reviews & replies'],
  business: ['Everything in Growth', 'Inventory & stock tracking', 'Expenses & P&L', 'Loyalty program & streaks', 'Coupons & discounts', 'Custom customer theme'],
};

export const TIER_PRICES: Record<string, string> = {
  starter: 'Rs. 999/mo',
  growth: 'Rs. 2,499/mo',
  business: 'Rs. 4,999/mo',
};

export const TIER_STYLE: Record<string, { bar: string; btn: string; text: string; bgLight: string }> = {
  starter: { bar: 'bg-blue-600', btn: 'bg-blue-600 hover:bg-blue-700', text: 'text-blue-600', bgLight: 'bg-blue-50' },
  growth: { bar: 'bg-forest', btn: 'bg-forest hover:bg-forest-dark', text: 'text-forest', bgLight: 'bg-forest/10' },
  business: { bar: 'bg-saffron', btn: 'bg-saffron hover:bg-saffron-dark', text: 'text-saffron', bgLight: 'bg-saffron/10' },
};

export function planLabel(tier: string | null | undefined): string {
  const value = tier || 'trial';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatShortDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function money(value: number | string | null | undefined): number {
  return Number(value || 0);
}

export type ApiErrorShape = {
  response?: { data?: { error?: string | { message?: string }; detail?: string | { message?: string } } };
};

export function apiErrorMessage(error: unknown, fallback: string): string {
  const data = (error as ApiErrorShape).response?.data;
  const detail = data?.detail;
  const apiError = data?.error;
  if (typeof apiError === 'string') return apiError;
  if (apiError?.message) return apiError.message;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  return fallback;
}