import { NextRequest } from 'next/server'
import { requireCanViewAnalytics, jsonSuccess, handleError, resolveBranchId } from '@/lib/api-utils'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const user = await requireCanViewAnalytics(req)
    const cafeId = await resolveBranchId(req, user)
    if (!cafeId) return jsonSuccess({ total_revenue: 0, total_orders: 0, avg_order_value: 0, total_customers: 0 })

    const url = new URL(req.url)
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')

    const dateFilter: Record<string, unknown> = {}
    if (from) dateFilter.gte = new Date(from)
    if (to) dateFilter.lte = new Date(to)
    const where: Record<string, unknown> = { cafe_id: cafeId }
    if (Object.keys(dateFilter).length) where.created_at = dateFilter

    const orders = await db.order.findMany({ where, select: { grand_total: true } })
    const total_revenue = orders.reduce((s, o) => s + (Number(o.grand_total) || 0), 0)
    const total_orders = orders.length
    const avg_order_value = total_orders ? total_revenue / total_orders : 0

    const total_customers = await db.customer.count({ where: { cafe_id: cafeId } })

    return jsonSuccess({ revenue: total_revenue, orders: total_orders, avg_order_value, total_customers })
  } catch (e) {
    return handleError(e)
  }
}
