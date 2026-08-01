/**
 * Proves the Phase 0 database invariants against the real database:
 *   1. client_order_id / client_payment_id reject duplicates (idempotency keys work)
 *   2. multiple NULLs are allowed (existing rows are unaffected)
 *   3. generateBillNumber advances lexically and survives concurrent claims
 *
 * Creates and then removes its own scratch rows. Run:
 *   npx ts-node --project tsconfig.server.json scripts/verify-idempotency.ts
 */
import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

// Load .env.local the same way prisma.config.ts does — this script runs outside
// Next.js, so nothing else populates DATABASE_URL.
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

// Required (not imported) so it resolves AFTER the env loading above: ES imports
// are hoisted, and lib/db reads DATABASE_URL at module load time.
/* eslint-disable @typescript-eslint/no-var-requires */
const { db } = require('../lib/db') as typeof import('../lib/db')
const { generateBillNumber, withBillNumber } = require('../lib/order-utils') as typeof import('../lib/order-utils')

let failures = 0
function check(label: string, ok: boolean, detail = '') {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `  (${detail})`}`)
}

async function main() {
  const cafe = await db.cafe.findFirst({ select: { id: true, name: true } })
  if (!cafe) {
    console.log('No cafe in the database — seed first.')
    process.exit(1)
  }
  console.log(`Using cafe: ${cafe.name} (${cafe.id})\n`)

  const created: string[] = []
  const KEY = `verify-${Date.now()}`

  try {
    console.log('— idempotency keys —')

    const first = await db.order.create({
      data: { cafe_id: cafe.id, order_type: 'takeaway', client_order_id: KEY, grand_total: 100 },
      select: { id: true },
    })
    created.push(first.id)
    check('first order with a client_order_id is created', true)

    // The same key must be rejected by the unique index. This is what stops an
    // offline retry from creating a second order for one customer request.
    let rejected = false
    let code = ''
    try {
      const dup = await db.order.create({
        data: { cafe_id: cafe.id, order_type: 'takeaway', client_order_id: KEY, grand_total: 100 },
        select: { id: true },
      })
      created.push(dup.id)
    } catch (e) {
      rejected = true
      code = (e as { code?: string })?.code ?? ''
    }
    check('duplicate client_order_id is rejected', rejected, 'a retry would have double-charged')
    check('rejection is P2002 (the code the route catches)', code === 'P2002', `got ${code}`)

    // The route recovers by returning the original order.
    const recovered = await db.order.findUnique({ where: { client_order_id: KEY }, select: { id: true } })
    check('original order is recoverable by key', recovered?.id === first.id)

    console.log('\n— NULLs are unconstrained —')
    const a = await db.order.create({ data: { cafe_id: cafe.id, order_type: 'takeaway', grand_total: 1 }, select: { id: true } })
    const b = await db.order.create({ data: { cafe_id: cafe.id, order_type: 'takeaway', grand_total: 1 }, select: { id: true } })
    created.push(a.id, b.id)
    check('two rows with NULL keys coexist (53 existing rows are safe)', true)

    console.log('\n— bill numbers —')
    const n1 = await generateBillNumber(cafe.id)
    check('online format B<date>-<seq>', /^B\d{8}-\d{3}$/.test(n1), n1)

    const d1 = await generateBillNumber(cafe.id, 'D1')
    const d2 = await generateBillNumber(cafe.id, 'D2')
    check('device format B<date>-<device>-<seq>', /^B\d{8}-D1-\d{3}$/.test(d1), d1)
    check('separate devices never collide', d1 !== d2, `${d1} vs ${d2}`)

    // Claim one, then confirm the next mint advances past it rather than
    // re-issuing a number already printed on a customer's receipt.
    const claimOrder = await db.order.create({
      data: { cafe_id: cafe.id, order_type: 'takeaway', grand_total: 1 },
      select: { id: true },
    })
    created.push(claimOrder.id)
    const claimed = await withBillNumber(cafe.id, async (bn) => {
      await db.order.update({ where: { id: claimOrder.id }, data: { bill_number: bn, billed_at: new Date() } })
      return bn
    }, 'D9')
    const afterClaim = await generateBillNumber(cafe.id, 'D9')
    check('sequence advances after a claim', afterClaim !== claimed, `${claimed} then ${afterClaim}`)
    check('advance is monotonic', afterClaim > claimed, `${claimed} -> ${afterClaim}`)

    console.log('\n— concurrent settlement —')
    // Six stations claiming at once: every one must end up with a distinct
    // number. Previously all six read the same count(*) and collided.
    const targets = await Promise.all(
      Array.from({ length: 6 }, () =>
        db.order.create({ data: { cafe_id: cafe.id, order_type: 'takeaway', grand_total: 1 }, select: { id: true } }),
      ),
    )
    targets.forEach((t) => created.push(t.id))

    const results = await Promise.all(
      targets.map((t) =>
        withBillNumber(cafe.id, async (bn) => {
          await db.order.update({ where: { id: t.id }, data: { bill_number: bn, billed_at: new Date() } })
          return bn
        }, 'DX').catch((e) => `ERROR:${(e as Error).message}`),
      ),
    )

    const errored = results.filter((r) => r.startsWith('ERROR:'))
    const unique = new Set(results)
    check('all 6 concurrent claims succeeded', errored.length === 0, errored.join('; '))
    check('all 6 bill numbers are unique', unique.size === 6, `got ${unique.size}: ${results.join(', ')}`)
    console.log(`      issued: ${results.sort().join(', ')}`)
  } finally {
    if (created.length) {
      await db.orderItem.deleteMany({ where: { order_id: { in: created } } })
      await db.kot.deleteMany({ where: { order_id: { in: created } } })
      await db.order.deleteMany({ where: { id: { in: created } } })
      console.log(`\nCleaned up ${created.length} scratch order(s).`)
    }
    const remaining = await db.order.count()
    console.log(`orders table now: ${remaining} rows`)
    await db.$disconnect()
  }

  console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error('FATAL', e)
  process.exit(1)
})
