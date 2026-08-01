/**
 * Proves khata settlement records the debt.
 *
 * The bug: the khata block was gated on `order.customer_user_id`, but a
 * staff-created order never sets that field (app/api/orders/route.ts assigns
 * waiter_id and carries the customer only as a phone number). So every khata
 * bill taken at the POS marked the order paid, printed a receipt, and recorded
 * NO debt — the cafe gave away food on credit with no record of who owed for it.
 *
 * Needs `npm run dev` running. Run with: npm run verify:khata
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
  // Find a cafe that has BOTH an available menu item and a staff user. Neither
  // alone is enough, and the database has cafes with one but not the other.
  const candidates = await db.menuItem.findMany({
    where: { is_available: true },
    select: { id: true, name_en: true, price: true, cafe_id: true },
    distinct: ['cafe_id'],
    take: 25,
  })

  let menuItem: (typeof candidates)[number] | null = null
  let staff: { id: string; role: string; cafe_id: string | null; name: string } | null = null

  for (const candidate of candidates) {
    const user = await db.user.findFirst({
      where: {
        cafe_id: candidate.cafe_id,
        is_active: true,
        role: { in: ['cafe_owner', 'admin', 'staff', 'cashier'] },
      },
      select: { id: true, role: true, cafe_id: true, name: true },
    })
    if (user) {
      menuItem = candidate
      staff = user
      break
    }
  }

  if (!menuItem || !staff) {
    console.log('No cafe has both an available menu item and an active staff user.')
    process.exit(1)
  }
  const cafeId = menuItem.cafe_id

  const token = await mint({ sub: staff.id, role: staff.role, cafe_id: cafeId })
  const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  console.log(`Cafe:  ${cafeId}`)
  console.log(`Staff: ${staff.name} [${staff.role}]`)
  console.log(`Item:  ${menuItem.name_en} @ ${menuItem.price}\n`)

  const scratchOrders: string[] = []
  const scratchCustomers: string[] = []

  try {
    // A POS-style customer: identified by phone, with NO linked user account.
    // This is the shape the old code could not find.
    const phone = `98${Date.now().toString().slice(-8)}`
    const customer = await db.customer.create({
      data: { cafe_id: cafeId, phone, name: 'Khata Test Customer', khata_balance: 0 },
      select: { id: true, phone: true, khata_balance: true },
    })
    scratchCustomers.push(customer.id)
    console.log(`— customer ${customer.phone} (no linked user account), opening balance ${customer.khata_balance} —\n`)

    // Create an order exactly as the POS does: staff session + customer_phone.
    const createRes = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers: H,
      body: JSON.stringify({
        order_type: 'takeaway',
        customer_phone: phone,
        items: [{ menu_item_id: menuItem.id, quantity: 2 }],
      }),
    })
    const created = await createRes.json() as { id?: string; grand_total?: string; customer_user_id?: string | null }
    check('POS order created', createRes.status === 201 && !!created.id, `HTTP ${createRes.status}`)
    if (!created.id) throw new Error('could not create order')
    scratchOrders.push(created.id)

    check('order has NO customer_user_id (the POS shape that broke khata)',
      created.customer_user_id == null, String(created.customer_user_id))

    const total = Number(created.grand_total)
    console.log(`      order ${created.id.slice(0, 8)} total ${total}\n`)

    console.log('— settle on khata —')
    const payRes = await fetch(`${BASE}/api/v1/orders/${created.id}/pay`, {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ payment_method: 'khata', customer_phone: phone }),
    })
    check('settlement succeeds', payRes.status === 200, `HTTP ${payRes.status}`)

    // The assertion that was failing before the fix.
    const txns = await db.khataTransaction.findMany({
      where: { customer_id: customer.id },
      select: { type: true, amount: true, description: true },
    })
    check('a khata_transaction was recorded', txns.length === 1,
      `found ${txns.length} — 0 means the debt vanished`)
    if (txns.length === 1) {
      check('it is a charge for the full amount',
        txns[0].type === 'charge' && Number(txns[0].amount) === total,
        `${txns[0].type} ${txns[0].amount} vs ${total}`)
      console.log(`      ${txns[0].description}: ${txns[0].type} ${txns[0].amount}`)
    }

    const after = await db.customer.findUnique({
      where: { id: customer.id }, select: { khata_balance: true },
    })
    check('khata_balance incremented by the bill total',
      Number(after?.khata_balance) === total,
      `${after?.khata_balance} vs ${total}`)

    console.log('\n— idempotent replay must not double-charge —')
    // This is what makes khata safe to settle offline: the queue can retry.
    const order2 = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        order_type: 'takeaway', customer_phone: phone,
        items: [{ menu_item_id: menuItem.id, quantity: 1 }],
      }),
    }).then((r) => r.json()) as { id: string; grand_total: string }
    scratchOrders.push(order2.id)

    const key = `verify-khata-${Date.now()}`
    const body = JSON.stringify({
      payment_method: 'khata', customer_phone: phone, client_payment_id: key,
    })
    const first = await fetch(`${BASE}/api/v1/orders/${order2.id}/pay`, { method: 'POST', headers: H, body })
    const second = await fetch(`${BASE}/api/v1/orders/${order2.id}/pay`, { method: 'POST', headers: H, body })
    check('both attempts return 200', first.status === 200 && second.status === 200,
      `${first.status} / ${second.status}`)
    const secondBody = await second.json() as { idempotent_replay?: boolean }
    check('the retry is flagged as a replay', secondBody.idempotent_replay === true)

    const allTxns = await db.khataTransaction.count({ where: { customer_id: customer.id } })
    check('only ONE extra charge despite two settle calls', allTxns === 2,
      `${allTxns} transactions — 3 would mean a retry double-charged`)

    const expected = total + Number(order2.grand_total)
    const finalBal = await db.customer.findUnique({
      where: { id: customer.id }, select: { khata_balance: true },
    })
    check('balance reflects exactly two bills', Number(finalBal?.khata_balance) === expected,
      `${finalBal?.khata_balance} vs ${expected}`)

    console.log('\n— khata with no identifiable customer is refused —')
    const order3 = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        order_type: 'takeaway',
        items: [{ menu_item_id: menuItem.id, quantity: 1 }],
      }),
    }).then((r) => r.json()) as { id: string }
    scratchOrders.push(order3.id)

    const refused = await fetch(`${BASE}/api/v1/orders/${order3.id}/pay`, {
      method: 'POST', headers: H,
      body: JSON.stringify({ payment_method: 'khata' }),
    })
    const refusedBody = await refused.json() as { error?: { code?: string } }
    check('refused with 400', refused.status === 400, `HTTP ${refused.status}`)
    check('code is KHATA_CUSTOMER_REQUIRED',
      refusedBody.error?.code === 'KHATA_CUSTOMER_REQUIRED', String(refusedBody.error?.code))

    // The ordering guarantee: a refusal must not leave the order settled.
    const stillUnpaid = await db.order.findUnique({
      where: { id: order3.id }, select: { payment_status: true, status: true },
    })
    check('the refused order is still unpaid (not settled-with-no-debt)',
      stillUnpaid?.payment_status === 'unpaid',
      `${stillUnpaid?.payment_status}/${stillUnpaid?.status}`)

    console.log('\n— cash still settles normally (no regression) —')
    const order4 = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        order_type: 'takeaway',
        items: [{ menu_item_id: menuItem.id, quantity: 1 }],
      }),
    }).then((r) => r.json()) as { id: string }
    scratchOrders.push(order4.id)
    const cashRes = await fetch(`${BASE}/api/v1/orders/${order4.id}/pay`, {
      method: 'POST', headers: H,
      body: JSON.stringify({ payment_method: 'cash' }),
    })
    check('cash with no customer succeeds', cashRes.status === 200, `HTTP ${cashRes.status}`)
  } finally {
    if (scratchOrders.length) {
      await db.khataTransaction.deleteMany({ where: { customer_id: { in: scratchCustomers } } })
      await db.orderItem.deleteMany({ where: { order_id: { in: scratchOrders } } })
      await db.kot.deleteMany({ where: { order_id: { in: scratchOrders } } })
      await db.order.deleteMany({ where: { id: { in: scratchOrders } } })
    }
    if (scratchCustomers.length) {
      await db.customer.deleteMany({ where: { id: { in: scratchCustomers } } })
    }
    console.log(`\nCleaned up ${scratchOrders.length} order(s), ${scratchCustomers.length} customer(s).`)
    await db.$disconnect()
  }

  console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
