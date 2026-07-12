export const TIER_FEATURES: Record<string, Set<string>> = {
  // Starter: digital menu, staff, POS, reports — no dine-in ordering system
  starter: new Set([
    'menu', 'qr', 'analytics_basic', 'reports', 'staff', 'pos',
  ]),

  // Growth: adds the full dine-in ops layer
  growth: new Set([
    'menu', 'qr', 'analytics_basic', 'reports', 'staff', 'pos',
    'tables', 'orders', 'kitchen', 'reviews', 'customers',
  ]),

  // Business: adds the retention + financial intelligence layer
  business: new Set([
    'menu', 'qr', 'analytics_basic', 'reports', 'staff', 'pos',
    'tables', 'orders', 'kitchen', 'reviews', 'customers',
    'inventory', 'expenses', 'loyalty', 'streaks', 'coupons', 'customer_theme',
  ]),

  // Trial: full Business access for 14 days so new cafes see the complete product
  trial: new Set([
    'menu', 'qr', 'analytics_basic', 'reports', 'staff', 'pos',
    'tables', 'orders', 'kitchen', 'reviews', 'customers',
    'inventory', 'expenses', 'loyalty', 'streaks', 'coupons', 'customer_theme',
  ]),
};

export function canUseFeature(tier: string | null | undefined, feature: string): boolean {
  const features = TIER_FEATURES[tier ?? 'trial'] ?? TIER_FEATURES['trial'];
  return features.has(feature);
}

// The minimum tier required to unlock each gated feature
export const UPGRADE_TIER: Record<string, 'starter' | 'growth' | 'business'> = {
  // Starter gates
  staff:    'starter',
  pos:      'starter',
  reports:  'starter',

  // Growth gates
  tables:    'growth',
  orders:    'growth',
  kitchen:   'growth',
  reviews:   'growth',
  customers: 'growth',

  // Business gates
  inventory:      'business',
  expenses:       'business',
  loyalty:        'business',
  streaks:        'business',
  coupons:        'business',
  customer_theme: 'business',
};

export const TIER_LABELS: Record<string, string> = {
  starter:  'Starter',
  growth:   'Growth',
  business: 'Business',
  trial:    'Trial',
};
