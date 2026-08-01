/**
 * Pure pricing, tax and status helpers — no database, no runtime dependencies.
 *
 * Kept separate from lib/order-utils.ts (which imports the Prisma client) so
 * that receipt rendering, unit tests, and any edge/browser context can use the
 * money math without instantiating a database connection. These functions are
 * the reference implementation ported verbatim into Dart for the Flutter apps,
 * so any change here must be mirrored there.
 */

type DecimalLike = { toString(): string } | number

const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served', 'cancelled'],
  served: ['billed', 'cancelled'],
  billed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

export function isValidStatusTransition(from: string, to: string): boolean {
  return VALID_STATUS_TRANSITIONS[from]?.includes(to) ?? false
}

export function getEffectivePrice(item: {
  price: DecimalLike | number
  is_todays_special: boolean
  special_discount_type: string | null
  special_discount_value: DecimalLike | number | null
}): number {
  const price = Number(item.price)
  if (!item.is_todays_special || !item.special_discount_value) return price
  const discountValue = Number(item.special_discount_value)
  if (item.special_discount_type === 'percentage') {
    return Math.max(0, price * (1 - discountValue / 100))
  }
  if (item.special_discount_type === 'flat') {
    return Math.max(0, price - discountValue)
  }
  return price
}

/**
 * Extracts the VAT component from a VAT-inclusive total.
 * A 0% rate yields 0, so cafes below the VAT threshold print no tax line.
 */
export function calculateVatInclusive(grandTotal: number, vatPercent: number): number {
  return Math.round((grandTotal * vatPercent / (100 + vatPercent)) * 100) / 100
}

export function roundMoney(v: number): number {
  return Math.round(v * 100) / 100
}

export const STAFF_ROLES = new Set([
  'platform_admin', 'cafe_owner', 'branch_admin', 'admin', 'staff', 'waiter', 'kitchen_staff', 'cashier',
])

export const CAFE_MANAGER_ROLES = new Set([
  'platform_admin', 'cafe_owner', 'branch_admin', 'admin',
])

export function isStaff(role: string): boolean {
  return STAFF_ROLES.has(role)
}

export function isCafeManager(role: string): boolean {
  return CAFE_MANAGER_ROLES.has(role)
}

export function isCustomer(role: string): boolean {
  return role === 'customer'
}
