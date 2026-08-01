import { NextRequest } from 'next/server'
import { requireStaff, jsonSuccess, jsonError, handleError } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ customerId: string }> }) {
  try {
    const { customerId } = await params
    const user = await requireStaff(req)
    const customer = await db.customer.findUnique({ where: { id: customerId } })
    if (!customer || customer.cafe_id !== user.cafe_id) return jsonError('NOT_FOUND', 'Customer not found.', 404)

    const orders = customer.user_id ? await db.order.findMany({
      where: { customer_user_id: customer.user_id },
      orderBy: { created_at: 'desc' },
      take: 50,
      select: { id: true, bill_number: true, status: true, grand_total: true, created_at: true },
    }) : []

    const total_spent = orders.reduce((s, o) => s + (Number(o.grand_total) || 0), 0)

    return jsonSuccess({
      customer,
      stats: { total_orders: orders.length, total_spent, loyalty_points: customer.loyalty_points ?? 0 },
      recent_orders: orders,
    })
  } catch (e) {
    return handleError(e)
  }
}
