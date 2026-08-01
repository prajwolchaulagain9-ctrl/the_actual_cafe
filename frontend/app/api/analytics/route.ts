import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireCanViewAnalytics, resolveBranchId, jsonSuccess, handleError } from '@/lib/api-utils'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess({ total_orders: 0, total_revenue: 0, orders_by_status: [], top_items: [] })

    const { searchParams } = new URL(req.url)
    const from = searchParams.get('from')
    const to = searchParams.get('to')

    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (from || to) {
      where.created_at = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      }
    }

    const [totalOrders, totalRevenue, ordersByStatus, topItems] = await Promise.all([
      db.order.count({ where }),
      db.order.aggregate({ where: { ...where, payment_status: 'paid' }, _sum: { grand_total: true } }),
      db.order.groupBy({ by: ['status'], where, _count: true }),
      db.orderItem.groupBy({
        by: ['menu_item_id'],
        where: { order: { cafe_id: cafeId } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 10,
      }),
    ])

    return jsonSuccess({
      total_orders: totalOrders,
      total_revenue: totalRevenue._sum.grand_total ?? 0,
      orders_by_status: ordersByStatus,
      top_items: topItems,
    })
  } catch (e) {
    return handleError(e)
  }
}
