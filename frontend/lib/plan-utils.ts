const PLAN_TIERS = ['trial', 'subscribed'] as const

const FEATURE_GATES: Record<string, string[]> = {
  loyalty: ['subscribed'],
  coupons: ['subscribed'],
  reports: ['trial', 'subscribed'],
  inventory: ['subscribed'],
  customer_theme: ['subscribed'],
}

export function canUseFeature(planTier: string, feature: string): boolean {
  const allowed = FEATURE_GATES[feature]
  if (!allowed) return true
  return allowed.includes(planTier)
}

export function daysRemaining(expiresAt: Date | null): number | null {
  if (!expiresAt) return null
  const diff = expiresAt.getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function isPlanExpired(expiresAt: Date | null): boolean {
  if (!expiresAt) return false
  return expiresAt.getTime() < Date.now()
}

export function syncPlanStatus(cafe: { is_active: boolean; plan_expires_at: Date | null }): boolean {
  if (cafe.plan_expires_at && isPlanExpired(cafe.plan_expires_at)) {
    if (cafe.is_active) {
      cafe.is_active = false
      return true
    }
  }
  return false
}

export function trialExpiresAt(): Date {
  return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
}

export function paidExpiresAt(days = 365): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

export function extendPlan(
  cafe: { plan_tier: string; plan_expires_at: Date | null; is_active: boolean },
  days: number,
  tier?: string | null,
) {
  if (tier) cafe.plan_tier = tier
  if (days > 0) {
    const base = cafe.plan_expires_at && cafe.plan_expires_at.getTime() > Date.now()
      ? cafe.plan_expires_at
      : new Date()
    cafe.plan_expires_at = new Date(base.getTime() + days * 24 * 60 * 60 * 1000)
  }
  if (cafe.plan_expires_at && cafe.plan_expires_at.getTime() > Date.now()) {
    cafe.is_active = true
  }
}

export { PLAN_TIERS }
