/**
 * Authenticated end-to-end checks against a running server (npm run dev).
 *
 * Covers:
 *   - GET /orders/:id/print-payload returns an auditable tax invoice
 *   - the CASHIER middleware fix (Phase 0.5)
 *   - role gating on the staff portal and the print endpoint
 *
 * Run the server first, then:
 *   npm run verify:e2e
 */
import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const eq = line.indexOf('=')
    if (eq < 1 || line.trimStart().startsWith('#')) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (val.length >= 2 && ((val[0] === '"' && val.endsWith('"')) || (val[0] === "'" && val.endsWith("'")))) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = val
  }
}

/* eslint-disable @typescript-eslint/no-var-requires */
const { SignJWT } = require('jose') as typeof import('jose')
const { db } = require('../lib/db') as typeof import('../lib/db')

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000'
const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET_KEY ?? process.env.JWT_SECRET ?? 'change-me-in-production',
)

let failures = 0
function check(label: string, ok: boolean, detail = '') {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `  (${detail})`}`)
}

function mint(payload: Record<string, unknown>) {
  return new SignJWT({ ...payload, typ: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30m')
    .sign(SECRET)
}

async function main() {
  // A real staff user whose cafe has a real order with items.
  const order = await db.order.findFirst({
    where: { items: { some: {} } },
    include: { items: true },
    orderBy: { created_at: 'desc' },
  })
  if (!order) { console.log('No order with items — seed first.'); process.exit(1) }

  const staff = await db.user.findFirst({
    where: { cafe_id: order.cafe_id, role: { in: ['cafe_owner', 'admin', 'staff', 'waiter', 'cashier'] } },
    select: { id: true, role: true, cafe_id: true, name: true },
  })
  if (!staff) { console.log(`No staff user for cafe ${order.cafe_id}.`); process.exit(1) }

  console.log(`Base: ${BASE}`)
  console.log(`Order: ${order.id} (${order.items.length} items, total ${order.grand_total})`)
  console.log(`Staff: ${staff.name} [${staff.role}]\n`)

  const staffToken = await mint({ sub: staff.id, role: staff.role, cafe_id: staff.cafe_id })

  console.log('— GET /orders/:id/print-payload —')
  const res = await fetch(`${BASE}/api/v1/orders/${order.id}/print-payload`, {
    headers: { Authorization: `Bearer ${staffToken}` },
  })
  check('authenticated staff gets 200', res.status === 200, `HTTP ${res.status}`)

  if (res.status === 200) {
    // Typed with the real contract, so a shape change breaks this test.
    const doc = (await res.json()) as import('../lib/receipt').ReceiptDocument
    const t = doc.totals

    check('doc_type is tax_invoice', doc.doc_type === 'tax_invoice', String(doc.doc_type))
    check('line count matches the order', doc.lines?.length === order.items.length, `${doc.lines?.length} vs ${order.items.length}`)

    // The invariant the old renderer violated: printed lines must reconcile.
    const lineSum = Math.round(doc.lines.reduce((s: number, l: { line_total: number }) => s + l.line_total, 0) * 100) / 100
    check('line totals sum to totals.gross', lineSum === t.gross, `${lineSum} vs ${t.gross}`)

    const recomposed = Math.round((t.taxable + t.vat_amount) * 100) / 100
    check('taxable + vat === grand_total', recomposed === t.grand_total, `${recomposed} vs ${t.grand_total}`)

    // Rates must be true prices, not rounded to a display step.
    const unrounded = doc.lines.some((l: { unit_price: number }) => l.unit_price % 10 !== 0)
    console.log(`      note: ${unrounded ? 'at least one rate is not a multiple of 10 — proves no display rounding' : 'all rates happen to be multiples of 10'}`)

    // VAT must come from the cafe's setting, not a hardcoded 13.
    const settings = await db.cafeSettings.findUnique({
      where: { cafe_id: order.cafe_id },
      select: { vat_percentage: true, timezone: true, currency: true },
    })
    const expectedVat = settings ? Number(settings.vat_percentage) : 13
    check('vat_percentage comes from cafe settings', t.vat_percentage === expectedVat, `${t.vat_percentage} vs ${expectedVat}`)
    check('timezone present', typeof doc.timezone === 'string' && doc.timezone.length > 0, doc.timezone)
    check('currency present', typeof doc.currency === 'string', doc.currency)
    check('amount in words present', typeof t.grand_total_in_words === 'string' && t.grand_total_in_words.endsWith('Only'), t.grand_total_in_words)
    check('bill_number present', typeof doc.bill_number === 'string' && doc.bill_number.length > 0, doc.bill_number)

    console.log(`      invoice: ${doc.bill_number} | gross ${t.gross} | ${t.vat_percentage}% VAT ${t.vat_amount} | total ${t.grand_total}`)
    console.log(`      in words: ${t.grand_total_in_words}`)
  }

  console.log('\n— role gating on print-payload —')
  const customer = await db.user.findFirst({ where: { role: 'customer' }, select: { id: true } })
  if (customer) {
    const custToken = await mint({ sub: customer.id, role: 'customer', cafe_id: null })
    const cr = await fetch(`${BASE}/api/v1/orders/${order.id}/print-payload`, {
      headers: { Authorization: `Bearer ${custToken}` },
    })
    check('customer is forbidden (403)', cr.status === 403, `HTTP ${cr.status}`)
  } else {
    console.log('SKIP  no customer user')
  }

  console.log('\n— Phase 0.5: CASHIER on the staff portal —')
  // Middleware reads the access_token cookie and uppercases the role.
  const cashierToken = await mint({ sub: staff.id, role: 'cashier', cafe_id: staff.cafe_id })
  const cashierRes = await fetch(`${BASE}/staff/cashier`, {
    headers: { Cookie: `access_token=${cashierToken}` },
    redirect: 'manual',
  })
  check('CASHIER reaches /staff/cashier (was redirected before the fix)', cashierRes.status === 200, `HTTP ${cashierRes.status}`)

  // A role with no staff access must still be bounced — proves the allow-list
  // is genuinely enforced and not simply open.
  const custOnly = await mint({ sub: staff.id, role: 'customer', cafe_id: null })
  const bounced = await fetch(`${BASE}/staff/cashier`, {
    headers: { Cookie: `access_token=${custOnly}` },
    redirect: 'manual',
  })
  check('CUSTOMER is still redirected away from /staff', bounced.status === 307 || bounced.status === 302, `HTTP ${bounced.status}`)

  const waiterTok = await mint({ sub: staff.id, role: 'waiter', cafe_id: staff.cafe_id })
  const waiterRes = await fetch(`${BASE}/staff/orders`, {
    headers: { Cookie: `access_token=${waiterTok}` },
    redirect: 'manual',
  })
  check('WAITER still reaches /staff/orders (no regression)', waiterRes.status === 200, `HTTP ${waiterRes.status}`)

  await db.$disconnect()
  console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
