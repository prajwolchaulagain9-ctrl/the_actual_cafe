import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ customerId: string }> }) {
  try {
    const { customerId } = await params
    const user = await requireStaff(req)
    const customer = await db.customer.findUnique({
      where: { id: customerId },
      select: { name: true, phone: true, cafe_id: true },
    })
    if (!customer || customer.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Customer not found.', 404)

    const settings = await db.cafeSettings.findUnique({ where: { cafe_id: user.cafe_id! } })
    const cafeName = settings?.cafe_name ?? 'our cafe'
    const customerName = customer.name ?? 'there'

    const templates = [
      { id: 'thank_you', label: 'Thank You', text: `Hi ${customerName}, thank you for visiting ${cafeName}. We appreciate your support and hope to see you again soon.` },
      { id: 'review', label: 'Review Request', text: `Hi ${customerName}, thank you for coming to ${cafeName}. If you enjoyed your visit, we would really value a quick review from you.` },
      { id: 'come_again', label: 'Come Again', text: `Hi ${customerName}, we enjoyed serving you at ${cafeName}. Drop by again soon — we would love to welcome you back.` },
      { id: 'custom', label: 'Custom Message', text: '' },
    ]

    return jsonSuccess({ phone: customer.phone, customer_name: customer.name, templates })
  } catch (e) {
    return handleError(e)
  }
}
