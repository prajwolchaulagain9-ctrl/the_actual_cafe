import { NextRequest } from 'next/server'
import { jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await params
    const guestSession = req.headers.get('x-guest-session')

    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        items: { include: { menu_item: { select: { id: true, name_en: true, name_ne: true, image_url: true } } } },
        table: { select: { id: true, name: true } },
      },
    })
    if (!order) return jsonError('NOT_FOUND', 'Order not found.', 404)

    if (order.guest_session_id && guestSession && order.guest_session_id !== guestSession) {
      return jsonError('FORBIDDEN', 'Access denied.', 403)
    }

    return jsonSuccess({
      id: order.id,
      status: order.status,
      order_type: order.order_type,
      items: order.items,
      subtotal: order.subtotal,
      discount_amount: order.discount_amount,
      vat_amount: order.vat_amount,
      grand_total: order.grand_total,
      table: order.table,
      created_at: order.created_at,
      bill_number: order.bill_number,
      payment_status: order.payment_status,
    })
  } catch (e) {
    return handleError(e)
  }
}
