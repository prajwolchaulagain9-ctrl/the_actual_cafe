import { NextRequest } from 'next/server'
import { requireCustomer, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await params
    const user = await requireCustomer(req)
    const order = await db.order.findFirst({
      where: { id: orderId, customer_user_id: user.id },
      include: { items: { include: { menu_item: { select: { name_en: true, name_ne: true } } } } },
    })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)
    return jsonSuccess(order)
  } catch (e) {
    return handleError(e)
  }
}
