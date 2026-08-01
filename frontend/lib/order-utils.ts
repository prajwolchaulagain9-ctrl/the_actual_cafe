/**
 * Database-backed order helpers.
 *
 * Pure pricing/tax/status logic lives in lib/money.ts and is re-exported here
 * so existing import sites keep working. Import from lib/money.ts directly in
 * any context that must not open a database connection (receipt rendering,
 * unit tests, edge runtime).
 */
import { db } from '@/lib/db'

export {
  isValidStatusTransition,
  getEffectivePrice,
  calculateVatInclusive,
  roundMoney,
  STAFF_ROLES,
  CAFE_MANAGER_ROLES,
  isStaff,
  isCafeManager,
  isCustomer,
} from '@/lib/money'

function billDatePrefix(now = new Date()): string {
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  return `B${dateStr}`
}

/**
 * Mints the next bill number for a cafe.
 *
 * `bill_number` carries a unique index, so instead of pre-checking for a free
 * slot (which races between two cashier stations settling at the same instant)
 * we optimistically claim numbers and let the database arbitrate. Prefer
 * `withBillNumber`, which handles the retry.
 *
 * A `deviceCode` produces `B<date>-<device>-<seq>`, which is what offline
 * stations use — the number is minted locally, printed on the customer's
 * receipt, and then accepted verbatim on sync so paper always matches the DB.
 */
export async function generateBillNumber(cafeId: string, deviceCode?: string): Promise<string> {
  const now = new Date()
  const prefix = deviceCode ? `${billDatePrefix(now)}-${deviceCode}` : billDatePrefix(now)

  // Order lexically rather than counting rows: counting undercounts after a
  // cancellation and re-issues a number already printed, which is how the
  // previous implementation collided.
  const latest = await db.order.findFirst({
    where: { cafe_id: cafeId, bill_number: { startsWith: `${prefix}-` } },
    orderBy: { bill_number: 'desc' },
    select: { bill_number: true },
  })

  let nextSeq = 1
  if (latest?.bill_number) {
    const tail = latest.bill_number.slice(prefix.length + 1)
    const parsed = parseInt(tail, 10)
    if (Number.isFinite(parsed)) nextSeq = parsed + 1
  }

  return `${prefix}-${String(nextSeq).padStart(3, '0')}`
}

/**
 * Runs `claim` with a freshly minted bill number, retrying when a concurrent
 * settlement wins the unique index. Use this whenever a bill number is written.
 */
export async function withBillNumber<T>(
  cafeId: string,
  claim: (billNumber: string) => Promise<T>,
  deviceCode?: string,
): Promise<T> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const billNumber = await generateBillNumber(cafeId, deviceCode)
    try {
      return await claim(billNumber)
    } catch (e) {
      if (isBillNumberCollision(e) && attempt < 5) continue
      throw e
    }
  }
  // Unreachable: the loop either returns or throws.
  throw new Error('Could not allocate a bill number.')
}

function isBillNumberCollision(e: unknown): boolean {
  const code = (e as { code?: string })?.code
  if (code !== 'P2002') return false
  const target = (e as { meta?: { target?: unknown } })?.meta?.target
  const asText = Array.isArray(target) ? target.join(',') : String(target ?? '')
  // An empty target still points at the only unique column we are writing here.
  return asText === '' || asText.includes('bill_number')
}
