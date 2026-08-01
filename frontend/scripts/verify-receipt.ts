/**
 * Verifies the invariants that make a printed tax invoice auditable.
 * Run: npx ts-node --project tsconfig.server.json scripts/verify-receipt.ts
 */
import { buildReceiptDocument, amountInWords } from '../lib/receipt'

let failures = 0
function check(label: string, actual: unknown, expected: unknown) {
  const ok = actual === expected
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  (got ${actual}, want ${expected})`}`)
}

function makeOrder(items: Array<[number, number]>, grandTotal: number) {
  return {
    id: 'ord-1234abcd',
    cafe_id: 'cafe-1',
    order_type: 'dine_in',
    payment_method: 'cash',
    payment_status: 'paid',
    bill_number: 'B20260731-D1-004',
    notes: null,
    customer_phone: null,
    subtotal: grandTotal,
    discount_amount: 0,
    loyalty_discount_amount: 0,
    loyalty_points_earned: 0,
    loyalty_points_redeemed: 0,
    grand_total: grandTotal,
    billed_at: new Date('2026-07-31T04:15:00Z'),
    created_at: new Date('2026-07-31T04:00:00Z'),
    table: { name: 'T-7' },
    waiter: { name: 'Sita' },
    customer_user: null,
    items: items.map(([unit, qty]) => ({
      quantity: qty,
      unit_price: unit,
      subtotal: unit * qty,
      special_instructions: null,
      menu_item: { name_en: 'Momo', name_ne: 'मम' },
    })),
  }
}

function settings(vat: number) {
  return {
    cafe_name: 'Everest Cafe', cafe_name_ne: null, address: 'Thamel', phone: '9800000000',
    pan_number: '301234567', logo_url: null, vat_percentage: vat, currency: 'NPR',
    receipt_footer_en: 'Dhanyabad!', receipt_footer_ne: null, timezone: 'Asia/Kathmandu',
  }
}

console.log('\n— 13% VAT, prices that previously broke the sum —')
// 185 and 245 both round to a different nearest-10, which is exactly what the
// old Math.round(price/10)*10 display rounding corrupted.
const a = buildReceiptDocument(makeOrder([[185, 2], [245, 1]], 615), settings(13), 'Everest Cafe')
check('line 1 rate is exact (not rounded to 190)', a.lines[0].unit_price, 185)
check('line 2 rate is exact (not rounded to 250)', a.lines[1].unit_price, 245)
check('gross === sum of lines', a.totals.gross, 615)
check('taxable + vat === grand_total', a.totals.taxable + a.totals.vat_amount, a.totals.grand_total)
check('vat_percentage echoed', a.totals.vat_percentage, 13)

console.log('\n— 0% VAT cafe (below the VAT threshold) —')
const b = buildReceiptDocument(makeOrder([[100, 3]], 300), settings(0), 'Everest Cafe')
check('no phantom tax', b.totals.vat_amount, 0)
check('taxable === grand_total', b.totals.taxable, 300)
check('taxable + vat === grand_total', b.totals.taxable + b.totals.vat_amount, 300)

console.log('\n— 10% VAT (proves the rate is not hardcoded) —')
const c = buildReceiptDocument(makeOrder([[110, 1]], 110), settings(10), 'Everest Cafe')
check('vat = 110 * 10/110 = 10', c.totals.vat_amount, 10)
check('taxable = 100', c.totals.taxable, 100)
check('taxable + vat === grand_total', c.totals.taxable + c.totals.vat_amount, 110)

console.log('\n— missing settings falls back to 13% —')
const d = buildReceiptDocument(makeOrder([[113, 1]], 113), null, 'Fallback Cafe')
check('cafe name falls back', d.cafe.name, 'Fallback Cafe')
check('vat defaults to 13', d.totals.vat_percentage, 13)
check('taxable + vat === grand_total', d.totals.taxable + d.totals.vat_amount, 113)

console.log('\n— amountInWords —')
check('615', amountInWords(615), 'Six Hundred Fifteen Rupees Only')
check('1000', amountInWords(1000), 'One Thousand Rupees Only')
check('125000 (Lakh)', amountInWords(125000), 'One Lakh Twenty Five Thousand Rupees Only')
check('10000000 (Crore)', amountInWords(10000000), 'One Crore Rupees Only')
check('with paisa', amountInWords(99.5), 'Ninety Nine Rupees and Fifty Paisa Only')
check('zero', amountInWords(0), 'Zero Rupees Only')

console.log('\n— receipt metadata —')
check('doc_type', a.doc_type, 'tax_invoice')
check('bill_number preserved verbatim', a.bill_number, 'B20260731-D1-004')
check('timezone', a.timezone, 'Asia/Kathmandu')
check('pan_number surfaced', a.cafe.pan_number, '301234567')
check('table name', a.order.table_name, 'T-7')
check('sn is 1-based', a.lines[0].sn, 1)

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`)
process.exit(failures === 0 ? 0 : 1)
