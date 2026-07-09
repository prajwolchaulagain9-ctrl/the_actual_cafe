export const TIER_FEATURES: Record<string, Set<string>> = {
  starter:  new Set(['menu', 'qr', 'analytics_basic', 'reports', 'staff', 'pos']),
  growth:   new Set(['menu', 'qr', 'analytics_basic', 'tables', 'orders', 'kitchen', 'pos', 'reviews', 'staff', 'customers', 'reports']),
  business: new Set(['menu', 'qr', 'analytics_basic', 'tables', 'orders', 'kitchen', 'pos', 'reviews', 'staff', 'customers', 'inventory', 'loyalty', 'streaks', 'coupons', 'reports', 'customer_theme', 'expenses']),
  trial:    new Set(['menu', 'qr', 'analytics_basic', 'tables', 'orders', 'kitchen', 'pos', 'reviews', 'staff', 'customers', 'reports', 'customer_theme']),
};

export function canUseFeature(tier: string | null | undefined, feature: string): boolean {
  const features = TIER_FEATURES[tier ?? 'trial'] ?? TIER_FEATURES['trial'];
  return features.has(feature);
}

export const UPGRADE_TIER: Record<string, 'starter' | 'growth' | 'business'> = {
  staff:     'starter',
  pos:       'starter',
  tables:    'growth',
  orders:    'growth',
  kitchen:   'growth',
  reviews:   'growth',
  customers: 'growth',
  inventory: 'business',
  loyalty:   'business',
  streaks:   'business',
  coupons:   'business',
  reports:   'business',
  customer_theme: 'business',
  expenses: 'business',
};

export const TIER_LABELS: Record<string, string> = {
  starter:  'Starter',
  growth:   'Growth',
  business: 'Business',
  trial:    'Trial',
};
