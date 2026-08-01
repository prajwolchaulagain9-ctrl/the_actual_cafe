/**
 * Receipt document builder.
 *
 * Produces a render-agnostic description of a bill that every client renders in
 * its own way: the web app as HTML (lib/billPrint.ts), the Flutter desktop app
 * as ESC/POS bytes for a thermal printer, the mobile app as a Bluetooth receipt.
 * Defining the document once on the server keeps the printed tax invoice
 * identical everywhere and stops each client from re-deriving tax figures.
 */
import { calculateVatInclusive, roundMoney } from './money'

export function amountInWords(amount: number): string {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  function convert(n: number): string {
    if (n === 0) return ''
    if (n < 20) return ones[n]
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '')
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convert(n % 100) : '')
    if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '')
    if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + convert(n % 100000) : '')
    return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + convert(n % 10000000) : '')
  }

  const rupees = Math.floor(amount)
  const paisa = Math.round((amount - rupees) * 100)
  if (rupees === 0 && paisa === 0) return 'Zero Rupees Only'

  let result = rupees > 0 ? `${convert(rupees)} Rupees` : ''
  if (paisa > 0) {
    result = result ? `${result} and ${convert(paisa)} Paisa` : `${convert(paisa)} Paisa`
  }
  return `${result} Only`
}

export type ReceiptLine = {
  sn: number
  name_en: string
  name_ne: string | null
  quantity: number
  unit_price: number
  line_total: number
  special_instructions: string | null
}

export type ReceiptDocument = {
  doc_type: 'tax_invoice'
  bill_number: string
  /** ISO-8601 UTC. Clients format in the cafe's timezone, also supplied below. */
  issued_at: string
  timezone: string
  cafe: {
    name: string
    name_ne: string | null
    address: string | null
    phone: string | null
    /** Nepal PAN/VAT registration number, printed above the TAX INVOICE banner. */
    pan_number: string | null
    logo_url: string | null
  }
  order: {
    id: string
    order_type: string
    table_name: string | null
    waiter_name: string | null
    customer_name: string | null
    customer_phone: string | null
    payment_method: string | null
    payment_status: string
    notes: string | null
  }
  lines: ReceiptLine[]
  totals: {
    /** Sum of line totals at menu price, before any discount. */
    gross: number
    discount: number
    loyalty_discount: number
    /** VAT-exclusive base. taxable + vat === grand_total. */
    taxable: number
    vat_percentage: number
    vat_amount: number
    grand_total: number
    grand_total_in_words: string
  }
  loyalty: {
    points_earned: number
    points_redeemed: number
  }
  footer: {
    text_en: string | null
    text_ne: string | null
  }
  currency: string
}

type OrderForReceipt = {
  id: string
  cafe_id: string
  order_type: string
  payment_method: string | null
  payment_status: string
  bill_number: string | null
  notes: string | null
  customer_phone: string | null
  subtotal: unknown
  discount_amount: unknown
  loyalty_discount_amount: unknown
  loyalty_points_earned: number
  loyalty_points_redeemed: number
  grand_total: unknown
  billed_at: Date | null
  created_at: Date
  table: { name: string } | null
  waiter: { name: string } | null
  customer_user: { name: string | null } | null
  items: Array<{
    quantity: number
    unit_price: unknown
    subtotal: unknown
    special_instructions: string | null
    menu_item: { name_en: string; name_ne: string | null } | null
  }>
}

type SettingsForReceipt = {
  cafe_name: string
  cafe_name_ne: string | null
  address: string | null
  phone: string | null
  pan_number: string | null
  logo_url: string | null
  vat_percentage: unknown
  currency: string
  receipt_footer_en: string | null
  receipt_footer_ne: string | null
  timezone: string
} | null

export function buildReceiptDocument(
  order: OrderForReceipt,
  settings: SettingsForReceipt,
  cafeName: string,
): ReceiptDocument {
  const grandTotal = roundMoney(Number(order.grand_total))

  // The cafe's configured rate — never a hardcoded 13. Cafes below the VAT
  // threshold run at 0, and printing a phantom tax line for them is a
  // compliance problem.
  const vatPercentage = settings ? Number(settings.vat_percentage) : 13
  const vatAmount = calculateVatInclusive(grandTotal, vatPercentage)
  const taxable = roundMoney(grandTotal - vatAmount)

  // True unit prices, never rounded to a display step: the printed lines must
  // reconcile against the grand total for the invoice to be auditable.
  const lines: ReceiptLine[] = order.items.map((item, idx) => ({
    sn: idx + 1,
    name_en: item.menu_item?.name_en ?? 'Item',
    name_ne: item.menu_item?.name_ne ?? null,
    quantity: item.quantity,
    unit_price: roundMoney(Number(item.unit_price)),
    line_total: roundMoney(Number(item.subtotal)),
    special_instructions: item.special_instructions,
  }))

  const gross = roundMoney(lines.reduce((sum, line) => sum + line.line_total, 0))

  return {
    doc_type: 'tax_invoice',
    bill_number: order.bill_number ?? order.id.slice(0, 8).toUpperCase(),
    issued_at: (order.billed_at ?? order.created_at).toISOString(),
    timezone: settings?.timezone ?? 'Asia/Kathmandu',
    cafe: {
      name: settings?.cafe_name ?? cafeName,
      name_ne: settings?.cafe_name_ne ?? null,
      address: settings?.address ?? null,
      phone: settings?.phone ?? null,
      pan_number: settings?.pan_number ?? null,
      logo_url: settings?.logo_url ?? null,
    },
    order: {
      id: order.id,
      order_type: order.order_type,
      table_name: order.table?.name ?? null,
      waiter_name: order.waiter?.name ?? null,
      customer_name: order.customer_user?.name ?? null,
      customer_phone: order.customer_phone,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      notes: order.notes,
    },
    lines,
    totals: {
      gross,
      discount: roundMoney(Number(order.discount_amount ?? 0)),
      loyalty_discount: roundMoney(Number(order.loyalty_discount_amount ?? 0)),
      taxable,
      vat_percentage: vatPercentage,
      vat_amount: vatAmount,
      grand_total: grandTotal,
      grand_total_in_words: amountInWords(grandTotal),
    },
    loyalty: {
      points_earned: order.loyalty_points_earned ?? 0,
      points_redeemed: order.loyalty_points_redeemed ?? 0,
    },
    footer: {
      text_en: settings?.receipt_footer_en ?? null,
      text_ne: settings?.receipt_footer_ne ?? null,
    },
    currency: settings?.currency ?? 'NPR',
  }
}
