import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireStaff, resolveBranchId, jsonError, jsonSuccess, handleError } from '@/lib/api-utils'

const money = (value: unknown) => Number(value ?? 0).toFixed(2)

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await requireStaff(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const order = await db.order.findFirst({
      where: { id, cafe_id: cafeId },
      include: {
        items: { include: { menu_item: { select: { name_en: true } } } },
        customer_user: { select: { name: true, phone: true } },
      },
    })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)

    const settings = await db.cafeSettings.findUnique({ where: { cafe_id: order.cafe_id } })
    const cafeName = settings?.cafe_name ?? 'our cafe'

    const phone = order.customer_phone ?? order.customer_user?.phone ?? null

    let customerName = order.customer_user?.name ?? null
    if (!customerName && phone) {
      const customer = await db.customer.findFirst({
        where: { cafe_id: order.cafe_id, phone },
        select: { name: true },
      })
      customerName = customer?.name ?? null
    }

    const billLines = order.items.map(
      (item) => `  - ${item.menu_item.name_en} x${item.quantity} = NPR ${money(item.subtotal)}`,
    )
    const billSummary = [
      `*Bill Summary — ${cafeName}*`,
      billLines.join('\n'),
      `Subtotal: NPR ${money(order.subtotal)}`,
      `Total: NPR ${money(order.grand_total)}`,
    ].join('\n')

    const templates = [
      { id: 'thank_you', label: 'Thank You', text: `Thank you for dining at ${cafeName}! We hope to see you again soon.` },
      { id: 'come_again', label: 'Come Again', text: `Hi! We loved having you at ${cafeName}. Come visit us again — we have new items on the menu!` },
      { id: 'review', label: 'Review Request', text: `Thank you for visiting ${cafeName}! We would love your feedback. Please leave us a quick review — it means a lot to us.` },
      { id: 'bill', label: 'Bill Summary', text: billSummary },
      { id: 'loyalty', label: 'Loyalty Points', text: `You have earned loyalty points at ${cafeName}! Visit us again to redeem them for discounts.` },
      { id: 'custom', label: 'Custom Message', text: '' },
    ]

    return jsonSuccess({ phone, customer_name: customerName, templates })
  } catch (e) {
    return handleError(e)
  }
}
