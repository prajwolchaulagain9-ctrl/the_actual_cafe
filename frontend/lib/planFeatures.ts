const FULL_FEATURES = new Set([
  'menu', 'qr', 'analytics_basic', 'reports', 'staff', 'pos',
  'tables', 'orders', 'kitchen', 'reviews', 'customers',
  'inventory', 'expenses', 'loyalty', 'streaks', 'coupons', 'customer_theme',
]);

export const TIER_FEATURES: Record<string, Set<string>> = {
  trial: FULL_FEATURES,
  subscribed: FULL_FEATURES,
  // Legacy tiers kept for backwards compatibility with existing DB rows
  starter: FULL_FEATURES,
  growth: FULL_FEATURES,
  business: FULL_FEATURES,
};

export function canUseFeature(_tier: string | null | undefined, _feature: string): boolean {
  void _tier; void _feature;
  return true;
}

export const TIER_LABELS: Record<string, string> = {
  trial: 'Trial',
  subscribed: 'Subscribed',
};

// Stub — all features are available on all plans; no upgrade gates are enforced.
export const UPGRADE_TIER: Record<string, string> = {};
